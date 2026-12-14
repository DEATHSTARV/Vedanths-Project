import { noise2D } from "../../press/pen.js";
import { clamp } from "./placement.js";

export function populatePeriphery(plan, growth, budget, chance) {
  if (!budget || !growth.marks.length) return [];
  const curls = noise2D("phase6:periphery:" + plan.seed);
  const emitters = [];
  const points = [];
  const limit = Math.round(budget * .60);
  const count = Math.min(32, Math.max(5, Math.round(growth.marks.length / 570)));
  for (let i = 0; i < count; i++) {
    let site, rank = -Infinity;
    for (let j = 0; j < 36; j++) {
      const root = chance.pick(growth.marks);
      const local = growth.space.inspect(root.x, root.y, root.family);
      if (local.crowd > 7 || local.crowd < 2) continue;
      const room = Math.min(root.x, root.y, plan.width - root.x, plan.height - root.y);
      const spacing = Math.min(154, ...emitters.map(emitter => Math.hypot(emitter.root.x - root.x, emitter.root.y - root.y)));
      const score = spacing * .022 + Math.min(room, 105) * .011 + (7 - local.crowd) * .13 + chance.random();
      if (score > rank) { rank = score; site = { root, local }; }
    }
    if (!site) continue;
    const { root, local } = site;
    const normal = Math.atan2(local.dy, local.dx);
    const tangent = Math.cos(root.angle - normal - Math.PI / 2) > 0 ? 1 : -1;
    emitters.push({ root, normal, angle: normal + tangent * chance.range(.38, 1.20),
      bend: tangent * chance.range(.010, .034), length: chance.range(51, 204), light: chance.range(.40, .91) });
  }
  for (const emitter of emitters) {
    const { root, normal, angle, bend, length, light } = emitter;
    const strands = Math.round(chance.range(5, 10));
    const allocation = Math.floor(limit / emitters.length / strands);
    for (let strand = 0; strand < strands; strand++) {
      let x = root.x, y = root.y, heading = angle + chance.gauss(0, .13), travel = 0;
      const reach = length * chance.range(.65, 1.4);
      const twist = bend * chance.range(.77, 1.26);
      let left = false;
      for (let n = 0; n < allocation && travel < reach; n++) {
        const t = travel / reach;
        const noisyCurl = (curls(x / 34 + 36, y / 34 + 81) - .5) * .092;
        heading += noisyCurl + twist * (1.13 - t * .58);
        const push = 1.8 + t * 2.36 + chance.range(0, 1.35);
        x += Math.cos(heading) * push + Math.cos(normal) * Math.max(0, 1 - travel / 25);
        y += Math.sin(heading) * push + Math.sin(normal) * Math.max(0, 1 - travel / 25);
        travel += push;
        if (x < 2 || y < 2 || x > plan.width - 2 || y > plan.height - 2) break;
        const local = growth.space.inspect(x, y, root.family, 22);
        left ||= local.distance > 14;
        const arrival = left && local.distance < 9 && travel > 26;
        const pulse = .42 + .58 * Math.sin(travel / 12 + strand * .31) ** 2;
        if (local.distance > 5 && chance.random() < pulse * (1 - t * .48)) {
          points.push({ x, y, family: root.family, front: root.front, role: 3,
            size: chance.range(.56, 1.67 + (1 - t) * 1.37), energy: clamp(light * pulse + (arrival ? .11 : 0)),
            alpha: chance.range(.24, .79) * (1 - t * .63), core: .11 + light * .15 });
        }
        if (arrival) break;
      }
    }
  }
  // Shed individually from real exposed particles. Dispersion falls with distance.
  const attempts = budget * 6;
  for (let i = 0; i < attempts && points.length < budget; i++) {
    const root = chance.pick(growth.marks);
    const local = growth.space.inspect(root.x, root.y, root.family);
    const edge = local.crowd < 6;
    if (!edge && chance.chance(.83)) continue;
    const normal = edge ? Math.atan2(local.dy, local.dx) + chance.gauss(0, .67) : chance.range(-Math.PI, Math.PI);
    const radius = edge ? 5 + 134 * chance.random() ** 3.9 : chance.range(1, 7);
    const x = root.x + Math.cos(normal) * radius, y = root.y + Math.sin(normal) * radius;
    if (x < 2 || y < 2 || x > plan.width - 2 || y > plan.height - 2) continue;
    if (edge && radius > 12 && growth.space.inspect(x, y, root.family, 12).distance < 6) continue;
    const scale = chance.random();
    const fading = 1 / (1 + radius * .029);
    points.push({ x, y, family: root.family, front: root.front, role: 2,
      size: clamp(.55 + scale ** 2 * (edge ? 1.80 : 3.39), .55, 3.99),
      energy: chance.range(.06, .64) * (.75 + fading * .38),
      alpha: (.18 + .52 * scale) * fading, core: (edge ? .15 : .34) * fading });
  }
  return points;
}
