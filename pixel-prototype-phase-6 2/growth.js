import { rng } from "../../press/pen.js";
import { createNeighborhood, encounter } from "./interactions.js";

const TAU = Math.PI * 2;
const angleMix = (a, b, amount) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * amount;

export function createGrowth(plan, budget, steps = 126) {
  const chance = rng("phase6:growth:" + plan.seed);
  const marks = [];
  const joins = [];
  const fronts = [];
  const space = createNeighborhood(plan);
  const total = plan.roots.reduce((sum, root) => sum + root.weight, 0);
  let tick = 0;

  function settle(front, x, y, angle, parent, join = false, depth = 0) {
    const mark = { id: marks.length, x, y, angle, parent: parent?.id ?? -1,
      family: front.family, front: front.id, tick, depth, join, uses: 0 };
    marks.push(mark);
    front.edge.push(mark);
    space.add(mark);
    if (join) joins.push(mark);
    if (parent) parent.uses++;
    return mark;
  }

  for (const [family, root] of plan.roots.entries()) {
    const quota = Math.floor(budget * root.weight / total);
    const front = { id: family, family, x: root.x, y: root.y, angle: root.angle, bend: root.bend,
      grain: root.grain, quota: Math.floor(quota * .62), offspring: quota - Math.floor(quota * .62),
      forks: root.forks, spread: chance.range(.48, .93), edge: [], used: 1, born: 0, last: 0 };
    fronts.push(front);
    settle(front, root.x, root.y, root.angle, null);
  }

  function advance(front) {
    const grain = plan.pressure;
    const n = front.edge.length;
    let best, rank = -Infinity;
    for (let attempt = 0; attempt < 13; attempt++) {
      const recent = chance.chance(.67) ? Math.min(n, 125) : n;
      const parent = front.edge[n - chance.int(1, recent)];
      if (parent.uses >= 6) continue;
      const centerX = parent.x - front.x, centerY = parent.y - front.y;
      const turn = front.bend * Math.min(150, Math.hypot(centerX, centerY));
      const slope = front.angle + turn + (grain(parent.x + 112, parent.y - 91) - .5) * 2.55;
      const forward = angleMix(slope, parent.angle, chance.range(.14, .44));
      const heading = chance.chance(front.spread * .21) ? chance.range(-Math.PI, Math.PI) :
        forward + chance.gauss(0, .60 + front.spread * 1.06);
      const strength = grain(parent.x, parent.y);
      const step = chance.range(5.2, 9.5) + (1 - strength) * 3.05;
      const x = parent.x + Math.cos(heading) * step;
      const y = parent.y + Math.sin(heading) * step;
      const border = Math.min(x, y, plan.width - x, plan.height - y);
      const edgeBreak = 15 + grain(x + 344, y + 390) * 52;
      if (border < edgeBreak) continue;
      const local = space.inspect(x, y, front.family, 39);
      if (local.distance < 4.25 + (1 - strength) * 2.2 || local.crowd > 10) continue;
      const pressure = grain(x, y);
      // Dense but rough walls in the pressure field slow a front. A broad
      // front can continue on either side of one that a narrow tip cannot cross.
      if (pressure < .265 && (local.crowd < 4 || chance.chance(.88))) continue;
      const contact = encounter(plan, local, front, pressure);
      if (!contact.allowed) continue;
      const packing = 1 - Math.min(1, Math.abs(local.crowd - (3 + front.grain * 2)) / 7);
      const advance = Math.cos(slope - heading);
      const supporting = local.crowd > 1 ? .20 : -.16;
      const score = Math.min(.06, (border - edgeBreak) * .0025) + advance * (.22 + (1 - front.spread) * .30) + packing * .78 + supporting +
        pressure * .51 + contact.score + chance.range(0, .89);
      if (score > rank) {
        best = { x, y, heading: angleMix(forward, heading, .55), parent, join: contact.join };
        rank = score;
      }
    }
    if (!best) return false;
    settle(front, best.x, best.y, best.heading, best.parent, best.join, best.parent.depth + 1);
    front.used++;
    return true;
  }

  function branch(front) {
    if (front.forks === 0 || front.offspring === 0 || front.used < 130 || tick - front.last < 11) return;
    const progress = front.used / front.quota;
    if (progress < .11 + (front.children ?? 0) * .18 && tick < 75) return;
    let best, rank = -Infinity;
    for (let i = 0; i < 36; i++) {
      const parent = chance.pick(front.edge);
      const bearing = parent.angle + chance.pick([-1, 1]) * chance.range(.60, 2.12);
      const tx = parent.x + Math.cos(bearing) * 43, ty = parent.y + Math.sin(bearing) * 43;
      if (tx < 26 || tx > plan.width - 26 || ty < 26 || ty > plan.height - 26) continue;
      const local = space.inspect(tx, ty, front.family, 32);
      if (local.distance < 13) continue;
      const score = local.distance * .036 + plan.pressure(tx, ty) * .8 +
        Math.min(1, parent.depth / 46) * .25 + chance.range(0, .62);
      if (score > rank) { rank = score; best = { parent, bearing }; }
    }
    if (!best) return;
    const { parent, bearing } = best;
    const quota = front.forks === 1 ? front.offspring :
      Math.floor(front.offspring / front.forks * chance.range(.66, 1.46));
    front.offspring -= quota;
    front.forks--;
    front.children = (front.children ?? 0) + 1;
    front.last = tick;
    fronts.push({ id: fronts.length, family: front.family, x: parent.x, y: parent.y, angle: bearing,
      bend: chance.range(-.025, .025), quota, grain: chance.range(.21, .91), spread: chance.range(.31, .98),
      forks: 0, born: tick, parent: parent.id, used: 0, edge: [parent] });
  }

  function step() {
    tick++;
    for (const front of fronts.slice()) {
      const lifespan = Math.max(19, steps - front.born);
      const activity = Math.min(front.quota - front.used, Math.ceil(front.quota / lifespan * 1.27));
      for (let i = 0; i < activity; i++) advance(front);
      branch(front);
    }
  }
  return { marks, fronts, joins, space, step, get tick() { return tick; } };
}
