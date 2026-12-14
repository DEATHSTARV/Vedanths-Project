import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { createRenderer } from "../../spatial-particle-prototype/src/renderer.js";
import { cameraFor, pitch } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildFlow } from "./trajectories.js";
import { reframe, reviewCamera, stillDistance } from "./review.js";
import { exportProofs } from "./proofs.js";
import { buildTendrils } from "./tendrils.js";

const element = id => {
  let node = document.getElementById(id);
  if (node) return node;
  const tag = ({ artwork: "canvas", layer: "select", view: "select", seedInput: "input",
    scatter: "input", rings: "input", palette: "input", play: "button", proofs: "button" })[id] || "div";
  node = document.createElement(tag);
  node.id = id;
  node.hidden = true;
  document.body.append(node);
  console.warn("UNBOUND created missing interface element:", id);
  return node;
};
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

  const review = element("proofs"), play = element("play");
  const controls = [review, layer, view, play, element("prevSeed"), element("nextSeed"), element("randomSeed"), element("seedInput"), element("scatter"), element("rings"), element("palette"), element("downloadSeed")];

  function updateHistory() {
    writeJSON(HISTORY_KEY, history.slice(-100));
    element("prevSeed").disabled = historyIndex <= 0;
    element("nextSeed").disabled = historyIndex >= history.length - 1;
  }

  function updateSeedControls() {
    title.textContent = "UNBOUND"; seedInput.value = String(seed); element("seedLabel").textContent = "SEED " + seed; updateHistory();
  }

  function configureLayers(hasFlow) {
    layer.value = "combined";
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
  seedInput.onchange = () => loadSeed(seedInput.value);
  seedInput.onkeydown = event => { if(event.key==="Enter") loadSeed(seedInput.value); };
  function applyEffects(){renderer.setEffects(+element("scatter").value/100,+element("rings").value/100,element("palette").value);draw();}
  element("scatter").oninput=e=>{element("scatterValue").textContent=e.target.value+"%";applyEffects();};
  element("rings").oninput=e=>{element("ringsValue").textContent=e.target.value+"%";applyEffects();};
  element("palette").oninput=applyEffects;
  element("downloadSeed").onclick=()=>{draw();canvas.toBlob(async blob=>{if(!blob)return;const bytes=new Uint8Array(await blob.arrayBuffer());for(let i=2;i<bytes.length-14;i++){if(bytes[i]===0x4a&&bytes[i+1]===0x46&&bytes[i+2]===0x49&&bytes[i+3]===0x46&&bytes[i+4]===0){bytes[i+7]=1;bytes[i+8]=1;bytes[i+9]=44;bytes[i+10]=1;bytes[i+11]=44;break;}}const url=URL.createObjectURL(new Blob([bytes],{type:"image/jpeg"}));const a=document.createElement("a");a.href=url;a.download="UNBOUND-seed-"+seed+"-300dpi.jpg";a.click();URL.revokeObjectURL(url);status.textContent="Downloaded seed "+seed+" · JPEG 300 DPI";},"image/jpeg",.98);};
  const artworkView=element("artworkView"),sheetView=element("sheetView");
  function showTab(sheet){artworkView.style.display=sheet?"none":"block";sheetView.classList.toggle("visible",sheet);element("pressTab").classList.toggle("active",!sheet);element("sheetTab").classList.toggle("active",sheet);element("pageLabel").textContent=sheet?"SHEET / SEED INDEX":"PRESS / CURRENT SEED";if(sheet)buildGallery();}
  element("pressTab").onclick=()=>showTab(false);element("sheetTab").onclick=()=>showTab(true);element("aboutTab").onclick=()=>status.textContent="UNBOUND — a generative system of spatial pixel organisms.";
  function buildGallery(){const gallery=element("gallery");gallery.replaceChildren();const seeds=[863,...Array.from({length:23},(_,i)=>137578154+i*7919)];seeds.forEach(value=>{const card=document.createElement("button");card.className="seedcard";const thumb=document.createElement("canvas");thumb.width=240;thumb.height=320;const label=document.createElement("span");label.textContent="SEED "+value;card.append(thumb,label);card.onclick=()=>{showTab(false);loadSeed(value);};gallery.append(card);try{const pts=generateScene(value,"interwoven").points,ctx=thumb.getContext("2d");ctx.fillStyle="#030407";ctx.fillRect(0,0,240,320);const step=Math.max(1,Math.floor(pts.length/10/14000));for(let i=0;i<pts.length;i+=10*step){ctx.fillStyle="rgba(135,177,225,.68)";ctx.fillRect(120+pts[i]*66,160-pts[i+1]*66,2,2);}}catch(err){}});}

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

  renderer.setEffects(.18,.35,"#6fa8df");
  loadSeed(seed, false);
  if (query.has("export")) review.click();
}
try { await start(); }
catch (error) {
  element("status").textContent = error.message;
  document.documentElement.dataset.result = "error";
  console.error(error);
}
