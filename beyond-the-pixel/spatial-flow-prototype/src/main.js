import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { createRenderer } from "../../spatial-particle-prototype/src/renderer.js";
import { cameraFor, pitch } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildTendrils } from "./tendrils.js";
import { buildFlow } from "./trajectories.js";
import { reframe, reviewCamera, stillDistance } from "./review.js";
import { exportProofs } from "./proofs.js";

const $ = id => document.getElementById(id);
const SEEDS = [1, 42, 108, 216, 337, 482, 597, 718, 863, 1024, 2048, 4096];
const hex = value => [0, 2, 4].map(i => parseInt(value.slice(i + 1, i + 3), 16) / 255);

function makeModel(seed) {
  const scene = generateScene(seed, "interwoven");
  let flow = null, agents = [], tendrils = new Float32Array();
  try {
    flow = buildFlow(scene);
    agents = schedule(flow.paths, seed);
    tendrils = buildTendrils(scene, seed);
  } catch (error) {
    console.warn("Trajectory layer unavailable for seed " + seed + "; retaining the generated spatial form.", error);
  }
  return { seed, scene, flow, agents, tendrils };
}

function join(...arrays) {
  const output = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
  let offset = 0;
  for (const array of arrays) { output.set(array, offset); offset += array.length; }
  return output;
}

async function start() {
  const canvas = $("artwork"), gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 is required for the Unbound Press.");
  const renderer = createRenderer(gl);
  const seedInput = $("seed"), layer = $("layer"), view = $("view"), status = $("status");
  let model = makeModel(863), camera = reviewCamera(model.scene, view.value), drag = null;
  let exporting = false, sheetBuilt = false;

  function currentPopulation(mode = layer.value, time = 0, source = model) {
    const { scene, agents, tendrils } = source;
    if (mode === "stage-2" || !agents.length) return scene.points;
    if (mode === "trajectories") return pointBuffer(agents, time);
    if (mode === "hero") return pointBuffer(agents, time, { hero: true });
    if (mode === "families") return pointBuffer(agents, time);
    const dots = pointBuffer(agents, time);
    return join(scene.points, dots, tendrils);
  }

  function applyPalette() {
    renderer.setPalette(hex($("colour-a").value), hex($("colour-b").value));
    $("gradient-swatch").style.background = `linear-gradient(90deg,${$("colour-a").value},${$("colour-b").value})`;
  }

  function draw() {
    renderer.upload(currentPopulation());
    renderer.setCamera(camera, layer.value === "families" ? 1 : 0);
    renderer.draw(canvas.width, canvas.height);
  }

  function pause() {
    if (model.animation) cancelAnimationFrame(model.animation);
    model.animation = null;
  }

  function setSeed(value) {
    const seed = Math.max(1, Math.min(99999999, Math.floor(Number(value) || 1)));
    pause();
    status.textContent = "Generating seed " + seed + "…";
    seedInput.value = String(seed);
    $("title").textContent = "Seed " + seed + " · Spatial flow";
    $("artwork-label").textContent = "UNBOUND · SEED " + seed;
    model = makeModel(seed);
    camera = reviewCamera(model.scene, view.value);
    draw();
    status.textContent = "Seed " + seed + (model.flow ? " · Spatial flow ready" : " · spatial form ready");
  }

  $("seed-prev").onclick = () => setSeed(Number(seedInput.value) - 1);
  $("seed-next").onclick = () => setSeed(Number(seedInput.value) + 1);
  $("seed-random").onclick = () => setSeed(Math.floor(Math.random() * 999999) + 1);
  seedInput.onchange = () => setSeed(seedInput.value);
  layer.onchange = draw;
  view.onchange = () => { camera = reviewCamera(model.scene, view.value); draw(); };
  $("colour-a").oninput = () => { applyPalette(); draw(); };
  $("colour-b").oninput = () => { applyPalette(); draw(); };
  $("reset").onclick = () => {
    $("colour-a").value = "#294a7d";
    $("colour-b").value = "#eaf2ff";
    layer.value = "combined";
    view.value = "three-quarter";
    applyPalette();
    setSeed(863);
  };

  canvas.addEventListener("pointerdown", event => {
    canvas.setPointerCapture(event.pointerId);
    const [x, y, z] = camera.direction;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
      yaw: Math.atan2(x, z), rise: Math.asin(y) };
  });
  canvas.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId || exporting) return;
    const azimuth = drag.yaw - (event.clientX - drag.x) * .009;
    const elevation = pitch(drag.rise + (event.clientY - drag.y) * .009);
    camera = reframe(cameraFor(model.scene, azimuth, elevation), model.scene.target, stillDistance);
    draw();
  });
  canvas.addEventListener("lostpointercapture", () => { drag = null; });

  $("download-jpg").onclick = () => {
    const oldWidth = canvas.width, oldHeight = canvas.height;
    try {
      canvas.width = 2700; canvas.height = 4800;
      draw();
      canvas.toBlob(async blob => {
        try {
          if (!blob) throw new Error("The browser could not encode the JPEG.");
          const bytes = new Uint8Array(await blob.arrayBuffer());
          // Set JFIF density to 300 pixels per inch (APP0 density fields).
          if (bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a &&
              bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46) {
            bytes[13] = 1;
            bytes[14] = 1; bytes[15] = 44;
            bytes[16] = 1; bytes[17] = 44;
          }
          const printJpeg = new Blob([bytes], { type: "image/jpeg" });
          const url = URL.createObjectURL(printJpeg), link = document.createElement("a");
          link.href = url; link.download = `unbound-seed-${model.seed}-300dpi.jpg`;
          link.click(); URL.revokeObjectURL(url);
          status.textContent = "Exported 2700 × 4800 px JPEG · 300 DPI metadata";
        } catch (error) {
          status.textContent = "JPG export failed: " + error.message;
        } finally {
          canvas.width = oldWidth; canvas.height = oldHeight; draw();
        }
      }, "image/jpeg", .98);
    } catch (error) {
      canvas.width = oldWidth; canvas.height = oldHeight; draw();
      status.textContent = "Export failed: " + error.message;
    }
  };

  const tabs = [...document.querySelectorAll("[data-tab]")];
  function showTab(name) {
    $("press").hidden = name !== "press";
    $("sheet").hidden = name !== "sheet";
    $("about").hidden = name !== "about";
    tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.tab === name));
    if (name === "sheet" && !sheetBuilt) buildSheet();
  }
  tabs.forEach(tab => tab.onclick = () => showTab(tab.dataset.tab));

  async function buildSheet() {
    sheetBuilt = true;
    const grid = $("sheet-grid");
    grid.replaceChildren();
    const preview = document.createElement("canvas");
    preview.width = 225; preview.height = 400;
    const previewSurface = document.createElement("canvas");
    previewSurface.width = 225; previewSurface.height = 400;
    const previewGL = previewSurface.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true });
    if (!previewGL) { status.textContent = "WebGL2 is required to render the seed sheet."; return; }
    const previewRenderer = createRenderer(previewGL);
    previewRenderer.setPalette(hex($("colour-a").value), hex($("colour-b").value));
    for (const seed of SEEDS) {
      const card = document.createElement("button");
      card.className = "seedcard";
      card.type = "button";
      const image = document.createElement("canvas");
      image.width = 225; image.height = 400;
      const label = document.createElement("span");
      label.textContent = "SEED " + seed;
      card.append(image, label);
      grid.append(card);
      card.onclick = () => { setSeed(seed); showTab("press"); };
      try {
        const sample = seed === model.seed ? model : makeModel(seed);
        previewRenderer.upload(currentPopulation("combined", 0, sample));
        previewRenderer.setCamera(reviewCamera(sample.scene, "three-quarter"));
        previewRenderer.draw(preview.width, preview.height);
        image.getContext("2d").drawImage(previewSurface, 0, 0);
      } catch (error) {
        label.textContent += " · preview unavailable";
        console.warn("Could not preview seed", seed, error);
      }
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    status.textContent = "Seed sheet ready · " + SEEDS.length + " generated studies";
  }

  const review = $("proofs");
  review.hidden = !new URLSearchParams(location.search).has("review");
  review.onclick = async () => {
    exporting = true; pause();
    try {
      await exportProofs({ gl, renderer, scene: model.scene, flow: model.flow,
        agents: model.agents, population: currentPopulation, status: text => status.textContent = text,
        quick: new URLSearchParams(location.search).has("quick") });
    } catch (error) { status.textContent = error.message; }
    finally { exporting = false; draw(); }
  };

  applyPalette();
  draw();
  status.textContent = "Seed 863 · drag artwork to orbit · select a camera preset";
  document.documentElement.dataset.result = "ready";
}

try { await start(); }
catch (error) {
  const status = $("status");
  if (status) status.textContent = error.message;
  document.documentElement.dataset.result = "error";
  console.error(error);
}
