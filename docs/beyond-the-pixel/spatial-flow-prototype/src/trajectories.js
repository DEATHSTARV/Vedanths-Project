import { rng } from "../../../press/pen.js";
import { add, clamp, cross, length, mix, mul, smooth, sub, unit } from "../../spatial-particle-prototype/src/math.js";
import { rowsOf } from "../../spatial-particle-prototype/src/interwoven-audit.js";
import { meshIndex, openingCap } from "./spatial.js";

const spacing = .004;
export const families = ["Surface", "Through space", "Detached", "Returning"];

export function spline(guides) {
  const points = [guides[0]];
  for (let i = 0; i < guides.length - 1; i++) {
    const a = guides[i], b = guides[i + 1], prior = guides[i - 1] ?? a, next = guides[i + 2] ?? b;
    const d = length(sub(b, a));
    const tangent = (p, q) => mul(unit(sub(q, p)), d * .82);
    const m = tangent(prior, b), n = tangent(a, next);
    for (let j = 1, steps = Math.ceil(d / spacing * 1.5); j <= steps; j++) {
      const t = j / steps, t2 = t * t, t3 = t2 * t;
      points.push(add(mix(a, b, 3 * t2 - 2 * t3), add(mul(m, t3 - 2 * t2 + t), mul(n, t3 - t2))));
    }
  }
  return points;
}

export function route(id, family, points, count, gain, speed) {
  let total = 0;
  const distances = points.map((p, i) => (total += i ? length(sub(p, points[i - 1])) : 0));
  return { id, family, points, distances, total, count, gain, speed };
}

export function auditPath(path, index, cap, { originContact = false } = {}) {
  const openings = [], collisions = [];
  let lowerClearance = Infinity, maxStep = 0, traceMarkerDistance = Infinity;
  const traceMarkers = [[.203, -.794, .609], [.203, -.808, .600]];
  let previous;
  for (let i = 0; i < path.points.length; i++) {
    const p = path.points[i], value = index.clearance(p);
    for (const marker of traceMarkers) traceMarkerDistance = Math.min(traceMarkerDistance, length(sub(p, marker)));
    if (i) {
      const a = path.points[i - 1], step = path.distances[i] - path.distances[i - 1];
      maxStep = Math.max(maxStep, step);
      // Distance to a mesh is 1-Lipschitz. Every point on a segment
      // lies within half a step of at least one of its audited endpoints.
      if (!originContact || i > 10) lowerClearance = Math.min(lowerClearance, Math.min(previous, value) - step / 2);
      const atDistance = hit => path.distances[i - 1] + hit.t * step;
      for (const hit of index.hits(a, p)) {
        if (originContact && i === 1 && hit.t < 1e-6 && hit.patch === 6) continue;
        collisions.push({ patch: hit.patch, distance: atDistance(hit) });
      }
      if (cap) for (const hit of cap(a, p)) openings.push({ ...hit, distance: atDistance(hit) });
    }
    previous = value;
  }
  return { id: path.id, length: path.total, lowerClearance, maxStep, traceMarkerDistance, openings, collisions };
}

export function buildFlow(scene) {
  const chance = rng(scene.plan.seed);
  const rows = rowsOf(scene.meshes[scene.joint.extensionId]), index = meshIndex(scene);
  function lane(r, c, height) {
    const p = rows.get(r)[c];
    const along = sub(rows.get(r + 1)[c], rows.get(r - 1)[c]);
    const across = sub(rows.get(r)[c + 1], rows.get(r)[c - 1]);
    return add(p, mul(unit(cross(along, across)), height));
  }

  // A hand-placed proof route for this seed. Its first section takes the
  // position and normal of the actual returning fold at each row.
  const heights = [[7,.023],[18,.029],[29,.23],[36,.16],[43,.026],[51,.035],[60,.14],[65,.25]];
  const shoulder = Array.from({ length: 59 }, (_, i) => {
    const row = i + 7, j = Math.max(1, heights.findIndex(([r]) => r >= row));
    const [a, lo] = heights[j - 1], [b, hi] = heights[j];
    return lane(row, 5, lo + (hi - lo) * smooth(a, b, row));
  });
  const launch = lane(7, 5, 0);
  const tail = [[-.42,-.46,1.14],[-.55,-.50,1.18],[-.70,-.52,1.28],[-.95,-.52,1.37],[-1.15,-.38,1.49]];
  const hero = route("Opening transit", 1, [
    ...Array.from({ length: 10 }, (_, i) => mix(launch, shoulder[0], i / 10)),
    ...spline([...shoulder, ...tail])
  ], 255, 1, .63);
  hero.stations = [7, 18, 29].map(row => {
    const p = shoulder[row - 7];
    return { row, p, distance: hero.distances[hero.points.findIndex(q => length(sub(q, p)) < 1e-9)],
      surfaceClearance: index.clearance(p) };
  });
  const heroAudit = auditPath(hero, index, openingCap(scene), { originContact: true });
  if (heroAudit.collisions.length || heroAudit.lowerClearance <= 0 || heroAudit.openings.length !== 1) {
    throw new Error("The proof route failed the opening or clearance audit: " + JSON.stringify(heroAudit));
  }

  const candidates = [
    { id:"Outer ridge", family:0, count:105, gain:.61,
      guides:Array.from({length:19}, (_, i) => lane(8+i, 8, .025 + .009 * Math.sin(i*.29))) },
    { id:"Returning shoulder", family:0, count:90, gain:.55,
      guides:Array.from({length:17}, (_, i) => lane(42+i, 2, -.026 - .012 * Math.sin(i*.18))) },
    { id:"Upper release", family:2, count:105, gain:.54,
      guides:[lane(17, 7,.042),[1.40,.57,1.13],[1.49,.71,1.20],[1.49,.91,1.34],
        [1.32,1.14,1.48],[1.04,1.20,1.48],[.81,1.10,1.39],[.72,1.03,1.35]] },
    { id:"Fold wake", family:2, count:90, gain:.41,
      guides:[[1.44,.84,1.37],[1.52,.96,1.50],[1.63,1.06,1.62],[1.76,1.10,1.71],[1.92,1.07,1.74]] },
    { id:"Near loop", family:3, count:185, gain:.78,
      guides:[[.95,-.18,1.28],[.79,-.30,1.44],[.52,-.51,1.61],[.10,-.65,1.71],[-.24,-.55,1.74],
        [-.26,-.27,1.81],[-.02,-.05,1.77],[.28,-.12,1.66],[.35,-.32,1.50],[.23,-.47,1.35],[.03,-.45,1.24]] },
    { id:"Lower return", family:3, count:160, gain:.66,
      guides:[[-.45,-.56,1.40],[-.65,-.76,1.51],[-.64,-1.02,1.65],[-.41,-1.33,1.63],
        [.03,-1.42,1.43],[.30,-1.23,1.20],[.24,-1.03,1.11],[-.05,-.94,1.08],[-.27,-.87,1.17]] },
    { id:"Lower scattering", family:2, count:75, gain:.39,
      guides:[[-.43,-1.28,1.65],[-.54,-1.51,1.61],[-.52,-1.78,1.47],[-.33,-1.96,1.30],[-.08,-2.02,1.22]] },
    { id:"Deep return", family:1, count:120, gain:.58,
      guides:[[1.33,.59,.86],[1.52,.48,.63],[1.58,.21,.47],[1.55,-.08,.37],
        [1.39,-.38,.40],[1.16,-.58,.54],[.98,-.56,.60],[.89,-.49,.67]] }
  ];
  const paths = [hero], audits = [heroAudit], rejected = [];
  for (const candidate of candidates) {
    const { id, family, count, gain, guides } = candidate;
    const speed = .29 + .36 * chance.random();
    // Try the nearest clear depth for a return, without moving its XY silhouette.
    const offsets = family === 3 ? [0, .10, .20, .32, .46, .62] : [0];
    for (const depth of offsets) {
      const shifted = guides.map(([x, y, z]) => [x, y, z + depth]);
      const path = route(id, family, spline(shifted), count, gain, speed);
      const audit = { ...auditPath(path, index), depthOffset: depth };
      if (audit.collisions.length || audit.lowerClearance <= 0) rejected.push(audit);
      else { paths.push(path); audits.push(audit); break; }
    }
  }
  return { paths, audits, rejected, index };
}

export function locate(path, s) {
  const { points, distances } = path;
  let low = 0, high = distances.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (distances[mid] > s) high = mid;
    else low = mid;
  }
  return mix(points[low], points[high], clamp((s - distances[low]) / (distances[high] - distances[low])));
}


// Deterministic trajectories for every generated seed. Unlike the audited
// seed-863 proof routes above, these routes are sampled from each seed's own
// extension mesh, so they follow that composition rather than reusing a
// hand-authored path from another seed.
export function buildGeneratedFlow(scene) {
  // Ordinary seeds have no corrected 863 extension/joint. Build routes from
  // the surfaces that actually exist in their generated scene instead.
  const index = meshIndex(scene);
  const chance = rng("unbound-trajectories:" + scene.plan.seed);
  const paths = [];
  const primaryMeshes = scene.meshes
    .filter(mesh => mesh.patch && mesh.patch.kind === "primary")
    .sort((a,b) => a.patch.id - b.patch.id);

  for (const [meshNumber, mesh] of primaryMeshes.entries()) {
    const patch = mesh.patch;
    const family = meshNumber % 4;
    const specs = [
      { u:-.52, id:"Surface current" },
      { u:-.24, id:"Crossing current" },
      { u:.08, id:"Central drift" },
      { u:.37, id:"Returning arc" },
      { u:.61, id:"Outer trace" }
    ];
    for (const spec of specs) {
      const guides = [];
      for (let i=0; i<=30; i++) {
        const v = -.82 + i * 1.64 / 30;
        const u = spec.u + .055 * Math.sin(i * .21 + meshNumber * 1.7);
        const sample = patch.point(u,v);
        if (patch.domain(u,v,sample.p) < .018) continue;
        const before = patch.point(u,Math.max(-.98,v-.008)).p;
        const after = patch.point(u,Math.min(.98,v+.008)).p;
        const left = patch.point(Math.max(-.98,u-.008),v).p;
        const right = patch.point(Math.min(.98,u+.008),v).p;
        const normal = unit(cross(sub(after,before),sub(right,left)));
        const plus = add(sample.p,mul(normal,.055));
        const minus = add(sample.p,mul(normal,-.055));
        const p = index.clearance(plus) >= index.clearance(minus) ? plus : minus;
        guides.push(p);
      }
      if (guides.length < 6) continue;
      const path = route(
        "Seed " + scene.plan.seed + " · " + spec.id + " " + (meshNumber + 1),
        family, spline(guides), 80 + Math.round(chance.random()*70),
        .38 + chance.random()*.24, .24 + chance.random()*.34
      );
      paths.push(path);
    }
  }
  return { paths, audits:[], rejected:[], index, generated:true };
}
