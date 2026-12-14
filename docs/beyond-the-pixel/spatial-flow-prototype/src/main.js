import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { createRenderer } from "../../spatial-particle-prototype/src/renderer.js";
import { cameraFor, pitch } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildFlow } from "./trajectories.js";
import { reframe, reviewCamera, stillDistance } from "./review.js";
import { exportProofs } from "./proofs.js";
import { buildTendrils } from "./tendrils.js";

const element = id => document.getElementById(id);
const COLLECTION_KEY = "beyond-the-pixel.collection.v1";
const HISTORY_KEY = "beyond-the-pixel.seed-history.v1";
const MAX_SEED = 999999999;
const readJSON = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const validSeed = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 && Number(value) <= MAX_SEED;

async function start() {
  const query = new URLSearchParams(location.search);
  const canvas = element("artwork"), layer = element("layer"), view = element("view");
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) throw new Error("WebGL2 is required for this preview.");

  const renderer = createRenderer(gl);
  const status = element("status"), title = element("title");
  const seedInput = element("seedInput");
  let seed = validSeed(query.get("seed")) ? Number(query.get("seed")) : 863;
  let scene, flow, agents, stage, camera, tendrils;
  let seconds = 0, last = 0, request = 0, playing = false, exporting = false;
  let history = readJSON(HISTORY_KEY, [863]);
  if (!Array.isArray(history) || !history.every(validSeed)) history = [863];
  let historyIndex = Math.max(0, history.lastIndexOf(seed));
  if (historyIndex === -1) { history = [seed]; historyIndex = 0; }
  let collection = readJSON(COLLECTION_KEY, []);
  if (!Array.isArray(collection)) collection = [];

  const review = element("proofs"), play = element("play");
  const controls = [review, layer, view, play, element("prevSeed"), element("nextSeed"),
    element("randomSeed"), element("goSeed"), element("saveSeed")];

  function updateCollection() {
    collection = collection.filter(validSeed).slice(0, 10);
    writeJSON(COLLECTION_KEY, collection);
    const list = element("collectionList");
    list.replaceChildren();
    element("collectionCount").textContent = collection.length + " / 10 saved";
    if (!collection.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "Your saved artworks will appear here.";
      list.append(empty);
      return;
    }
    collection.forEach((saved, index) => {
      const row = document.createElement("div");
      row.className = "saved-row";
      const open = document.createElement("button");
      open.type = "button";
      open.className = "text-button";
      open.textContent = String(index + 1).padStart(2, "0") + "  Seed " + saved;
      open.onclick = () => loadSeed(saved, true);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove seed " + saved);
      remove.onclick = () => { collection = collection.filter(value => value !== saved); updateCollection(); };
      row.append(open, remove);
      list.append(row);
    });
  }

  function updateHistory() {
    writeJSON(HISTORY_KEY, history.slice(-100));
    element("prevSeed").disabled = historyIndex <= 0;
    element("nextSeed").disabled = historyIndex >= history.length - 1;
  }

  function updateSeedControls() {
    title.textContent = "Seed " + seed + " · Pixel organism";
    seedInput.value = String(seed);
    element("saveSeed").disabled = collection.includes(seed) || collection.length >= 10;
    element("saveSeed").textContent = collection.includes(seed) ? "Saved" :
      collection.length >= 10 ? "Collection full" : "Save artwork";
    updateHistory();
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

  function population(mode, time = 0) {
    let base = scene.points;
    if (flow && agents && mode !== "stage-2") {
      const dots = mode === "hero" || mode === "trajectories" || mode === "families"
        ? pointBuffer(agents, time, { hero: mode === "hero" })
        : pointBuffer(agents, time);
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

  function draw() {
    renderer.upload(population(layer.value, seconds));
    renderer.setCamera(camera, layer.value === "families" ? 1 : 0);
    renderer.draw(canvas.width, canvas.height);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(request);
    last = 0;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }

  function animate(now) {
    seconds += last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    draw();
    if (playing) request = requestAnimationFrame(animate);
  }

  function recordSeed(next) {
    history = history.slice(0, historyIndex + 1);
    if (history.at(-1) !== next) history.push(next);
    if (history.length > 100) history.shift();
    historyIndex = history.length - 1;
    updateHistory();
  }

  function loadSeed(next, addHistory = true) {
    if (!validSeed(next)) {
      status.textContent = "Enter a whole-number seed between 1 and " + MAX_SEED + ".";
      return;
    }
    next = Number(next);
    pause();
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
        flow = seed === 863 ? buildFlow(scene) : null;
        agents = flow ? schedule(flow.paths, seed) : null;
        stage = null;
        seconds = 0;
        camera = reviewCamera(scene, view.value);
        configureLayers(Boolean(flow));
        updateSeedControls();
        if (addHistory) recordSeed(seed);
        draw();
        status.textContent = flow
          ? "Seed 863 · Drag to orbit · Play to move points along the fixed paths"
          : "New spatial composition · Drag to orbit · Save the seeds you want to keep";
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
        updateCollection();
      }
    });
  }

  play.onclick = () => {
    if (playing) return pause();
    playing = true;
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    request = requestAnimationFrame(animate);
  };
  layer.onchange = () => draw();
  view.onchange = () => { camera = reviewCamera(scene, view.value); draw(); };
  element("prevSeed").onclick = () => {
    if (historyIndex > 0) {
      historyIndex--;
      loadSeed(history[historyIndex], false);
    }
  };
  element("nextSeed").onclick = () => {
    if (historyIndex < history.length - 1) {
      historyIndex++;
      loadSeed(history[historyIndex], false);
    }
  };
  element("randomSeed").onclick = () => {
    let next;
    do { next = 1 + Math.floor(Math.random() * MAX_SEED); }
    while (history.includes(next));
    loadSeed(next);
  };
  element("goSeed").onclick = () => loadSeed(seedInput.value);
  seedInput.onkeydown = event => { if (event.key === "Enter") loadSeed(seedInput.value); };
  element("saveSeed").onclick = () => {
    if (collection.includes(seed)) return;
    if (collection.length >= 10) {
      status.textContent = "Your collection is full. Remove a seed before saving another.";
      return;
    }
    collection.push(seed);
    updateCollection();
    updateSeedControls();
    status.textContent = "Seed " + seed + " saved to your collection.";
  };

  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId);
    const [x, y, z] = camera.direction;
    canvas.dataset.drag = JSON.stringify({
      id: event.pointerId, x: event.clientX, y: event.clientY,
      yaw: Math.atan2(x,z), rise: Math.asin(y)
    });
  };
  canvas.onpointermove = event => {
    const drag = canvas.dataset.drag ? JSON.parse(canvas.dataset.drag) : null;
    if (!drag || event.pointerId !== drag.id || exporting) return;
    const a = drag.yaw - (event.clientX - drag.x) * .009;
    const e = pitch(drag.rise + (event.clientY - drag.y) * .009);
    camera = reframe(cameraFor(scene, a, e), scene.target, stillDistance);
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

  updateCollection();
  loadSeed(seed, false);
  if (query.has("export")) review.click();
}
try { await start(); }
catch (error) {
  element("status").textContent = error.message;
  document.documentElement.dataset.result = "error";
  console.error(error);
}
