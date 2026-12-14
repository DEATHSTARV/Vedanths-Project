import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { createRenderer } from "../../spatial-particle-prototype/src/renderer.js";
import { cameraFor, pitch } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildTendrils } from "./tendrils.js";
import { buildFlow } from "./trajectories.js";
import { reframe, reviewCamera, stillDistance } from "./review.js";
import { exportProofs } from "./proofs.js";

const element = id => document.getElementById(id);

async function start() {
  const query = new URLSearchParams(location.search);
  const canvas = element("artwork"), layer = element("layer"), view = element("view");
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) throw new Error("WebGL2 is required for this preview.");
  const scene = generateScene(863, "interwoven"), flow = buildFlow(scene);
  const agents = schedule(flow.paths, 863), tendrils = buildTendrils(scene, 863), renderer = createRenderer(gl);
  const density = element("density");
  const controls = [element("proofs"),layer,view,element("play"),density];
  let stage;
  if (query.has("development")) {
    const { developFlow } = await import("./flow-development.js");
    const { makeSampler, streamPoints } = await import("./flow-density.js");
    const { densities, exportDevelopment } = await import("./development-proofs.js");
    const developed = developFlow(scene,flow);
    const sampler = makeSampler(developed);
    const samples = new Map(densities.map(n=>[n,sampler(n,863)]));
    stage = { developed,samples,streamPoints,exportDevelopment };
    element("title").textContent = "Seed 863 · Stage 3.1";
    density.parentElement.hidden = false;
    density.value = densities.includes(Number(query.get("density"))) ? query.get("density") : "6000";
    layer.replaceChildren(...[["developed-combined","Stage 2 + Stage 3.1"],["stage-2","Stage 2"],
      ["trajectories","Original Stage 3"],["developed","Stage 3.1"]].map(([value,label])=>new Option(label,value)));
  }
  const combined = new Float32Array(scene.points.length + (stage ? 8000 : agents.length + tendrils.length / 10) * 10);
  combined.set(scene.points);
  const review = element("proofs"), play = element("play"), status = element("status");
  let camera = reviewCamera(scene, view.value), drag;
  let seconds = 0, last = 0, request = 0, playing = false, exporting = false;

  function population(mode, time = 0) {
    if (mode === "stage-2") return scene.points;
    if (mode === "pixel-organism") {
      const dots = pointBuffer(agents, time);
      combined.set(dots, scene.points.length);
      combined.set(tendrils, scene.points.length + dots.length);
      return combined.subarray(0, scene.points.length + dots.length + tendrils.length);
    }
    const dots = mode.startsWith("developed") ? stage.streamPoints(stage.samples.get(Number(density.value)),time) :
      pointBuffer(agents, time, { hero: mode === "hero" });
    if (mode !== "combined" && mode !== "developed-combined") return dots;
    combined.set(dots, scene.points.length);
    if (mode === "combined") combined.set(tendrils, scene.points.length + dots.length);
    return combined.subarray(0,scene.points.length+dots.length+(mode === "combined" ? tendrils.length : 0));
  }
  function draw(upload = true) {
    if (upload) renderer.upload(population(layer.value, seconds));
    renderer.setCamera(camera, layer.value === "families" ? 1 : 0);
    renderer.draw(canvas.width, canvas.height);
  }
  function animate(now) {
    seconds += last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    draw();
    if (playing) request = requestAnimationFrame(animate);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(request);
    last = 0;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }
  play.onclick = () => {
    if (playing) return pause();
    playing = true;
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    request = requestAnimationFrame(animate);
  };
  layer.onchange = density.onchange = () => draw();
  view.onchange = () => { camera = reviewCamera(scene, view.value); draw(false); };
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId);
    const [x, y, z] = camera.direction;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: Math.atan2(x,z), rise: Math.asin(y) };
  };
  canvas.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id || exporting) return;
    const a = drag.yaw - (event.clientX - drag.x) * .009;
    const e = pitch(drag.rise + (event.clientY - drag.y) * .009);
    camera = reframe(cameraFor(scene, a, e), scene.target, stillDistance);
    draw(false);
  };
  canvas.onlostpointercapture = () => { drag = undefined; };
  review.hidden = !query.has("review") && !query.has("export");
  review.onclick = async () => {
    exporting = true;
    pause();
    for (const control of controls) control.disabled = true;
    try {
      const common = {gl,renderer,scene,agents,status:text=>{status.textContent=text;},quick:query.has("quick")};
      if (stage) {
        await stage.exportDevelopment({...common,baseline:flow,developed:stage.developed,
          samples:stage.samples,choice:Number(density.value)});
        status.textContent = "Stage 3.1 proofs saved";
      } else await exportProofs({...common,flow,population});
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
  draw();
  status.textContent = "Drag to orbit · Play to move points along the fixed paths";
  document.documentElement.dataset.result = "ready";
  if (query.has("export")) review.click();
}
try { await start(); }
catch (error) {
  element("status").textContent = error.message;
  document.documentElement.dataset.result = "error";
  console.error(error);
}
