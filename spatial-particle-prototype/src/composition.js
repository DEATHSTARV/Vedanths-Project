import { rng, noise2D } from "../../../press/pen.js";
import { add, dot, mul } from "./math.js";

export function compose(seed) {
  const chance = rng("spatial:composition:" + seed);
  const fault = noise2D("spatial:strain:" + seed);
  const focus = [chance.range(-.38, .38), chance.range(-.46, .46), chance.range(-.16, .32)];
  const handedness = chance.pick([-1, 1]);
  const span = chance.range(1.16, 2.18);
  const split = chance.random();
  const count = chance.int(2, 4) + (split > .81 ? 1 : 0);
  const tendency = chance.random();
  const layout = tendency < .25 ? "Stacked" : tendency < .49 ? "Interleaved" :
    tendency < .74 ? "Offset" : "Suspended";
  const layouts = {
    Stacked: { spread: .88, rise: 2.65, depth: 1.18, ties: .80 },
    Interleaved: { spread: 1.28, rise: 1.74, depth: 1.72, ties: .96 },
    Offset: { spread: 1.75, rise: 1.93, depth: 1.15, ties: .61 },
    Suspended: { spread: 1.49, rise: 2.78, depth: 2.27, ties: .40 }
  };
  const settings = layouts[layout];
  const primary = [];
  const range = (lo, hi) => chance.range(lo, hi);
  for (let i = 0; i < count; i++) {
    const phase = (i / count) * Math.PI * 2 + range(-.72, .72);
    const level = i ? ((i - .48) / (count - 1) - .5) * settings.rise : .04;
    const push = i ? range(.66, 1.32) : .20;
    const center = add(focus, [Math.cos(phase) * settings.spread * push * .48 + level * handedness * .22,
      level + range(-.39, .29), Math.sin(phase) * settings.depth * push * .62 + range(-.31, .24)]);
    const scale = i === 0 ? 1 : range(.49, .93);
    primary.push({ center, normal: [range(-.88, .88), range(-.59, .55), range(.38, 1.12) * (i % 2 ? -1 : 1)],
      roll: range(-1.45, 1.45), wide: scale * range(.96, 1.55), tall: scale * span * range(.56, .93),
      light: i === 0 ? 1 : range(.39, .89), ties: settings.ties,
      children: chance.int(1, 3) + (i === 0 ? 1 : 0) });
  }
  const holes = [0, 1].map(index => ({
    position: add(focus, [handedness * (index ? -.64 : .38) + range(-.4, .4),
      range(-.82, .89), range(-.31, .37)]),
    radius: [range(.21, .43), range(.29, .67), range(.39, .79)]
  }));
  const voidDistance = p => {
    let result = 1;
    for (const {position, radius} of holes) {
      const d = p.map((axis, i) => (axis - position[i]) / radius[i]);
      const rough = fault(p[0] * 3 + p[2] * 2 + 31, p[1] * 4 - p[2] * 2 + 12);
      result = Math.min(result, Math.sqrt(dot(d, d)) - .74 - rough * .45);
    }
    return result;
  };
  return { seed, primary, focus, layout, split, fault, voidDistance, handedness,
    detached: chance.int(3, 6), azimuth: range(-.29, .29), elevation: range(-.13, .14) };
}
