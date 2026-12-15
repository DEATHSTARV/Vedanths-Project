import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { createRenderer } from "../../spatial-particle-prototype/src/renderer.js";
import { cameraFor, pitch } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildFlow, buildGeneratedFlow } from "./trajectories.js";
import { reframe, reviewCamera, stillDistance } from "./review.js";
import { exportProofs } from "./proofs.js";
import { buildTendrils } from "./tendrils.js";

const element = id => document.getElementById(id);
const MAX_SEED = 999999999;
const validSeed = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 && Number(value) <= MAX_SEED;

async function start() {
  const query = new URLSearchParams(location.search);
  const canvas = element("artwork"), layer = element("layer"), view = element("view");
  const gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 is required for this preview.");

  const renderer = createRenderer(gl);
  const status = element("status"), title = element("title");
  const seedInput = element("seedInput");
  let seed = validSeed(query.get("seed")) ? Number(query.get("seed")) : 863;
  let scene, flow, agents, stage, camera, baseCamera, tendrils;
  let cameraDistance = stillDistance, zoomPercent = 0, panX = 0, panY = 0;
  let exporting = false;
  let sheetPage = 0;
  let sheetBusy = false;
  const thumbnailCache = new Map();

  const review = element("proofs");
  const controls = [review, layer, view, element("prevSeed"), element("nextSeed"),
    element("randomSeed"), element("seedInput"), element("downloadJpg"), element("toggleSheet"), element("zoomControl"),
    element("sheetPrev"), element("sheetNext")];

  function updateSeedControls() {
    title.textContent = "Seed " + seed + " · Spatial flow";
    if (seedInput) seedInput.value = String(seed);
    element("prevSeed").disabled = seed <= 1;
    element("nextSeed").disabled = seed >= MAX_SEED;
  }

  function configureLayers(hasFlow) {
    const options = [...layer.options];
    options.forEach(option => {
      if (option.value === "stage-2") {
        option.disabled = false;
        option.textContent = hasFlow ? "Stage 2" : "Structure";
      } else if (option.value !== "structure") option.disabled = !hasFlow;
    });
    if (!hasFlow) layer.value = "stage-2";
    else if (layer.value === "stage-2") layer.value = "combined";
  }

  function population(mode) {
    let base = scene.points;
    if (flow && agents && mode !== "stage-2") {
      const dots = mode === "hero" || mode === "trajectories" || mode === "families"
        ? pointBuffer(agents, 0, { hero: mode === "hero" })
        : pointBuffer(agents, 0);
      if (mode !== "combined") base = dots;
      else {
        base = new Float32Array(scene.points.length + dots.length);
        base.set(scene.points);
        base.set(dots, scene.points.length);
      }
    }
    if (!tendrils || (mode === "stage-2" && flow)) return base;
    const result = new Float32Array(base.length + tendrils.length);
    result.set(base);
    result.set(tendrils, base.length);
    return result;
  }

  function applyCamera() {
    if (!baseCamera || !scene) return;
    const span = Math.hypot(
      scene.high[0] - scene.low[0],
      scene.high[1] - scene.low[1],
      scene.high[2] - scene.low[2]
    );
    const scale = span * .42;
    const target = baseCamera.target.map((value,i) =>
      value + baseCamera.side[i] * panX * scale + baseCamera.up[i] * panY * scale
    );
    const distance = Math.max(0.18, Math.min(24, cameraDistance));
    const eye = target.map((value,i) => value + baseCamera.direction[i] * distance);
    camera = { ...baseCamera, target, eye, distance };
  }

  function updateZoomLabel() {
    const label = element("zoomValue");
    if (label) label.textContent = Math.round(zoomPercent) + "%";
  }

  function draw() {
    applyCamera();
    renderer.upload(population(layer.value));
    renderer.setCamera(camera, layer.value === "families" ? 1 : 0);
    renderer.draw(canvas.width, canvas.height);
  }

  function loadSeed(next) {
    if (!validSeed(next)) {
      status.textContent = "Enter a whole-number seed between 1 and " + MAX_SEED + ".";
      return;
    }
    next = Number(next);
    status.textContent = "Generating seed " + next + "…";
    exporting = true;
    for (const control of controls) control.disabled = true;
    requestAnimationFrame(() => {
      try {
        seed = next;
        scene = generateScene(seed, "interwoven");
        tendrils = buildTendrils(scene, seed);
        for (let i = 0; i < tendrils.length; i += 400) {
          scene.framing.push(Array.from(tendrils.subarray(i, i + 3)));
        }
        flow = seed === 863 ? buildFlow(scene) : buildGeneratedFlow(scene);
        agents = flow ? schedule(flow.paths, seed) : null;
        stage = null;
        baseCamera = reviewCamera(scene, view.value);
        cameraDistance = stillDistance; zoomPercent = 0; panX = 0; panY = 0;
        element("zoomControl").value = "0"; updateZoomLabel();
        configureLayers(Boolean(flow));
        updateSeedControls();
        draw();
        status.textContent = "Seed " + seed + " · Drag to orbit · Shift/right-drag to pan · Scroll or use zoom slider to move through particles · Drag to orbit · Shift/right-drag to pan";
        document.documentElement.dataset.result = "ready";
        const url = new URL(location.href);
        url.searchParams.set("seed", String(seed));
        window.history.replaceState(null, "", url);
      } catch (error) {
        status.textContent = "Seed " + next + " could not be generated: " + error.message;
        document.documentElement.dataset.result = "error";
        console.error(error);
      } finally {
        exporting = false;
        for (const control of controls) control.disabled = false;
        updateSeedControls();
      }
    });
  }

  layer.onchange = () => draw();
  view.onchange = () => { baseCamera = reviewCamera(scene, view.value); panX = 0; panY = 0; draw(); };
  seedInput.value = String(seed);
  seedInput.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); loadSeed(seedInput.value); }
  });
  seedInput.addEventListener("change", () => loadSeed(seedInput.value));
  element("prevSeed").onclick = () => loadSeed(Math.max(1, seed - 1));
  element("nextSeed").onclick = () => loadSeed(Math.min(MAX_SEED, seed + 1));
  element("randomSeed").onclick = () => {
    const next = 1 + Math.floor(Math.random() * MAX_SEED);
    loadSeed(next);
  };
  const colorPicker = element("colorPicker");
  let paletteRotation = 0;
  const applyPalette = hex => {
    const value = hex.replace("#", "");
    const r = parseInt(value.slice(0, 2), 16) / 255;
    const g = parseInt(value.slice(2, 4), 16) / 255;
    const b = parseInt(value.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
    let hue = 215;
    if (delta) {
      if (max === r) hue = 60 * (((g - b) / delta) % 6);
      else if (max === g) hue = 60 * ((b - r) / delta + 2);
      else hue = 60 * ((r - g) / delta + 4);
    }
    if (hue < 0) hue += 360;
    paletteRotation = hue - 215;
    const rotation = paletteRotation + "deg";
    canvas.style.filter = "hue-rotate(" + rotation + ")";
    document.documentElement.style.setProperty("--art-hue", rotation);
  };
  colorPicker.addEventListener("input", () => applyPalette(colorPicker.value));
  applyPalette(colorPicker.value);


  function setJpegDensity(bytes, dpi = 300) {
    // Write standard JFIF density metadata so the JPEG advertises 300 pixels/inch.
    for (let i = 2; i < Math.min(bytes.length - 16, 64);) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1], length = (bytes[i + 2] << 8) | bytes[i + 3];
      if (marker === 0xe0 && length >= 16 &&
          String.fromCharCode(...bytes.subarray(i + 4, i + 9)) === "JFIF\0") {
        bytes[i + 11] = 1;
        bytes[i + 12] = (dpi >> 8) & 255; bytes[i + 13] = dpi & 255;
        bytes[i + 14] = (dpi >> 8) & 255; bytes[i + 15] = dpi & 255;
        return bytes;
      }
      if (length < 2) break;
      i += 2 + length;
    }
    return bytes;
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  element("downloadJpg").onclick = async () => {
    if (exporting) return;
    exporting = true;
    const original = { width: canvas.width, height: canvas.height };
    for (const control of controls) control.disabled = true;
    status.textContent = "Rendering 2700 × 4800 JPEG at 300 DPI…";
    try {
      canvas.width = 2700; canvas.height = 4800;
      renderer.upload(population(layer.value));
      renderer.setCamera(camera, layer.value === "families" ? 1 : 0);
      renderer.draw(canvas.width, canvas.height);
      const raw = await new Promise((resolve, reject) => canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("JPEG export failed.")), "image/jpeg", .96));
      const bitmap = await createImageBitmap(raw);
      const processed = document.createElement("canvas");
      processed.width = bitmap.width; processed.height = bitmap.height;
      const context = processed.getContext("2d");
      context.filter = "hue-rotate(" + paletteRotation + "deg)";
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const colored = await new Promise((resolve, reject) => processed.toBlob(
        blob => blob ? resolve(blob) : reject(new Error("Could not apply the selected colour.")),
        "image/jpeg", .96));
      const bytes = setJpegDensity(new Uint8Array(await colored.arrayBuffer()), 300);
      saveBlob(new Blob([bytes], { type: "image/jpeg" }), "unbound-seed-" + seed + "-300dpi.jpg");
      status.textContent = "Downloaded seed " + seed + " · 2700 × 4800 px · JPEG · 300 DPI";
    } catch (error) {
      status.textContent = error.message; console.error(error);
    } finally {
      canvas.width = original.width; canvas.height = original.height;
      exporting = false;
      for (const control of controls) control.disabled = false;
      draw();
    }
  };

  // Sheet thumbnails use the same structural scene renderer and black canvas background.
  // Avoid building animated trajectories and tendril populations for every thumbnail.

  async function renderSheet() {
    if (sheetBusy || exporting) return;
    sheetBusy = true;
    const panel = element("sheetPanel"), grid = element("sheetGrid");
    const toggle = element("toggleSheet"), mode = element("sheetMode")?.value || "structure";
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.textContent = "Hide sheet";
    const saved = { width: canvas.width, height: canvas.height, camera, seed, scene, flow, agents, tendrils };
    const firstSeed = sheetPage * 20 + 1;
    element("sheetPage").textContent = "Seeds " + firstSeed + "–" + (firstSeed + 19);
    grid.replaceChildren();
    status.textContent = "Preparing " + mode + " thumbnails…";
    try {
      canvas.width = 150; canvas.height = 267;
      for (let i = 0; i < 20; i++) {
        const itemSeed = firstSeed + i;
        const cacheKey = itemSeed + "|" + view.value + "|" + mode;
        let imageUrl = thumbnailCache.get(cacheKey);
        if (!imageUrl) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          const itemScene = itemSeed === saved.seed ? saved.scene : generateScene(itemSeed, "interwoven");
          const itemFlow = itemSeed === 863 ? buildFlow(itemScene) : buildGeneratedFlow(itemScene);
          const itemAgents = schedule(itemFlow.paths, itemSeed);
          const itemTendrils = itemSeed === saved.seed ? saved.tendrils : buildTendrils(itemScene, itemSeed);
          let points;
          if (mode === "trajectories") points = pointBuffer(itemAgents, 0);
          else if (mode === "combined") {
            points = new Float32Array(itemScene.points.length + pointBuffer(itemAgents, 0).length + itemTendrils.length);
            points.set(itemScene.points);
            points.set(pointBuffer(itemAgents, 0), itemScene.points.length);
            points.set(itemTendrils, itemScene.points.length + pointBuffer(itemAgents, 0).length);
          } else {
            points = new Float32Array(itemScene.points.length + itemTendrils.length);
            points.set(itemScene.points);
            points.set(itemTendrils, itemScene.points.length);
          }
          renderer.upload(points);
          renderer.setCamera(reviewCamera(itemScene, view.value), 0);
          renderer.draw(canvas.width, canvas.height);
          imageUrl = canvas.toDataURL("image/jpeg", .80);
          thumbnailCache.set(cacheKey, imageUrl);
          if (thumbnailCache.size > 240) thumbnailCache.delete(thumbnailCache.keys().next().value);
        }
        const image = document.createElement("img");
        image.alt = "Seed " + itemSeed + " " + mode + " preview";
        image.loading = "lazy"; image.src = imageUrl;
        const card = document.createElement("div");
        card.className = "seed-card" + (itemSeed === seed ? " active" : "");
        const choose = document.createElement("button");
        choose.type = "button"; choose.textContent = "Seed " + itemSeed;
        choose.onclick = () => {
          panel.hidden = true; toggle.textContent = "Sheet";
          toggle.setAttribute("aria-expanded", "false");
          document.documentElement.classList.remove("sheet-open");
          loadSeed(itemSeed);
        };
        card.append(image, choose); grid.append(card);
        status.textContent = "Preparing " + mode + " thumbnails · " + (i + 1) + " / 20";
      }
      status.textContent = "Showing " + mode + " · Choose a seed to open its full render.";
    } catch (error) {
      status.textContent = "Sheet preview failed: " + error.message;
      console.error(error);
    } finally {
      canvas.width = saved.width; canvas.height = saved.height;
      camera = saved.camera; scene = saved.scene; flow = saved.flow;
      agents = saved.agents; tendrils = saved.tendrils;
      draw(); sheetBusy = false;
    }
  }

  element("sheetMode")?.addEventListener("change", () => {
    thumbnailCache.clear();
    renderSheet();
  });

  element("toggleSheet").onclick = () => {
    const panel = element("sheetPanel");
    if (!panel.hidden) {
      panel.hidden = true;
      element("toggleSheet").textContent = "Sheet";
      element("toggleSheet").setAttribute("aria-expanded", "false");
      document.documentElement.classList.remove("sheet-open");
    } else {
      document.documentElement.classList.add("sheet-open");
      renderSheet();
    }
  };
  element("sheetPrev").onclick = () => {
    if (sheetPage > 0) { sheetPage--; renderSheet(); }
  };
  element("sheetNext").onclick = () => {
    if (sheetPage < Math.floor((MAX_SEED - 1) / 20)) { sheetPage++; renderSheet(); }
  };

  element("zoomControl").addEventListener("input", event => {
    zoomPercent = Math.max(0, Math.min(100, Number(event.target.value)));
    cameraDistance = stillDistance * Math.pow(0.18 / stillDistance, zoomPercent / 100);
    updateZoomLabel(); draw();
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    if (exporting || sheetBusy) return;
    const sensitivity = 0.0015;
    cameraDistance = Math.max(0.18, Math.min(stillDistance, cameraDistance * Math.exp(event.deltaY * sensitivity)));
    zoomPercent = 100 * Math.log(stillDistance / cameraDistance) / Math.log(stillDistance / 0.18);
    element("zoomControl").value = String(zoomPercent);
    updateZoomLabel();
    draw();
  }, { passive: false });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  canvas.onpointerdown = event => {
    const pan = event.button === 2 || event.shiftKey;
    if (event.button !== 0 && event.button !== 2) return;
    canvas.setPointerCapture(event.pointerId);
    const [x, y, z] = camera.direction;
    canvas.dataset.drag = JSON.stringify({
      id: event.pointerId, x: event.clientX, y: event.clientY,
      yaw: Math.atan2(x,z), rise: Math.asin(y), pan,
      panX, panY
    });
  };
  canvas.onpointermove = event => {
    const drag = canvas.dataset.drag ? JSON.parse(canvas.dataset.drag) : null;
    if (!drag || event.pointerId !== drag.id || exporting) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (drag.pan) {
      panX = drag.panX - dx / Math.max(1, canvas.clientWidth) * 2.2 * (cameraDistance / stillDistance);
      panY = drag.panY + dy / Math.max(1, canvas.clientHeight) * 2.2 * (cameraDistance / stillDistance);
    } else {
      const a = drag.yaw - dx * .009;
      const e = pitch(drag.rise + dy * .009);
      baseCamera = reframe(cameraFor(scene, a, e), scene.target, cameraDistance);
    }
    draw();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => {
    delete canvas.dataset.drag;
  };

  review.hidden = !query.has("review") && !query.has("export");
  review.onclick = async () => {
    if (!flow) {
      status.textContent = "Proof export is currently available for seed 863 only.";
      return;
    }
    exporting = true;
    pause();
    for (const control of controls) control.disabled = true;
    try {
      await exportProofs({ gl, renderer, scene, agents, status: text => { status.textContent = text; },
        quick: query.has("quick"), flow, population });
      status.textContent = "Seed 863 proofs saved";
      document.documentElement.dataset.result = "saved";
    } catch (error) {
      status.textContent = error.message;
      document.documentElement.dataset.result = "error";
      console.error(error);
    } finally {
      exporting = false;
      for (const control of controls) control.disabled = false;
      draw();
    }
  };

  loadSeed(seed);
  if (query.has("export")) review.click();
}
try { await start(); }
catch (error) {
  element("status").textContent = error.message;
  document.documentElement.dataset.result = "error";
  console.error(error);
}
