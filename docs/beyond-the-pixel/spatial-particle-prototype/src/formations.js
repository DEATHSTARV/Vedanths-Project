import { rng, noise2D } from "../../../press/pen.js";
import { foldSurface } from "./folding.js";
import { add, sub, mul, dot, cross, length, unit, mix, clamp, smooth, frame } from "./math.js";

function makePatch(plan, spec, id, kind) {
  const chance = rng("spatial:patch:" + plan.seed + ":" + id);
  const noise = noise2D("spatial:contour:" + plan.seed + ":" + id);
  const range = (lo, hi) => chance.range(lo, hi);
  const basis = frame(spec.normal, spec.roll);
  const phase = range(-Math.PI, Math.PI);
  const bend = range(-1.0, 1.0);
  const tear = range(.20, .58);
  const pinch = { at: range(-.59, .64), amount: range(.21, .69), width: range(.13, .39) };
  const holeCount = kind === "fragment" ? chance.int(0, 1) : chance.int(1, kind === "primary" ? 4 : 2);
  const holes = Array.from({length: holeCount}, () =>
    [range(-.64, .66), range(-.77, .78), range(.087, .26), range(.11, .30)]);
  const bosses = Array.from({ length: kind === "primary" ? chance.int(2, 4) : chance.int(1, 2) }, () => ({
    u: range(-.67, .66), v: range(-.73, .73), w: range(.24, .63), h: range(.29, .69),
    height: chance.pick([-1, 1]) * range(.18, kind === "primary" ? .63 : .57),
    shear: range(-.9, .9)
  }));
  const foldCount = kind === "fragment" ? 1 : chance.int(2, 4);
  const folds = Array.from({length: foldCount}, (_, i) => {
    const angle = range(-Math.PI, Math.PI);
    return {
      axis: [Math.cos(angle), Math.sin(angle)], offset: range(-.55, .53),
      skew: range(-.31, .31), spread: i === 0 ? range(.17, .45) : range(.040, .17),
      turn: chance.pick([-1, 1]) * (i === 0 ? range(1.62, 3.28) : range(.48, 2.37)),
      locality: i === 0 ? 1.56 : range(.42, 1.17), center: range(-.50, .47),
      drift: range(-.23, .26)
    };
  });

  const refined = plan.version === "after";
  const sculpt = rng("spatial:return:" + plan.seed + ":" + id);
  const throat = sculpt.range(-.36, .44);
  const shoulderWidth = sculpt.range(.26, .48);

  function base(u, v) {
    const pinchWeight = Math.exp(-((v - pinch.at) ** 2) / (pinch.width ** 2));
    const width = refined
      ? 1.14 - pinch.amount * .62 * Math.exp(-(((v - throat) / shoulderWidth) ** 2)) +
        .24 * Math.sin(v * 3.7 + phase) + .20 * smooth(-.18, .73, Math.abs(v-throat))
      : 1 - pinch.amount * pinchWeight + .21 * Math.sin(v * 4.7 + phase);
    let local = [u * width * spec.wide + spec.wide * bend * .35 * v * v,
      v * spec.tall * (1 + .13 * Math.sin(u * 4.3 + phase)),
      (u*u * bend * .34 + .19 * Math.sin(v * 2.7 + phase) * u) * (spec.wide + spec.tall) * .5];
    let ridge = 0;
    for (const lobe of bosses) {
      const x = (u - lobe.u + lobe.shear * (v - lobe.v)) / lobe.w;
      const y = (v - lobe.v) / lobe.h;
      const radius = x * x + y * y;
      const profile = Math.exp(-radius);
      const rise = lobe.height * profile * Math.sqrt(spec.wide * spec.tall);
      local[2] += rise;
      local[0] += rise * .32 * Math.tanh(1.8 * x);
      local[1] -= rise * .22 * Math.tanh(1.7 * y);
      ridge = Math.max(ridge, Math.abs(lobe.height) * .72 *
        Math.exp(-((radius - 1.18) * (radius - 1.18)) * 1.43));
    }
    return { local, ridge };
  }
  const hinges = folds.slice(0, kind === "fragment" ? 1 : 2).map((fold, i) => ({
    ...fold, phase: phase + i, offset: i === 0 ? sculpt.range(-.49, -.24) : sculpt.range(.02, .36),
    spread: i === 0 ? sculpt.range(.38, .55) : sculpt.range(.17, .31),
    turn: Math.sign(fold.turn) * (i === 0 ? sculpt.range(2.23, 2.96) : sculpt.range(.68, 1.43)),
    center: i === 0 ? sculpt.range(-.12, .17) : sculpt.range(-.37, .38),
    locality: i === 0 ? sculpt.range(1.15, 1.53) : sculpt.range(.71, 1.12)
  }));
  const folded = refined ? foldSurface((u,v) => base(u,v).local, hinges, [spec.wide, spec.tall]) : null;

  function point(u, v) {
    const shapedBase = base(u, v);
    let { local, ridge } = shapedBase;
    if (refined) local = folded(u, v);
    for (const [i, fold] of (refined ? hinges : folds).entries()) {
      const [nx, ny] = fold.axis;
      const along = -ny * u + nx * v;
      const across = nx * u + ny * v - fold.offset - fold.skew * along ** 2 -
        .10 * Math.sin(along * 3.8 + phase + i);
      const end = 1 - smooth(fold.locality * .48, fold.locality, Math.abs(along - fold.center));
      // The finite-width bend integrates a turning tangent. The outgoing
      // material can turn through more than 90 degrees and double back.
      const theta = fold.turn * end * (.81 + .19 * Math.sin(along * 3.1 + phase + i));
      if (!refined && across > 0 && Math.abs(theta) > .001) {
        const arc = Math.min(across, fold.spread);
        const turn = theta * arc / fold.spread;
        const radius = fold.spread / theta;
        const beyond = across - arc;
        const flat = radius * Math.sin(turn) + beyond * Math.cos(turn) - across;
        const height = radius * (1 - Math.cos(turn)) + beyond * Math.sin(turn);
        const scale = Math.hypot(nx * spec.wide, ny * spec.tall);
        const localDirection = [nx * spec.wide / scale, ny * spec.tall / scale, 0];
        local = add(local, add(mul(localDirection, flat * scale * (i === 0 ? 1 : .84)),
          [-ny * fold.drift * across * end, nx * fold.drift * across * end, height * scale]));
      }
      ridge = Math.max(ridge, end * Math.min(1, Math.abs(fold.turn) / 2.1) *
        Math.exp(-(((across - fold.spread * .42) / (fold.spread * .67 + .019)) ** 2)));
    }
    const grain = noise(u * 5.4 + 13, v * 6.2 + 54);
    local[2] += (grain - .5) * .082 * spec.wide;
    const world = add(spec.center, add(add(mul(basis[0], local[0]), mul(basis[1], local[1])), mul(basis[2], local[2])));
    const strain = plan.fault(world[0] * 1.5 + world[2] + 39, world[1] * 1.4 + 18) - .5;
    world[2] += strain * .22;
    world[0] += strain * .10;
    const center = plan.focus;
    const shaped = spec.worldFrame ? world : [center[0] + (world[0] - center[0]) * .88,
      center[1] + (world[1] - center[1]) * 1.20, center[2] + (world[2] - center[2]) * .88];
    let p = shaped;
    if (spec.root) {
      const blend = 1 - smooth(.015, .40, Math.hypot(u * 1.14, (v + .56) * 1.1));
      const basePoint = add(add(spec.root.p, mul(spec.root.side, u * spec.wide * .68)),
        mul(spec.root.along, (v + .56) * spec.tall));
      p = mix(shaped, basePoint, blend * .86);
    }
    return { p, ridge, grain };
  }

  function domain(u, v, world) {
    const a = Math.atan2(v, u);
    const radius = Math.hypot(u, v);
    const contour = .87 + .12 * Math.sin(a * 3 + phase) + .13 * Math.sin(a * 5 - phase * 1.3) +
      .064 * Math.cos(a * 9 + phase) + .27 * (noise(u * 3.7 + 10, v * 4.3 + 89) - .5);
    let edge = contour - radius;
    if (refined && kind !== "fragment") {
      // A notch deepens on only one shoulder. Interior openings are cut
      // in material coordinates, so the triangles themselves are absent.
      edge += .10 * Math.sin(a * 2.4 + phase) * smooth(.36, .79, radius);
      const aperture = Math.hypot((u + .03 + .44 * v) / .21, (v - throat * .51) / .37);
      edge = Math.min(edge, (aperture - .76 - noise(u * 7 + 12, v * 9 + 27) * .34) * .19);
    }
    const broken = noise(u * 10.4 + 65, v * 9.5 + 16);
    edge += (broken - .5) * (.07 + tear * .17) - .14 *
      smooth(.51, .93, radius) * smooth(.52, .85, broken);
    for (const [x, y, w, h] of holes) {
      const d = Math.hypot((u - x) / w, (v - y) / h);
      edge = Math.min(edge, (d - .77 - .54 * (broken - .5)) * Math.min(w, h));
    }
    return Math.min(edge, plan.voidDistance(world) * .16);
  }
  return { id, kind, ...spec, point, domain };
}

export function formSurfaces(plan) {
  if (plan.version === "after") {
    return plan.seed === 863 ? refineConservatively(plan) : refinedSurfaces(plan);
  }
  const patches = [];
  const chance = rng("spatial:secondary:" + plan.seed);
  const range = (a, b) => chance.range(a, b);
  for (const spec of plan.primary) patches.push(makePatch(plan, spec, patches.length, "primary"));
  const primaries = patches.slice();
  for (const parent of primaries) {
    for (let j = 0; j < parent.children; j++) {
      const v = range(-.80, .79), u = range(-.63, .67);
      const {p} = parent.point(u, v);
      const du = sub(parent.point(u + .03, v).p, p), dv = sub(parent.point(u, v + .03).p, p);
      const outward = unit(cross(du, dv));
      const reach = range(.10, .62) + (1 - parent.ties) * .27;
      const center = add(add(p, mul(outward, reach * chance.pick([-1, 1]))),
        mul(unit(du), range(-.38, .52)));
      const normal = add(mul(outward, range(-.56, .91)), [range(-1, 1), range(-1, 1), range(-.8, .8)]);
      patches.push(makePatch(plan, {
        center, normal, roll: range(-2, 2), wide: range(.27, .77) * parent.wide,
        tall: range(.26, .81) * parent.tall, light: parent.light * range(.47, 1.0), parent: parent.id
      }, patches.length, "secondary"));
    }
  }
  for (let j = 0; j < plan.detached; j++) {
    const parent = chance.pick(primaries);
    const p = parent.point(chance.pick([-1, 1]) * range(.65, .96), range(-.77, .78)).p;
    const offset = [range(-.63, .63), range(-.6, .6), range(-.91, .91)];
    patches.push(makePatch(plan, {
      center: add(p, offset), normal: add(parent.normal, [range(-.5, .5), range(-.6, .6), range(-.6, .6)]),
      roll: parent.roll + range(-.8, .8), wide: range(.077, .26), tall: range(.08, .30),
      light: parent.light * range(.35, .84), parent: parent.id
    }, patches.length, "fragment"));
  }
  return patches;
}

function retainedSite(parent, chance, edge) {
  let best, rank = -Infinity;
  for (let i = 0; i < 25; i++) {
    const angle = chance.range(-Math.PI, Math.PI);
    const radius = edge ? chance.range(.52, 1.06) : chance.range(.25, .76);
    const u = Math.cos(angle) * radius, v = Math.sin(angle) * radius;
    const {p, ridge} = parent.point(u, v);
    const clearance = parent.domain(u, v, p);
    if (clearance < 0) continue;
    const score = edge ? -clearance * 5 + chance.range(0, .34) : clearance + ridge * .16 + chance.range(0, .20);
    if (score > rank) {
      const side = unit(sub(parent.point(u + .012, v).p, parent.point(u - .012, v).p));
      const along = unit(sub(parent.point(u, v + .012).p, parent.point(u, v - .012).p));
      best = { p, side, along, normal: unit(cross(side, along)) };
      rank = score;
    }
  }
  return best;
}

function refinedSurfaces(plan) {
  const chance = rng("spatial:refinement:" + plan.seed);
  const range = (a,b) => chance.range(a,b);
  const patches = plan.primary.map((spec,i) => {
    if (i === 1 && plan.primary.length === 2) {
      // In a two-body plan the companion needs enough breadth to remain
      // legible through the primary opening and from the opposite side.
      const separation = mul(frame(spec.normal, spec.roll)[2], .19);
      return makePatch(plan, { ...spec, center: add(spec.center, separation),
        wide: spec.wide * 1.16, tall: spec.tall * 1.09 }, i, "primary");
    }
    return makePatch(plan, spec, i, "primary");
  });
  const primaries = patches.slice();
  for (const parent of primaries) {
    for (let j = 0; j < parent.children; j++) {
      const site = retainedSite(parent, chance, j % 2 === 0);
      if (!site) continue;
      const attached = j % 2 === 0;
      const sign = chance.pick([-1,1]);
      const center = add(site.p, add(mul(site.along, range(.25,.66) * sign),
        mul(site.normal, attached ? range(.13,.31) : range(.34,.60) * sign)));
      const normal = unit(add(mul(site.normal, range(.45, .95)), add(
        mul(site.side, range(-.86, .86)), mul(site.along, range(-.90, .90)))));
      patches.push(makePatch(plan, {
        center, normal, roll: range(-1.7,1.7), wide: parent.wide * range(.37,.72),
        tall: parent.tall * range(.33,.62), light: parent.light * range(.47,1),
        parent: parent.id, worldFrame: true, root: attached ? site : null
      }, patches.length, "secondary"));
    }
  }
  for (let j = 0; j < plan.detached; j++) {
    const parent = chance.pick(primaries);
    const site = retainedSite(parent, chance, true);
    if (!site) continue;
    const center = add(site.p, add(mul(site.side, range(.12,.32) * chance.pick([-1,1])),
      mul(site.normal, range(.19,.46) * chance.pick([-1,1]))));
    patches.push(makePatch(plan, { center, normal: site.normal, roll: parent.roll + range(-.49,.49),
      wide: range(.07,.17), tall: range(.09,.23), light: parent.light * range(.35,.84),
      parent: parent.id, worldFrame: true }, patches.length, "fragment"));
  }
  return patches;
}

function refineConservatively(plan) {
  const before = formSurfaces({ ...plan, version: "before" });
  const primaries = before.filter(patch => patch.kind === "primary");
  const height = patch => patch.point(0,0).p[1];
  const upper = before.filter(patch => patch.kind !== "primary")
    .sort((a,b) => height(b) - height(a))[0];
  if (!upper) return before;
  const at = upper.point(0,0).p;
  let attachment;
  let score = -Infinity;
  for (const primary of primaries.filter(patch => patch.id === upper.parent)) {
    for (let a = 0; a < 52; a++) for (const radius of [.63, .77, .91]) {
      const angle = a / 52 * Math.PI * 2;
      const u = Math.cos(angle) * radius, v = Math.sin(angle) * radius;
      const {p,ridge} = primary.point(u,v);
      const margin = primary.domain(u,v,p);
      if (margin < .008 || margin > .20) continue;
      const rank = -length(sub(p,at)) + .11 * p[1] + .11 * ridge - .26 * margin;
      if (rank <= score) continue;
      const tangent = unit(sub(primary.point(u + .018,v).p, primary.point(u - .018,v).p));
      const along = unit(sub(primary.point(u,v + .018).p, primary.point(u,v - .018).p));
      attachment = { p, tangent, normal: unit(cross(tangent, along)), primary };
      score = rank;
    }
  }
  if (!attachment) return before;
  const direction = dot(sub(at,attachment.p),attachment.normal) < 0 ? -1 : 1;
  const nearby = add(attachment.p, add(mul(attachment.normal, .24 * direction),
    mul(attachment.tangent, .19)));
  const outer = before.filter(patch => patch.kind === "secondary" && patch.id !== upper.id)
    .map(patch => [patch, length(sub(patch.point(0,0).p, plan.focus))])
    .filter(([,distance]) => distance > 1.1).sort((a,b) => b[1] - a[1]).slice(0,2);
  return before.map(patch => {
    if (patch.id !== upper.id && !outer.some(([candidate]) => candidate.id === patch.id)) return patch;
    const world = patch.point(0,0).p;
    const separation = patch.id === upper.id ? mul(sub(nearby, at), .82) :
      [.02 * Math.sign(world[0] - plan.focus[0]), 0, .23 * (world[2] < plan.focus[2] ? -1 : 1)];
    return { ...patch, point(u,v) {
      const value = patch.point(u,v);
      return { ...value, p: add(value.p,separation) };
    }};
  });
}
