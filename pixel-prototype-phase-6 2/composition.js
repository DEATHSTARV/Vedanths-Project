import { noise2D, rng } from "../../press/pen.js";

export function compose(seed, aspect) {
  const chance = rng("phase6:composition:" + seed);
  const width = 900;
  const height = width / aspect;
  const roots = [];
  const wanted = chance.int(4, 6);
  const center = { x: width * chance.range(.34, .66), y: height * chance.range(.35, .65) };
  for (let i = 0; i < wanted; i++) {
    let best, rank = -Infinity;
    for (let j = 0; j < 46; j++) {
      const x = chance.range(85, width - 85);
      const y = chance.range(125, height - 125);
      const distance = Math.min(...roots.map(root => Math.hypot(root.x - x, root.y - y)));
      if (distance < 174) continue;
      const central = Math.hypot(x - center.x, (y - center.y) * .7);
      const score = i === 0 ? -central : -Math.abs(distance - (i === 1 ? 248 : 325))
        - central * (i === wanted - 1 ? -.12 : .08) + chance.range(0, 144);
      if (score > rank) {
        best = { x, y };
        rank = score;
      }
    }
    if (!best) continue;
    const nearest = roots.reduce((near, root) =>
      !near || Math.hypot(root.x - best.x, root.y - best.y) < Math.hypot(near.x - best.x, near.y - best.y)
        ? root : near, null);
    const bearing = nearest ? Math.atan2(nearest.y - best.y, nearest.x - best.x) : chance.range(-Math.PI, Math.PI);
    roots.push({
      ...best, angle: bearing + chance.range(-1.38, 1.38),
      weight: i === 0 ? chance.range(1.23, 1.55) : chance.range(.53, 1.41),
      grain: chance.range(.18, .84), bend: chance.range(-.018, .018),
      forks: chance.int(1, i === 0 ? 4 : 3)
    });
  }
  const strain = noise2D("phase6:terrain:" + seed);
  const pressure = (x, y) => strain(x / 72 + .24, y / 111 + .9) * .73 +
    strain(x / 23 + 179, y / 32 + 53) * .27;
  const joins = roots.map((root, i) => roots.map((other, j) => {
    if (i === j) return 1;
    const pair = rng("phase6:encounter:" + seed + ":" + Math.min(i, j) + ":" + Math.max(i, j));
    return pair.range(0, 1);
  }));
  return { seed, name: "Seed " + seed, aspect, width, height, roots, pressure, joins };
}
