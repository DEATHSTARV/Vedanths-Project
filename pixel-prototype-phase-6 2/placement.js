import { noise2D } from "../../press/pen.js";

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function createPlacement(plan, chance) {
  const noise = noise2D("phase6:faces:" + plan.seed);
  return function place(particle, local, front) {
    const { x, y, join, tick } = particle;
    const support = clamp((local.crowd - 1) / 8);
    const fold = noise(x / 48 + 75, y / 58 + 83);
    const grain = noise(x / 12 + 92, y / 15 + 66);
    const area = plan.pressure(x, y);
    const pulse = .5 + .5 * Math.sin(tick * .20 + front.grain * 12);
    const vein = noise(x / 98 + 163, y / 146 + 78);
    const core = clamp((fold - .43) * 1.75 + (vein - .46) * 1.19 + support * .28 + (join ? .28 : 0));
    const silk = clamp(.13 + .48 * front.grain + pulse * .21);
    const accent = chance.random();
    const anchor = support > .60 && grain > .56 && (core > .47 || join) && accent > .84;
    const facet = core > .63 && grain > .55 && accent > .65;
    return {
      x, y, family: particle.family, front: particle.front, role: anchor ? 0 : 1,
      size: anchor ? chance.range(10.2, 19.5) : clamp(4.05 + accent * 3.8 + area * 2.25, 4.05, 9.85),
      energy: clamp(.12 + grain * .27 + silk * .10 + core * .41 + (facet ? .38 : 0)),
      alpha: anchor ? .14 + accent * .15 + fold * .18 :
        clamp(.08 + support * .15 + grain * .11 + core * .40 + pulse * .08 +
          accent * .11 + (facet ? .19 : 0)),
      core: clamp(.10 + support * .26 + core * .56 + (facet ? .23 : 0))
    };
  };
}
