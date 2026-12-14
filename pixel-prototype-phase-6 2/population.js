import { rng } from "../../press/pen.js";
import { createCoverage } from "../pixel-prototype-phase-5/coverage.js";
import { createGrowth } from "./growth.js";
import { createPlacement } from "./placement.js";
import { populatePeriphery } from "./periphery.js";

export function growPopulation(plan, count, ticks) {
  const growth = createGrowth(plan, Math.round(count * .56));
  for (let i = 0; i < ticks; i++) growth.step();
  const chance = rng("phase6:population:" + plan.seed);
  const place = createPlacement(plan, chance);
  const coverage = createCoverage(plan.aspect);
  const squares = growth.marks.map(mark => place(mark,
    growth.space.inspect(mark.x, mark.y, mark.family), growth.fronts[mark.front]));
  const periphery = populatePeriphery(plan, growth,
    Math.round((count - squares.length) * Math.min(1, ticks / 110)), chance);
  const placed = [];
  const layers = [squares.filter(square => square.role === 0), squares.filter(square => square.role === 1), periphery];
  for (const layer of layers) {
    for (const square of layer) {
      const { size } = square;
      const x = square.x / plan.width, y = square.y / plan.height;
      const alpha = size >= 4 ? coverage.accept(x, y, size, square.alpha) : square.alpha;
      if (alpha >= .018) placed.push({ ...square, x, y, alpha });
    }
  }
  const instances = new Float32Array(placed.length * 6);
  const hierarchy = [0, 0, 0, 0];
  for (const [i, square] of placed.entries()) {
    const { x, y, size, energy, alpha, core } = square;
    instances.set([x, y, size, energy, alpha, core], i * 6);
    hierarchy[size < 1.7 ? 0 : size < 4 ? 1 : size < 10 ? 2 : 3]++;
  }
  return { growth, placed, instances, hierarchy };
}
