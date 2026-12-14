import { project } from "./camera.js";
import { add, mul, clamp, smooth } from "./math.js";

export const modes = ["normals", "curvature", "ridges", "boundaries", "intersections", "density"];

export function diagnostic(scene, camera, mode, canvas, isolation = -1) {
  const { width, height } = canvas;
  const context = canvas.getContext("2d");
  const point = p => project(p, camera, width, height);
  context.fillStyle = "#080d17";
  context.fillRect(0, 0, width, height);
  const faces = scene.faces.map((face, i) => ({ face, i, p: point(face.center) }))
    .filter(({p, face}) => p && (isolation < 0 || face.patch.id === isolation)).sort((a, b) => b.p[2] - a.p[2]);
  const line = (a, b, color, size) => {
    const p = point(a), q = point(b);
    if (!p || !q) return;
    context.strokeStyle = color;
    context.lineWidth = size;
    context.beginPath();
    context.moveTo(p[0], p[1]); context.lineTo(q[0], q[1]); context.stroke();
  };
  for (const { face, i, p } of faces) {
    const n = face.normal;
    const curvature = smooth(.045, 1.10, face.curvature);
    const ridge = clamp(face.ridge);
    const sampleDensity = smooth(0, 23, scene.density[i] * Math.min(1, .006 / face.area));
    let color;
    if (mode === "normals") color = n.map(s => Math.round(128 + 112 * s));
    if (mode === "curvature") color = [27 + 228 * curvature, 44 + 111 * curvature, 78 - 53 * curvature];
    if (mode === "ridges") color = [28 + 214 * ridge, 47 + 173 * ridge, 72 + 46 * ridge];
    if (mode === "density") color = [23 + 231 * sampleDensity, 41 + 162 * sampleDensity, 82 + 34 * sampleDensity];
    if (color) {
      const vertices = face.vertices.map(vertex => point(vertex.p));
      if (vertices.some(v => !v)) continue;
      context.fillStyle = "rgb(" + color.map(Math.round).join(",") + ")";
      context.beginPath();
      context.moveTo(vertices[0][0], vertices[0][1]);
      context.lineTo(vertices[1][0], vertices[1][1]);
      context.lineTo(vertices[2][0], vertices[2][1]);
      context.closePath();
      context.fill();
      if (mode === "normals" && i % 67 === 0) line(face.center, add(face.center, mul(n, .061)), "#e2eeff88", .9);
    } else {
      context.fillStyle = "#819bc34b";
      context.fillRect(p[0], p[1], 1.2, 1.2);
    }
  }
  if (mode === "boundaries") {
    for (const mesh of scene.meshes) {
      if (isolation < 0 || mesh.patch.id === isolation) for (const pair of mesh.boundaries) {
        line(...pair, mesh.patch.kind === "primary" ? "#67dcff" : "#ccb0f3b6", 1.02);
      }
    }
  }
  if (mode === "intersections") {
    for (const { p, type } of scene.contacts.nearby) {
      const coord = point(p);
      context.fillStyle = { tangent: "#d98ef5b5", close: "#74b0d222", overlap: "#8beb9d91" }[type];
      if (coord) context.fillRect(coord[0], coord[1], 2.0, 2.0);
    }
    for (const { segment, major } of scene.contacts.segments) {
      line(...segment, major ? "#fff3a8" : "#fd887bb6", major ? 1.5 : .85);
    }
  }
  return canvas;
}
