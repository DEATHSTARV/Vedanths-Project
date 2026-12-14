import { compose } from "./composition.js";
import { growPopulation } from "./population.js";
import { createRenderer } from "../pixel-prototype/renderer.js";
import { download, exportPNG } from "../pixel-prototype/export.js";
import { renderPanel } from "./diagnostics.js";

const $ = id => document.getElementById(id);
const canvas = $("art");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false });
const status = $("status");
const controls = $("controls");
const buttons = [...document.querySelectorAll("button")];
let renderer, current;
buttons.forEach(button => { button.disabled = true; });

function guarded(action) {
  return async event => {
    event?.preventDefault();
    buttons.forEach(button => { button.disabled = true; });
    try { await action(); }
    catch (error) { status.textContent = error.message; console.error(error); }
    finally { buttons.forEach(button => { button.disabled = false; }); }
  };
}

function show() {
  const mode = $("view").value;
  canvas.hidden = mode !== "art";
  $("diagnostic").hidden = mode === "art";
  if (mode !== "art" && current) {
    const output = $("diagnostic");
    output.getContext("2d").drawImage(renderPanel(current, mode, output.width, output.height), 0, 0);
  }
}

async function generate(settings) {
  for (const [key, value] of Object.entries(settings)) $(key).value = value;
  status.textContent = "Growing seed " + settings.seed + "…";
  await new Promise(resolve => requestAnimationFrame(resolve));
  const start = performance.now();
  const plan = compose(settings.seed, .6);
  const population = growPopulation(plan, settings.particles, settings.ticks);
  const growthMs = performance.now() - start;
  renderer.upload(population.instances);
  renderer.draw(canvas.width, canvas.height);
  gl.finish();
  const metrics = { growthMs, marks: population.placed.length, hierarchy: population.hierarchy,
    settled: population.growth.marks.length, roots: plan.roots.length,
    fronts: population.growth.fronts.length, contacts: population.growth.joins.length };
  current = { settings, plan, population, metrics };
  status.textContent = plan.name + " · " + metrics.marks + " visible squares · tick " + settings.ticks;
  show();
  return current;
}

async function makePNG() {
  const start = performance.now();
  const result = await exportPNG(gl, renderer, 1440, 2400);
  return { ...result, exportMs: performance.now() - start };
}

try {
  if (!gl) throw new Error("This prototype needs WebGL2.");
  renderer = await createRenderer(gl);
  const settings = () => Object.fromEntries(["seed", "particles", "ticks"].map(key => [key, Number($(key).value)]));
  controls.addEventListener("submit", guarded(() => generate(settings())));
  $("view").addEventListener("change", show);
  $("export").addEventListener("click", guarded(async () => {
    const { blob } = await makePNG();
    download(blob, "beyond-pixel_phase-6_seed-" + current.settings.seed + "_1440x2400.png");
  }));
  if (new URLSearchParams(location.search).get("review") === "1") {
    const review = await import("./review.js");
    const progress = message => { status.textContent = message; };
    const actions = { first: review.makeFirst, proofs: review.makeReview, verify: review.verifyReview };
    for (const [id, action] of Object.entries(actions)) {
      $(id).hidden = false;
      $(id).addEventListener("click", guarded(() => action(generate, makePNG, progress)));
    }
  }
  await guarded(() => generate(settings()))();
} catch (error) {
  status.textContent = error.message;
  console.error(error);
}
