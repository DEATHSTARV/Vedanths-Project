import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { cameraFor,pitch } from "../../spatial-particle-prototype/src/camera.js";
import { buildFlow } from "./trajectories.js";
import { integrateFlow } from "./spatial-integration.js";
import { makeSampler,streamPoints } from "./flow-density.js";
import { createMeshDepthRenderer } from "./mesh-depth-renderer.js";
import { exportIntegration,join } from "./integration-proofs.js";
import { reframe,reviewCamera,stillDistance } from "./review.js";

const byId=id=>document.getElementById(id);
const canvas=byId("artwork"), layer=byId("layer"), view=byId("view"), proof=byId("proofs"), play=byId("play");
const status=text=>{byId("status").textContent=text;};
const query=new URLSearchParams(location.search);

async function start(){
  const gl=canvas.getContext("webgl2",{antialias:true});
  if(!gl)throw new Error("WebGL2 is required.");
  // Let the page paint before the deterministic CPU path and clearance pass.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  const scene=generateScene(863,"interwoven"),baseline=buildFlow(scene);
  const flow=integrateFlow(scene,baseline),agents=makeSampler(flow)(6000,863);
  const families=[0,1].map(i=>agents.filter(agent=>agent.path.stream===i));
  const renderer=createMeshDepthRenderer(gl,scene);
  let camera=reviewCamera(scene,view.value),drag,seconds=0,last=0,raf=0,playing=false,exporting=false;
  function draw(upload=true){
    const mode=layer.value,combined=mode==="mesh"||mode==="ordinary";
    if(upload){
      const dots=streamPoints(combined?agents:families[Number(mode==="shoulder")],seconds);
      renderer.upload(combined?join(scene.points,dots):dots);
    }
    renderer.setCamera(camera,mode==="mesh");
    renderer.draw(canvas.width,canvas.height);
  }
  function tick(now){
    seconds+=last?Math.min(.05,(now-last)/1000):0;
    last=now;draw();
    if(playing)raf=requestAnimationFrame(tick);
  }
  function pause(){
    playing=false;cancelAnimationFrame(raf);last=0;
    play.textContent="Play";play.setAttribute("aria-pressed","false");
  }
  play.disabled=false;
  play.onclick=()=>{
    if(playing)return pause();
    playing=true;play.textContent="Pause";play.setAttribute("aria-pressed","true");
    raf=requestAnimationFrame(tick);
  };
  view.onchange=()=>{camera=reviewCamera(scene,view.value);draw(false);};
  layer.onchange=()=>draw();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    const [x,y,z]=camera.direction;
    drag={x:e.clientX,y:e.clientY,yaw:Math.atan2(x,z),rise:Math.asin(y)};
  };
  canvas.onpointermove=e=>{
    if(!drag||exporting)return;
    camera=reframe(cameraFor(scene,drag.yaw+(drag.x-e.clientX)*.009,
      pitch(drag.rise+(e.clientY-drag.y)*.009)),scene.target,stillDistance);
    draw(false);
  };
  canvas.onlostpointercapture=()=>{drag=undefined;};
  proof.hidden=!query.has("review")&&!query.has("export");
  proof.onclick=async()=>{
    pause();exporting=true;
    const controls=[view,layer,play,proof];
    for(const c of controls)c.disabled=true;
    try{
      await exportIntegration({gl,renderer,scene,baseline,flow,agents,status,quick:query.has("quick")});
      status("Stage 3.2 proofs saved");
      document.documentElement.dataset.result="saved";
    }catch(error){
      status(error.message);
      document.documentElement.dataset.result="error";
      console.error(error);
    }finally{
      for(const c of controls)c.disabled=false;
      exporting=false;draw();
    }
  };
  draw();status("Drag to orbit · Play to follow the fixed paths");
  if(query.has("export"))proof.click();
}
try{await start();}catch(error){status(error.message);console.error(error);}
