import { compose } from "../pixel-prototype/composition.js";
import { createFields } from "./fields.js";
import { createPopulation } from "./population.js";
import { createRenderer } from "../pixel-prototype/renderer.js";
import { download, exportPNG } from "../pixel-prototype/export.js";
import { diagnostic } from "../pixel-prototype/diagnostics.js";
import { createFields as createBaselineFields } from "../pixel-prototype/fields.js";
import { createPopulation as createBaselinePopulation } from "../pixel-prototype/population.js";

const $=id=>document.getElementById(id);
const canvas=$("art"), gl=canvas.getContext("webgl2",{antialias:false,alpha:false,depth:false});
const aspect=3/5;
const controls=$("controls"), status=$("status");
let renderer, bake, bakeBaseline, current, playing=false, busy=false, playGeneration=0;
const buttons=[controls.querySelector("button"),$("play"),$("export"),$("proofs"),$("verify")];

function formValues() {
  return Object.fromEntries(["seed","particles","resolution","ticks"].map(key=>[key,Number($(key).value)]));
}

function guarded(action) {
  return async event=>{
    event?.preventDefault();
    if(busy) return;
    playing=false;
    playGeneration++;
    $("play").textContent="Play";
    busy=true;
    buttons.forEach(b=>b.disabled=true);
    try { await action(); }
    catch(error){status.textContent=error.message;console.error(error);}
    finally{busy=false;buttons.forEach(b=>b.disabled=false);}
  };
}

const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

async function generate(settings, phase=2) {
  for(const [key,value] of Object.entries(settings)) $(key).value=value;
  status.textContent="Growing seed "+settings.seed+"…";
  await frame();
  const plan=compose(settings.seed,aspect);
  let start=performance.now();
  const field=(phase===2?bake:bakeBaseline)(plan,settings.resolution);
  const fieldMs=performance.now()-start;
  start=performance.now();
  const population=(phase===2?createPopulation:createBaselinePopulation)(settings.seed,field,settings.particles,aspect);
  const birthMs=performance.now()-start;
  start=performance.now();
  let updateMs=0;
  for(let i=0;i<settings.ticks;i++){
    population.tick();
    if(i%24===23){
      updateMs+=performance.now()-start;
      await frame();
      start=performance.now();
    }
  }
  updateMs+=performance.now()-start;
  start=performance.now();
  const instances=population.marks();
  renderer.upload(instances);
  renderer.draw(canvas.width,canvas.height);
  gl.finish();
  const renderMs=performance.now()-start;
  const hierarchy=[0,0,0];
  const coverage=[0,0,0];
  for(let i=2;i<instances.length;i+=6){
    const side=instances[i], bin=side<3.7?0:side<7.1?1:2;
    hierarchy[bin]++;
    coverage[bin]+=side*side*instances[i+2];
  }
  current={settings:{...settings},plan,field,population,metrics:{fieldMs,birthMs,updateMs,renderMs,
    marks:instances.length/6,hierarchy,coverage}};
  updateView();
  status.textContent=plan.name+" · "+instances.length/6+" square marks · tick "+settings.ticks;
  return current;
}

function updateView(){
  const view=$("view").value;
  canvas.hidden=view!=="art";
  $("diagnostic").hidden=view==="art";
  if(view!=="art" && current) diagnostic(current.field,view,$("diagnostic"),canvas.width,canvas.height);
}

async function makePNG(width=1440,height=2400){
  const start=performance.now();
  const result=await exportPNG(gl,renderer,width,height);
  return {...result,exportMs:performance.now()-start};
}

async function play(){
  if(busy||!current) return;
  playing=!playing;
  const generation=++playGeneration;
  $("play").textContent=playing?"Pause":"Play";
  while(playing && generation===playGeneration){
    await frame();
    if(!playing||busy||generation!==playGeneration) break;
    const ticks=Math.min(2,Number($("ticks").max)-current.settings.ticks);
    if(ticks<=0){
      playing=false;
      $("play").textContent="Play";
      break;
    }
    for(let j=0;j<ticks;j++)current.population.tick();
    current.settings.ticks+=ticks;
    $("ticks").value=current.settings.ticks;
    renderer.upload(current.population.marks());
    renderer.draw(canvas.width,canvas.height);
    status.textContent=current.plan.name+" · tick "+current.settings.ticks;
  }
}

try{
  if(!gl) throw new Error("This browser needs WebGL2 to run the prototype.");
  [renderer,bake]=await Promise.all([createRenderer(gl),createFields(gl)]);
  controls.addEventListener("submit",guarded(async()=>generate(formValues())));
  $("view").addEventListener("change",updateView);
  $("play").addEventListener("click",play);
  $("export").addEventListener("click",guarded(async()=>{
    if(!current) return;
    const {blob,exportMs}=await makePNG();
    download(blob,"beyond-pixel_phase-2_seed-"+current.settings.seed+"_tick-"+current.settings.ticks+"_1440x2400.png");
    status.textContent="Exported 1440 × 2400 PNG · "+Math.round(exportMs)+" ms";
  }));
  if(new URLSearchParams(location.search).get("review")==="1"){
    bakeBaseline=await createBaselineFields(gl);
    $("proofs").hidden=false;
    $("verify").hidden=false;
    $("proofs").addEventListener("click",guarded(async()=>{
      const {makeReview}=await import("./review.js");
      await makeReview(generate,makePNG,message=>{status.textContent=message;});
    }));
    $("verify").addEventListener("click",guarded(async()=>{
      const {verifyReview}=await import("./review.js");
      await verifyReview(generate,makePNG,message=>{status.textContent=message;});
    }));
  }
  await guarded(()=>generate(formValues()))();
}catch(error){
  status.textContent=error.message;
  buttons.forEach(b=>b.disabled=true);
  console.error(error);
}
