import { rng } from "../../../press/pen.js";
import { add, mul, clamp, smooth } from "./math.js";

const populations = [
  ["surface", .43, (face, band) => .23 + band * .77],
  ["ridge", .34, (face, band, refined) => {
    const curvature = smooth(.075, .93, face.curvature);
    const strength = refined ? curvature * (.81 + .19 * face.ridge) :
      Math.max(face.ridge, smooth(.17, 1.21, face.curvature));
    return strength ** 2.3 * (.20 + band);
  }],
  ["crossing", .10, face => face.contacts.major ? 1 : face.contacts.crossing ? .045 : 0],
  ["edge", .09, (face, band) => face.edge ? .12 + .55 * band : 0],
  ["fragment", .04, () => 1]
];

function select(table, value) {
  let first = 0, last = table.length - 1;
  while (first < last) {
    const mid = (first + last) >>> 1;
    if (value < table[mid]) last = mid;
    else first = mid + 1;
  }
  return first;
}

export function samplePoints(plan, meshes, count = 62000) {
  const result = new Float32Array(count * 10);
  const faces = meshes.flatMap(mesh => mesh.faces);
  const patches = meshes.map(mesh => mesh.patch);
  const density = new Float32Array(faces.length);
  let written = 0;
  for (const [kind, share, importance] of populations) {
    const chance = rng("spatial:samples:" + plan.seed + ":" + kind);
    let total = 0;
    const distribution = faces.map(face => {
      const fragment = face.patch.kind === "fragment";
      const [x, y, z] = face.center;
      const field = plan.fault(x * 3.6 + 18 + z * 1.7, y * 3.1 + 99 - z * 1.3);
      const band = .55 * face.grain + .45 * field;
      const gaps = band < .39 && !face.contacts.major ? .13 + smooth(.13, .39, band) * .29 : 1;
      const material = (fragment === (kind === "fragment")) ? importance(face, band, plan.version === "after") : 0;
      total += face.area * (.38 + face.patch.light * .72) * material * gaps;
      return total;
    });
    if (total <= 0) continue;
    const portions = Math.round(count * share);
    for (let i = 0; i < portions; i++) {
      const index = select(distribution, chance.random() * total);
      const face = faces[index];
      const [a, b, c] = face.vertices.map(vertex => vertex.p);
      const r = Math.sqrt(chance.random()), s = chance.random();
      const p = add(add(mul(a, 1 - r), mul(b, r * (1 - s))), mul(c, r * s));
      const spark = chance.random();
      const fold = smooth(.17, .89, plan.version === "after" ?
        face.curvature * (.73 + .13 * face.ridge) : Math.max(face.ridge, face.curvature * .73));
      const hot = kind === "crossing" && face.contacts.major;
      const boundary = kind === "edge";
      const fine = kind === "surface";
      const focus = .18 + face.patch.light * .82;
      const band = plan.fault(p[0] * 5.8 + p[2] * 2 + 29, p[1] * 4.3 + 385);
      const selectBright = smooth(.49, .86, band * .58 + spark * .42);
      const intensity = clamp(.11 + focus * .29 + fold * .18 + selectBright * .34 + (hot ? .24 : 0));
      const opacity = clamp((.29 + spark * .30 + focus * .20 + fold * .16 + (hot ? .19 : 0) +
        selectBright * .29) * (boundary ? .61 : fine ? .88 : 1), .12, .99);
      const rawSize = (.68 + spark ** 2.05 * (fine ? 1.45 : 2.05) + (hot ? .58 : 0)) *
        (boundary ? .82 : 1) * (selectBright > .63 && spark > .91 ? 1.42 : 1);
      // A restrained stepped size vocabulary makes the particle field read as
      // a luminous digital mosaic rather than a uniform cloud of round dust.
      const sizeSteps = [0.78, 1.02, 1.34, 1.82, 2.48, 3.24];
      const size = sizeSteps[Math.min(sizeSteps.length - 1,
        Math.floor(clamp((rawSize - .65) / 3.2) * sizeSteps.length))];
      result.set([...p, ...face.normal, size, intensity, opacity, face.patch.id], written * 10);
      density[index]++;
      written++;
    }
  }
  return { points: result.subarray(0, written * 10), density, faces, patches };
}
