import { add, sub, cross, mul, length, dot, unit, mix, clamp } from "./math.js";

export function triangulate(patch) {
  const resolution = { primary: 48, secondary: 32, fragment: 17 }[patch.kind];
  const count = resolution + 1;
  const samples = [];
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    const u = (x / resolution - .5) * 2.64, v = (y / resolution - .5) * 2.64;
    const sample = patch.point(u, v);
    samples.push({ ...sample, uv: [u, v], distance: patch.domain(u, v, sample.p), key: String(samples.length) });
  }
  const faces = [], boundaries = [], edges = new Map();
  const id = (a, b) => a.key < b.key ? a.key + ":" + b.key : b.key + ":" + a.key;
  const cuts = new Map();
  function clip(a, b) {
    const key = id(a, b);
    if (!cuts.has(key)) {
      const t = a.distance / (a.distance - b.distance);
      cuts.set(key, { p: mix(a.p, b.p, t), uv: a.uv.map((value, i) => value + (b.uv[i] - value) * t), key: "clip:" + key,
        ridge: a.ridge + (b.ridge - a.ridge) * t, grain: a.grain + (b.grain - a.grain) * t });
    }
    return cuts.get(key);
  }
  function push(a, b, c) {
    const n = cross(sub(b.p, a.p), sub(c.p, a.p));
    const twice = length(n);
    if (twice < 1e-10) return;
    const vertices = [a, b, c];
    const face = { vertices, patch, area: twice * .5, normal: mul(n, 1 / twice),
      center: mul(add(add(a.p, b.p), c.p), 1 / 3), curvature: 0, edge: false, contacts: {},
      ridge: (a.ridge + b.ridge + c.ridge) / 3, grain: (a.grain + b.grain + c.grain) / 3 };
    faces.push(face);
    for (let i = 0; i < 3; i++) {
      const u = vertices[i], v = vertices[(i + 1) % 3], key = id(u, v);
      if (edges.has(key)) {
        const entry = edges.get(key);
        entry.other = face;
        const bend = Math.acos(clamp(dot(face.normal, entry.face.normal), -1, 1));
        face.curvature = Math.max(face.curvature, bend);
        entry.face.curvature = Math.max(entry.face.curvature, bend);
      } else edges.set(key, { u, v, face });
    }
  }
  function trim(indices) {
    const vertices = indices.map(i => samples[i]);
    const inside = [];
    for (let i = 0; i < 3; i++) {
      const a = vertices[i], b = vertices[(i + 1) % 3];
      if (a.distance >= 0) inside.push(a);
      if ((a.distance >= 0) !== (b.distance >= 0)) inside.push(clip(a, b));
    }
    for (let i = 1; i < inside.length - 1; i++) push(inside[0], inside[i], inside[i + 1]);
  }
  for (let y = 0; y < resolution; y++) for (let x = 0; x < resolution; x++) {
    const a = y * count + x, b = a + 1, c = a + count, d = c + 1;
    if ((x + y) % 2) { trim([a, b, c]); trim([b, d, c]); }
    else { trim([a, b, d]); trim([a, d, c]); }
  }
  for (const { u, v, face, other } of edges.values()) {
    if (other) continue;
    face.edge = true;
    boundaries.push([u.p, v.p]);
  }
  return { patch, faces, boundaries };
}
