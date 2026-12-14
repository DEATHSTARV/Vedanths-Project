import { add, cross, dot, length, mix, mul, sub } from "../../spatial-particle-prototype/src/math.js";

const normals = face => face.vertices.map(vertex => vertex.p);
const bounds = points => [0, 1, 2].map(i => [
  Math.min(...points.map(p => p[i])), Math.max(...points.map(p => p[i]))
]);
const overlaps = (a, b) => a.every(([lo, hi], i) => lo <= b[i][1] && hi >= b[i][0]);

export function triangleHit(a, b, triangle) {
  const [p, q, r] = triangle;
  const d = sub(b, a), e = sub(q, p), f = sub(r, p);
  const h = cross(d, f), determinant = dot(e, h);
  if (Math.abs(determinant) < 1e-12) return null;
  const s = sub(a, p), u = dot(s, h) / determinant;
  if (u < -1e-8 || u > 1 + 1e-8) return null;
  const k = cross(s, e), v = dot(d, k) / determinant;
  if (v < -1e-8 || u + v > 1 + 1e-8) return null;
  const t = dot(f, k) / determinant;
  return t >= 0 && t <= 1 ? { t, u, v } : null;
}

function distanceToEdge(p, a, b) {
  const edge = sub(b, a), t = dot(sub(p, a), edge) / (dot(edge, edge) || 1);
  return length(sub(p, mix(a, b, Math.max(0, Math.min(1, t)))));
}

function distanceToTriangle(p, { triangle: [a, b, c], normal }) {
  const signed = dot(sub(p, a), normal);
  const projection = sub(p, mul(normal, signed));
  const side = (x, y) => dot(cross(sub(y, x), sub(projection, x)), normal);
  if (Math.min(side(a, b), side(b, c), side(c, a)) >= 0) return Math.abs(signed);
  return Math.min(distanceToEdge(p, a, b), distanceToEdge(p, b, c), distanceToEdge(p, c, a));
}

export function meshIndex(scene) {
  const triangles = scene.meshes.flatMap(mesh => mesh.faces.map(face => {
    const triangle = normals(face);
    return { triangle, box: bounds(triangle), normal: face.normal, patch: face.patch.id };
  }));
  // A bounding-volume tree serves both clearance and viewing rays.
  function split(entries) {
    const box = [0, 1, 2].map(i => [
      entries.reduce((n, e) => Math.min(n, e.box[i][0]), Infinity),
      entries.reduce((n, e) => Math.max(n, e.box[i][1]), -Infinity)
    ]);
    if (entries.length <= 12) return { box, entries };
    const widths = box.map(([lo, hi]) => hi - lo), axis = widths.indexOf(Math.max(...widths));
    entries.sort((a, b) => a.box[axis][0] + a.box[axis][1] - b.box[axis][0] - b.box[axis][1]);
    const mid = entries.length >> 1;
    return { box, children: [split(entries.slice(0, mid)), split(entries.slice(mid))] };
  }
  const root = split(triangles);
  function visit(node, box, test) {
    if (!overlaps(node.box, box)) return;
    if (node.entries) {
      for (const entry of node.entries) if (overlaps(entry.box, box)) test(entry);
    } else for (const child of node.children) visit(child, box, test);
  }
  return {
    hits(a, b) {
      const hits = [];
      visit(root, bounds([a, b]), entry => {
        const hit = triangleHit(a, b, entry.triangle);
        if (hit) hits.push({ ...hit, patch: entry.patch });
      });
      return hits.sort((x, y) => x.t - y.t);
    },
    clearance(p, radius = .4) {
      let distance = radius;
      visit(root, p.map(n => [n - radius, n + radius]), entry => {
        distance = Math.min(distance, distanceToTriangle(p, entry));
      });
      return distance;
    }
  };
}

export function openingCap(scene) {
  const parent = scene.meshes[scene.joint.parentId].patch;
  const n = 48, samples = [], triangles = [];
  for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
    const uv = [.204 + x * .464 / n, .049 + y * .492 / n];
    const p = parent.point(...uv).p;
    samples.push({ p, uv, inside: parent.domain(...uv, p) < -.009 });
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = y * (n + 1) + x, b = a + 1, c = a + n + 1, d = c + 1;
    for (const ids of [[a, b, c], [b, d, c]]) {
      const vertices = ids.map(id => samples[id]);
      if (vertices.every(vertex => vertex.inside)) triangles.push(vertices);
    }
  }
  const box = bounds(triangles.flatMap(triangle => triangle.map(vertex => vertex.p)));
  return (a, b) => !overlaps(box, bounds([a,b])) ? [] : triangles.flatMap(vertices => {
    const hit = triangleHit(a, b, vertices.map(vertex => vertex.p));
    if (!hit) return [];
    const { t, u, v } = hit;
    return [{ t, p: mix(a, b, t), uv: vertices[0].uv.map((value, i) =>
      value * (1 - u - v) + vertices[1].uv[i] * u + vertices[2].uv[i] * v) }];
  });
}
