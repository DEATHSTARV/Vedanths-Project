import { add, sub, mul, dot, cross, length, mix, clamp } from "./math.js";

const EPS = 1e-6;
const CLEARANCE = .037;

function section(vertices, distance) {
  const hits = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, a = distance[i], b = distance[j];
    if (Math.abs(a) <= EPS) hits.push(vertices[i]);
    if ((a < -EPS && b > EPS) || (a > EPS && b < -EPS)) {
      hits.push(mix(vertices[i], vertices[j], a / (a - b)));
    }
  }
  return hits;
}

function planarRelation(a, b, normal) {
  const dominant = normal.reduce((axis, value, i) => Math.abs(value) > Math.abs(normal[axis]) ? i : axis, 0);
  const project = p => p.filter((_, i) => i !== dominant);
  const lhs = a.map(project), rhs = b.map(project);
  let minimum = Infinity;
  for (const triangle of [lhs, rhs]) {
    for (let i = 0; i < 3; i++) {
      const [x, y] = triangle[(i + 1) % 3].map((p, axis) => p - triangle[i][axis]);
      const size = Math.hypot(x, y);
      if (size < EPS) continue;
      const projection = ([u, v]) => (-y * u + x * v) / size;
      const l = lhs.map(projection), r = rhs.map(projection);
      const overlap = Math.min(Math.max(...l), Math.max(...r)) - Math.max(Math.min(...l), Math.min(...r));
      if (overlap < -EPS) return null;
      minimum = Math.min(minimum, overlap);
    }
  }
  return minimum > 4 * EPS ? "overlap" : "tangent";
}

function nearInterior(a, verticesB, normalB, clearance) {
  const signed = dot(sub(a, verticesB[0]), normalB);
  if (Math.abs(signed) > clearance) return false;
  const p = sub(a, mul(normalB, signed));
  for (let i = 0; i < 3; i++) {
    const edge = sub(verticesB[(i + 1) % 3], verticesB[i]);
    if (dot(cross(edge, sub(p, verticesB[i])), normalB) < -EPS) return false;
  }
  return true;
}

export function classify(a, b) {
  const av = a.vertices.map(v => v.p), bv = b.vertices.map(v => v.p);
  const ad = av.map(p => dot(sub(p, bv[0]), b.normal));
  const bd = bv.map(p => dot(sub(p, av[0]), a.normal));
  const direction = cross(a.normal, b.normal);
  const angle = length(direction);
  const separates = (ad.every(d => d > EPS) || ad.every(d => d < -EPS) ||
    bd.every(d => d > EPS) || bd.every(d => d < -EPS));
  if (angle < .055) {
    const distance = Math.max(...ad.map(Math.abs), ...bd.map(Math.abs));
    if (distance < 8 * EPS) {
      const type = planarRelation(av, bv, a.normal);
      return type ? { type } : null;
    }
    if (separates && distance < CLEARANCE && planarRelation(av, bv, a.normal)) return { type: "close" };
    if (angle < EPS) return null;
  }
  if (!separates && angle >= EPS) {
    const lhs = section(av, ad), rhs = section(bv, bd);
    if (!lhs.length || !rhs.length) return null;
    const axis = mul(direction, 1 / angle);
    const origin = lhs[0];
    const project = p => dot(sub(p, origin), axis);
    const l = lhs.map(project), r = rhs.map(project);
    const min = Math.max(Math.min(...l), Math.min(...r));
    const max = Math.min(Math.max(...l), Math.max(...r));
    if (max < min - EPS) return null;
    if (max - min <= 6 * EPS || angle < .055) return { type: "tangent" };
    return { type: "crossing", segment: [add(origin, mul(axis, min)), add(origin, mul(axis, max))], angle };
  }
  if (Math.abs(dot(a.normal, b.normal)) > .63 &&
      (nearInterior(a.center, bv, b.normal, CLEARANCE) || nearInterior(b.center, av, a.normal, CLEARANCE))) {
    return { type: "close" };
  }
  return null;
}

export function findContacts(meshes, plan) {
  const unit = .18;
  const grid = new Map(), segments = [], nearby = [];
  const totals = { crossing: 0, tangent: 0, overlap: 0, close: 0, major: 0 };
  const keys = face => {
    const extents = [0, 1, 2].map(k => {
      const samples = face.vertices.map(v => v.p[k]);
      return [Math.floor((Math.min(...samples) - CLEARANCE) / unit),
        Math.floor((Math.max(...samples) + CLEARANCE) / unit)];
    });
    const result = [];
    for (let x = extents[0][0]; x <= extents[0][1]; x++)
      for (let y = extents[1][0]; y <= extents[1][1]; y++)
        for (let z = extents[2][0]; z <= extents[2][1]; z++) result.push(x + ":" + y + ":" + z);
    return result;
  };
  let number = 0;
  for (const mesh of meshes) for (const face of mesh.faces) {
    face.number = number++;
    const bins = keys(face), candidates = new Set();
    for (const key of bins) {
      const bucket = grid.get(key);
      if (!bucket) continue;
      for (const other of bucket) candidates.add(other);
    }
    for (const other of candidates) {
      const same = face.patch.id === other.patch.id;
      if (same && face.vertices.some(vertex => other.vertices.includes(vertex))) continue;
      if (same && dot(face.normal, other.normal) > .7 &&
          !face.vertices.some(v => v.key.startsWith("clip")) && !other.vertices.some(v => v.key.startsWith("clip"))) {
        // Adjacent facets on a continuous sheet are not independent layers.
        if (length(sub(face.center, other.center)) < .07) continue;
      }
      const result = classify(face, other);
      if (!result) continue;
      if (same && result.type !== "crossing") continue;
      const { type, segment } = result;
      totals[type]++;
      face.contacts[type] = true;
      other.contacts[type] = true;
      if (segment) {
        const midpoint = mix(...segment, .5);
        const focal = clamp(1 - length(sub(midpoint, plan.focus)) / 1.4);
        const bias = plan.fault(midpoint[0] * 3 + 47, midpoint[1] * 3 + midpoint[2] + 88);
        const major = result.angle > .42 && Math.max(face.ridge, other.ridge, face.curvature, other.curvature) > .35 &&
          focal * .59 + bias * .43 > .48 && face.patch.kind !== "fragment" && other.patch.kind !== "fragment";
        if (major) {
          face.contacts.major = true;
          other.contacts.major = true;
          totals.major++;
        }
        segments.push({ segment, major });
      } else if (nearby.length < 12000) nearby.push({ p: face.center, type });
    }
    for (const key of bins) {
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(face);
    }
  }
  return { segments, nearby, totals };
}
