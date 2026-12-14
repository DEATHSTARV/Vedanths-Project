import { compose } from "./composition.js";
import { formSurfaces } from "./formations.js";
import { triangulate } from "./mesh.js";
import { findContacts } from "./intersections.js";
import { samplePoints } from "./particles.js";
import { add, mul } from "./math.js";
import { correct863 } from "./correction.js";

export function generateScene(seed, version = "before") {
  const interwoven = version === "interwoven";
  const folded = version === "folded" || interwoven;
  const revised = version === "corrected" || folded;
  const corrected = seed === 863 && revised;
  const plan = { ...compose(seed), version: revised ? "after" : version };
  const base = formSurfaces(plan).map(triangulate);
  const { meshes, joint } = corrected ? correct863(base,plan,folded,interwoven) : { meshes: base };
  const contacts = findContacts(meshes, plan);
  const population = samplePoints(plan, meshes);
  const edges = [0, 1, 2].map(axis => Array.from({length: population.points.length / 10},
    (_, i) => population.points[i * 10 + axis]).sort((a, b) => a - b));
  const low = edges.map(axis => axis[Math.floor(axis.length * .009)] ?? 0);
  const high = edges.map(axis => axis[Math.floor(axis.length * .991)] ?? 0);
  const target = mul(add(low, high), .5);
  const framing = [];
  for (let i = 0; i < population.points.length; i += 290) {
    framing.push(Array.from(population.points.subarray(i, i + 3)));
  }
  return { plan, meshes, contacts, ...population, target, low, high, framing, joint };
}
