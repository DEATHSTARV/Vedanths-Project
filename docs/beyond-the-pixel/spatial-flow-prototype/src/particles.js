import { rng } from "../../../press/pen.js";
import { clamp, smooth } from "../../spatial-particle-prototype/src/math.js";
import { locate } from "./trajectories.js";

export function schedule(paths, seed) {
  const chance = rng("spatial-flow:" + seed);
  return paths.flatMap(path => {
    const phases = [.9, 1.6, 2.3].map(() => chance.range(0, Math.PI * 2));
    const agents = [];
    const population = Math.round(path.count * 3.25);
    for (let i = 0; i < population; i++) {
      const t = (i + chance.range(.06, .94)) / population;
      const envelope = Math.sin(t * 19 + phases[0]) * .32 + Math.sin(t * 43 + phases[1]) * .16;
      const broken = path.family === 2 || path.family === 3;
      if (broken && chance.random() > .83 + envelope && i % 7 !== 0) continue;
      const s = t + .035 * Math.sin(t * 19 + phases[0]) * Math.sin(t * Math.PI);
      const anchor = chance.chance(path.family === 1 ? .11 : .06);
      agents.push({ path, s, size: anchor ? chance.range(2.8, 4.2) : chance.range(.85, 2.15),
        light: anchor ? .96 : chance.range(.55, .96), opacity: chance.range(.61, .97),
        variance: chance.range(.91, 1.09), phase: phases[2] });
    }
    return agents;
  });
}

export function pointBuffer(agents, seconds, options = {}) {
  const selected = options.hero ? agents.filter(a => a.path === agents[0].path) : agents;
  const points = new Float32Array(selected.length * 10);
  const animated = seconds !== 0;
  selected.forEach((agent, i) => {
    const { path, s, variance, light, size, opacity, phase } = agent;
    const progress = s + seconds * path.speed * variance / path.total;
    const t = ((progress % 1) + 1) % 1;
    const p = locate(path, t * path.total);
    const fade = smooth(0, .05, t) * (1 - smooth(path.family === 2 ? .61 : .85, 1, t));
    const pulse = .80 + .20 * Math.cos(t * 21 + phase);
    const chamber = .74 + .26 * Math.cos(t * 12 - path.family);
    const emphasis = options.hero ? 1.44 : 1.18;
    points.set([...p, -.49, .68, .50, size * (animated ? .96 + .04 * pulse : 1),
      light, clamp(opacity * fade * pulse * chamber * path.gain * emphasis),
      20 + path.family], i * 10);
  });
  return points;
}
