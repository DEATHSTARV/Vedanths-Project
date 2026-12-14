import { exportPNG, download, png } from "../../../pixel-prototype/export.js";
import { generateScene } from "./scene.js";
import { cameraFor, pose, pitch } from "./camera.js";
import { createRenderer } from "./renderer.js";
import { diagnostic, modes } from "./diagnostics.js";

const $ = id => document.getElementById(id);
const art = $("art"), overlay = $("diagnostics");
const gl = art.getContext("webgl2", { alpha: false, antialias: false, depth: true });
const status = $("status"), buttons = [...document.querySelectorAll("button")];
let renderer, scene, currentCamera, busy = false, drag, azimuth, elevation;
const gpuView = { art: 0, layers: 1, depth: 2 };

function show() {
  if (!scene) return;
  const view = $("view").value, isolation = Number($("surface").value);
  const geometric = modes.includes(view);
  art.hidden = geometric;
  overlay.hidden = !geometric;
  if (geometric) diagnostic(scene, currentCamera, view, overlay, isolation);
  else {
    renderer.setCamera(currentCamera, gpuView[view], isolation);
    renderer.draw(art.width, art.height);
  }
}

function resetCamera() {
  if (!scene) return;
  currentCamera = pose(scene, $("camera").value);
  const direction = currentCamera.direction;
  azimuth = Math.atan2(direction[0], direction[2]);
  elevation = Math.asin(direction[1]);
  show();
}

function orbit(x, y) {
  azimuth += x;
  elevation = pitch(elevation + y);
  currentCamera = cameraFor(scene, azimuth, elevation, $("camera").value);
  show();
}

function load(seed, version = $("version").value) {
  scene = generateScene(seed, version);
  $("version").value = version;
  renderer.upload(scene.points);
  $("seed").value = seed;
  $("surface").replaceChildren(new Option("All surfaces", "-1"));
  for (const patch of scene.patches) $("surface").add(new Option(
    patch.id + 1 + " · " + patch.kind, String(patch.id)));
  resetCamera();
  status.textContent = "Seed " + seed + " · " + scene.plan.layout + " · " + scene.patches.length + " patches";
  return scene;
}

function guarded(action) {
  return async event => {
    event?.preventDefault();
    if (busy) return;
    busy = true;
    buttons.forEach(button => { button.disabled = true; });
    await new Promise(resolve => requestAnimationFrame(resolve));
    try { await action(); }
    catch (error) { status.textContent = error.message; console.error(error); }
    finally { busy = false; buttons.forEach(button => { button.disabled = false; }); }
  };
}

async function capture(camera, view = 0, isolation = -1, width = 1440, height = 2400) {
  renderer.setCamera(camera, view, isolation);
  return exportPNG(gl, renderer, width, height);
}

try {
  if (!gl) throw new Error("This preview requires WebGL2.");
  renderer = createRenderer(gl);
  $("controls").addEventListener("submit", guarded(() => load(Number($("seed").value))));
  $("camera").addEventListener("change", resetCamera);
  $("view").addEventListener("change", show);
  $("surface").addEventListener("change", show);
  for (const canvas of [art, overlay]) {
    canvas.addEventListener("pointerdown", event => {
      if (busy || !scene) return;
      drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      if (!drag || busy) return;
      orbit((drag.x - event.clientX) * .008, (event.clientY - drag.y) * .008);
      drag = { x: event.clientX, y: event.clientY };
    });
    canvas.addEventListener("lostpointercapture", () => { drag = null; });
    canvas.addEventListener("keydown", event => {
      const motion = { ArrowLeft: [.13, 0], ArrowRight: [-.13, 0], ArrowUp: [0, .11], ArrowDown: [0, -.11] };
      if (motion[event.key] && !busy && scene) { event.preventDefault(); orbit(...motion[event.key]); }
    });
  }
  $("export").addEventListener("click", guarded(async () => {
    const view = $("view").value, isolation = Number($("surface").value);
    let blob;
    if (modes.includes(view)) {
      const canvas = document.createElement("canvas");
      canvas.width = 1440; canvas.height = 2400;
      blob = await png(diagnostic(scene, currentCamera, view, canvas, isolation));
    } else ({ blob } = await capture(currentCamera, gpuView[view], isolation));
    download(blob, "spatial-seed-" + scene.plan.seed + "-" + view + ".png");
    show();
  }));
  if (new URLSearchParams(location.search).has("review")) {
    const { makeComparison } = await import("./refinement-review.js");
    const { review863 } = await import("./correction-review.js");
    $("correction").hidden = false;
    $("correction").addEventListener("click", guarded(async () => {
      await review863(load, capture, message => { status.textContent = message; });
      show();
    }));
    $("fold").hidden = false;
    $("fold").addEventListener("click", guarded(async () => {
      await review863(load, capture, message => { status.textContent = message; }, true);
      show();
    }));
    const { reviewInterwoven } = await import("./interwoven-review.js");
    $("interwoven").hidden = false;
    $("interwoven").addEventListener("click", guarded(async () => {
      await reviewInterwoven(load,capture,message => { status.textContent = message; });
      show();
    }));
    for (const [id, seeds] of [["first", [597]], ["second", [863]], ["proofs", [216, 337, 482, 597, 718, 863]]]) {
      $(id).hidden = false;
      $(id).addEventListener("click", guarded(async () => {
        await makeComparison(seeds, load, capture, message => { status.textContent = message; });
        show();
      }));
    }
  }
  const requestedSeed = Number(new URLSearchParams(location.search).get("seed"));
  if (Number.isSafeInteger(requestedSeed) && requestedSeed >= 0) $("seed").value = requestedSeed;
  await guarded(() => load(Number($("seed").value)))();
} catch (error) {
  status.textContent = error.message;
  console.error(error);
}
