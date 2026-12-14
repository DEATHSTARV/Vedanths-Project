import { png } from "../../pixel-prototype/export.js";
import { pose, cameraFor } from "./camera.js";
import { diagnostic } from "./diagnostics.js";
import { add, mul, length, sub } from "./math.js";

const views = ["front", "side", "three-quarter", "rear", "detail", "isolation"];
const labels = ["Front", "Side", "Three-quarter", "Rear", "Matched fold close-up", "Primary surface isolated"];

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function save(name, blob) {
  const response = await fetch("/save-refinement/" + name, { method: "POST", body: blob });
  if (!response.ok) throw new Error("Start the prototype server with --proofs to save the comparisons.");
}

async function sha(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    value => value.toString(16).padStart(2, "0")).join("");
}

function sharedFraming(before, after) {
  const low = before.low.map((n, i) => Math.min(n, after.low[i]));
  const high = before.high.map((n, i) => Math.max(n, after.high[i]));
  return { plan: before.plan, low, high, target: mul(add(low, high), .5),
    framing: [...before.framing, ...after.framing] };
}

function foldSite(before, after) {
  // Match the material coordinates of one major fold, even if it moves in XYZ.
  let best, weight = 0;
  for (const face of after.faces) {
    if (face.patch.kind !== "primary" || face.edge) continue;
    const [u,v] = [0,1].map(i => face.vertices.reduce((sum, vertex) => sum + vertex.uv[i], 0) / 3);
    const reference = before.patches[face.patch.id];
    const old = reference.point(u,v).p;
    if (reference.domain(u, v, old) < .035) continue;
    const focal = Math.max(.32, 1 - length(sub(face.center, after.plan.focus)) / 2.2);
    const retained = face.patch.domain(u, v, face.center);
    if (retained < .026) continue;
    const middle = 1 - Math.min(.75, Math.hypot(u,v) * .58);
    const score = Math.min(face.curvature, .92) * face.patch.light * focal *
      (.62 + middle * .38) * (1 + face.ridge * .37);
    if (score > weight) { weight = score; best = { id: face.patch.id, u, v }; }
  }
  return best ?? { id: 0, u: 0, v: 0 };
}

function closeCamera(scene, common, site) {
  const target = scene.patches[site.id].point(site.u, site.v).p;
  const plan = { ...common.plan, focus: target };
  return cameraFor({ ...common, plan }, common.plan.azimuth + .56, common.plan.elevation + .11, "detail");
}

function sheet(seed) {
  const w = 226, h = 377, gap = 10, top = 73, row = h + 40;
  const canvas = makeCanvas(6 * (w + gap) + gap, top + row * 2);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0d1521"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 22px system-ui"; ctx.fillStyle = "#e0ecfb";
  ctx.fillText("Seed " + seed + " · Stage 2 structural refinement", gap, 30);
  return { canvas, draw(image, version, view) {
    const x = gap + view * (w + gap), y = top + version * row;
    ctx.drawImage(image, x, y, w, h);
    ctx.font = "13px system-ui"; ctx.fillStyle = "#d0e0f5";
    ctx.fillText((version ? "After" : "Before") + " · " + labels[view], x, y - 12);
  }};
}

function snapshot(scene) {
  return new Float64Array(scene.faces.flatMap(face =>
    [face.patch.id, ...face.vertices.flatMap(vertex => vertex.p)]));
}

export async function makeComparison(seeds, load, capture, progress) {
  const metrics = [];
  const overview = makeCanvas(1208, 716);
  const overviewContext = overview.getContext("2d");
  overviewContext.fillStyle = "#0d1521"; overviewContext.fillRect(0, 0, 1208, 716);
  overviewContext.font = "bold 23px system-ui"; overviewContext.fillStyle = "#e0ecfb";
  overviewContext.fillText("Beyond the Pixel · Matched three-quarter views", 12, 30);
  for (const [slot, seed] of seeds.entries()) {
    progress("Comparing seed " + seed + "…");
    await new Promise(resolve => requestAnimationFrame(resolve));
    const before = load(seed, "before"), after = load(seed, "after");
    const common = sharedFraming(before, after), site = foldSite(before, after);
    const comparison = sheet(seed);
    const cameras = Object.fromEntries(views.slice(0,4).map(view => [view, pose(common, view)]));
    const report = { seed, fold: site, versions: [] };
    for (const [order, version] of ["before","after"].entries()) {
      const scene = load(seed, version);
      const bufferHash = await sha(scene.points), geometryHash = await sha(snapshot(scene));
      const original = version === "before" ? before : after;
      const pointsRepeat = bufferHash === await sha(original.points);
      const geometryRepeat = geometryHash === await sha(snapshot(original));
      let artHash;
      const beforeCamera = cameras["three-quarter"];
      for (const [index, view] of views.entries()) {
        const camera = view === "detail" ? closeCamera(scene, common, site) :
          view === "isolation" ? beforeCamera : cameras[view];
        const image = await capture(camera, 0, view === "isolation" ? site.id : -1);
        comparison.draw(image.canvas, order, index);
        if (view === "three-quarter") {
          artHash = await sha(await image.blob.arrayBuffer());
          const x = 12 + (slot % 3) * 400 + order * 194;
          const y = 65 + Math.floor(slot / 3) * 328;
          overviewContext.drawImage(image.canvas, x, y, 184, 306);
          overviewContext.font = "13px system-ui"; overviewContext.fillStyle = "#d0e0f5";
          overviewContext.fillText("Seed " + seed + (order ? " · After" : " · Before"), x, y - 9);
        }
        await save(version + "/seed-" + seed + "-" + view + ".png", image.blob);
      }
      const panels = makeCanvas(810, 450), ctx = panels.getContext("2d");
      ctx.fillStyle = "#0d1521"; ctx.fillRect(0,0,810,450);
      for (const [index, mode] of ["normals","curvature","boundaries"].entries()) {
        const canvas = diagnostic(scene, beforeCamera, mode, makeCanvas(255,425), site.id);
        ctx.font = "14px system-ui"; ctx.fillStyle = "#d0e0f5";
        ctx.fillText(mode, 5 + index * 269, 17);
        ctx.drawImage(canvas, 5 + index * 269, 22);
      }
      await save(version + "/seed-" + seed + "-diagnostics.png", await png(panels));
      const sameCamera = await capture(beforeCamera);
      const cameraRepeat = artHash === await sha(await sameCamera.blob.arrayBuffer());
      report.versions.push({ version, points: scene.points.length / 10, pointsRepeat, geometryRepeat, cameraRepeat,
        pointsSHA256: bufferHash, geometrySHA256: geometryHash, pngSHA256: artHash, triangles: scene.faces.length });
    }
    metrics.push(report);
    await save("seed-" + seed + "-comparison.png", await png(comparison.canvas));
    progress("Saved comparison for " + seed);
  }
  if (seeds.length === 6) {
    await save("metrics.json", JSON.stringify({ metrics }, null, 2));
    await save("contact-sheet.png", await png(overview));
  }
  progress(seeds.length === 1 ? "Seed " + seeds[0] + " comparison saved" : "Six refinement comparisons saved");
}
