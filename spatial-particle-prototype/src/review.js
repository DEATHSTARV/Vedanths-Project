import { png } from "../../pixel-prototype/export.js";
import { pose } from "./camera.js";
import { diagnostic, modes } from "./diagnostics.js";

function surface(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  return canvas;
}

async function save(name, blob) {
  const response = await fetch("/save/" + name, { method: "POST", body: blob });
  if (!response.ok) throw new Error("Start the preview with --proofs to save the review set.");
}

async function hash(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    value => value.toString(16).padStart(2, "0")).join("");
}

function diagnostics(scene) {
  const w = 303, h = 505, gap = 10, title = 56;
  const canvas = surface(3 * (w + gap) + gap, 2 * (h + 30 + gap) + title);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0d1521"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e0ecfb"; ctx.font = "bold 21px system-ui";
  ctx.fillText("Seed " + scene.plan.seed + " · geometry diagnostics", gap, 29);
  const labels = ["Surface normals · XYZ as RGB", "Curvature and fold strength", "Ridge locations",
    "Surface boundaries and openings", "Triangle intersections", "Sampled point density"];
  for (const [i, mode] of modes.entries()) {
    const x = gap + i % 3 * (w + gap), y = title + Math.floor(i / 3) * (h + 30 + gap);
    const panel = diagnostic(scene, pose(scene, "three-quarter"), mode, surface(w, h));
    ctx.font = "14px system-ui"; ctx.fillStyle = "#d0e0f5"; ctx.fillText(labels[i], x, y - 9);
    ctx.drawImage(panel, x, y);
    if (mode === "intersections") {
      ctx.font = "11px system-ui";
      ctx.fillText("Yellow major · coral crossing · blue close pass", x, y + h + 18);
    }
  }
  return canvas;
}

export async function makeReview(seeds, load, capture, progress) {
  const w = 322, h = 537, gap = 12;
  const sheet = surface(3 * (w + gap) + gap, 2 * (h + gap + 28) + 46);
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = "#0d1521"; ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.font = "bold 22px system-ui"; ctx.fillStyle = "#e0ecfb";
  ctx.fillText("Beyond the Pixel · Spatial formations", gap, 29);
  const metrics = [];
  for (const [index, seed] of seeds.entries()) {
    progress("Rendering seed " + seed + "…");
    await new Promise(resolve => requestAnimationFrame(resolve));
    const scene = load(seed);
    const camera = pose(scene, "three-quarter");
    const image = await capture(camera);
    const name = "seed-" + seed;
    const x = gap + index % 3 * (w + gap), y = 46 + Math.floor(index / 3) * (h + gap + 28);
    ctx.drawImage(image.canvas, x, y, w, h);
    ctx.font = "14px system-ui"; ctx.fillStyle = "#d0e0f5";
    ctx.fillText("Seed " + seed + " · " + scene.plan.layout, x, y + h + 19);
    const sha256 = await hash(await image.blob.arrayBuffer());
    await Promise.all([save(name + ".png", image.blob), save(name + "-three-quarter.png", image.blob),
      save(name + "-diagnostics.png", await png(diagnostics(scene)))]);
    for (const view of ["front", "side", "detail", "layers"]) {
      const rendered = await capture(view === "layers" ? camera : pose(scene, view), view === "layers" ? 1 : 0);
      await save(name + "-" + view + ".png", rendered.blob);
    }
    const pointHash = await hash(scene.points);
    const meshHash = await hash(new Float64Array(scene.faces.flatMap(face =>
      [face.patch.id, ...face.vertices.flatMap(vertex => vertex.p)])));
    const orbitRepeat = await hash(await (await capture(camera)).blob.arrayBuffer()) === sha256;
    const repeat = load(seed);
    const exactRepeat = await hash(await (await capture(pose(repeat, "three-quarter"))).blob.arrayBuffer()) === sha256;
    const exactPoints = await hash(repeat.points) === pointHash;
    const exactMesh = await hash(new Float64Array(repeat.faces.flatMap(face =>
      [face.patch.id, ...face.vertices.flatMap(vertex => vertex.p)]))) === meshHash;
    metrics.push({ seed, layout: scene.plan.layout, primary: scene.plan.primary.length,
      surfaces: scene.patches.length, triangles: scene.faces.length, points: scene.points.length / 10,
      contacts: scene.contacts.totals, pointsSHA256: pointHash, geometrySHA256: meshHash,
      pngSHA256: sha256, exactRepeat, orbitRepeat, exactPoints, exactMesh });
  }
  if (seeds.length === 6) {
    await save("contact-sheet.png", await png(sheet));
    await save("metrics.json", JSON.stringify({ preview:[720,1200], png:[1440,2400], metrics }, null, 2));
  }
  progress((seeds.length === 1 ? "First proof saved" : "Six-seed review saved") +
    " · " + metrics.filter(row => row.exactRepeat && row.exactPoints && row.exactMesh && row.orbitRepeat).length + " exact repeat renders");
}
