import {exportPNG,png} from "../../pixel-prototype/export.js";
import {generateScene} from "../../spatial-particle-prototype/src/scene.js";
import {project} from "../../spatial-particle-prototype/src/camera.js";
import {add,length,mul,sub} from "../../spatial-particle-prototype/src/math.js";
import {buildFlow,locate} from "./trajectories.js";
import {integrateFlow} from "./spatial-integration.js";
import {makeSampler,streamPoints} from "./flow-density.js";
import {reviewCamera,tightCamera} from "./review.js";
import {createMeshDepthRenderer,depthBias} from "./mesh-depth-renderer.js";
import {join} from "./integration-proofs.js";
import {redistribute,reviewViews,clearRay,region} from "./density-34a.js";
import {geometryTest,relocateDots} from "./geometry-34b.js";
import {makeLegible} from "./legibility-34c.js";

const width=900,height=1500;
const baselineHashes={
  mesh:"953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
  fold:"bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d",
};
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
const byId=id=>document.getElementById(id);
const pathData=paths=>new Float64Array(paths.flatMap(p=>p.points.flat()));
const status=text=>{byId("status").textContent=text;};

function board(cols,rows,w,h,title,subtitle){
  const canvas=Object.assign(document.createElement("canvas"),{width:14+cols*(w+14),height:83+rows*(h+32)});
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0b101a";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#eef5ff";ctx.font="600 23px system-ui";ctx.fillText(title,14,29);
  ctx.fillStyle="#b7c7dc";ctx.font="14px system-ui";ctx.fillText(subtitle,14,53,canvas.width-28);
  return {canvas,place(img,i,j,label){
    const x=14+i*(w+14),y=83+j*(h+32);
    ctx.fillStyle="#b7c7dc";ctx.fillText(label,x,y-7,w);ctx.drawImage(img,x,y,w,h);
  }};
}

async function save(name,value){
  const result=await fetch("/save-34c/"+name,{method:"POST",body:value});
  if(!result.ok)throw new Error("Couldn't save "+name);
}

function extract(agents,points,paths){
  const ids=new Set(paths.map(p=>p.id)), data=[];
  agents.forEach((a,i)=>{
    if(ids.has(a.path.id))data.push(...points.subarray(10*i,10*i+10));
  });
  return new Float32Array(data);
}

function compareVisibility(renderer,index,camera,agents,points,changed){
  const flags=renderer.inspect(points,camera,width,height);
  const view={visible:0,hidden:0,outside:0,mainEmergence:0,downstreamBranches:0,nearLaunch:0,nearReturn:0,
    exactRayDisagreements:0,pixelRayDisagreements:0,paths:{}};
  const routes=Object.fromEntries(changed.map(id=>[id,{visible:0,hidden:0,outside:0,mainEmergence:0,launchNear:0,returnNear:0,visiblePixels:[]}]));
  for(const [i,a] of agents.entries()){
    const state=flags[i], record=routes[a.path.id];
    if(!state){view.outside++;if(record)record.outside++;continue;}
    const p=points.subarray(10*i,10*i+3),[x,y,z]=project(p,camera,width,height);
    const pixel=add(add(camera.eye,mul(camera.direction,-z)),add(
      mul(camera.side,(2*(Math.floor(x)+.5)/width-1)*z*.6/camera.lens),
      mul(camera.up,(1-2*(Math.floor(y)+.5)/height)*z/camera.lens)));
    const clear=state===1;
    view.exactRayDisagreements+=Number(clear!==clearRay(index,camera,p));
    view.pixelRayDisagreements+=Number(clear!==clearRay(index,camera,pixel));
    if(!clear){view.hidden++;if(record)record.hidden++;continue;}
    view.visible++;
    if(record){record.visible++;record.visiblePixels.push([x,y]);}
    if(a.path.stream===0&&region(a.path,a.s)==="emergence"){
      view.mainEmergence++;if(record)record.mainEmergence++;
    }
    if(a.path.kind==="after-opening")view.downstreamBranches++;
    if(a.path.kind==="return" && index.clearance(Array.from(p))<.20){
      if(a.s<.22){view.nearLaunch++;if(record)record.launchNear++;}
      if(a.s>.76){view.nearReturn++;if(record)record.returnNear++;}
    }
  }
  for(const [id,{visiblePixels,...data}] of Object.entries(routes)){
    const range=k=>visiblePixels.length?[Math.min(...visiblePixels.map(p=>p[k])),Math.max(...visiblePixels.map(p=>p[k]))]:null;
    view.paths[id]={...data,projectedBounds:{x:range(0),y:range(1)}};
  }
  return view;
}

function rowDistance(a,b){
  return Math.hypot(...a.map((x,i)=>x-b[i]));
}
const nearest=(p,arr)=>Math.min(...arr.map(q=>rowDistance(p,q)));

function materialsEqual(before,after){
  return before.length===after.length && before.every((n,i)=>i%10<3||n===after[i]);
}

function exitMeasurements(path,agents,points,index,camera,width=900,height=1500){
  const edge=path.visibility[1].first.s;
  const pointsAlong=agents.flatMap((a,i)=>{
    if(a.path.id!==path.id)return [];
    const p=Array.from(points.subarray(i*10,i*10+3)), screen=project(p,camera,width,height);
    if(!screen||screen[0]<0||screen[0]>=width||screen[1]<0||screen[1]>=height||!clearRay(index,camera,p))return [];
    let nearest=Infinity,s=0;
    for(let j=0;j<path.points.length;j++){
      const q=path.points[j], x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2], d=x*x+y*y+z*z;
      if(d<nearest){nearest=d;s=path.distances[j];}
    }
    return s>=edge-.02?[{s,screen,ink:points[i*10+8]}]:[];
  }).sort((a,b)=>a.s-b.s);
  const gaps=pointsAlong.slice(1).map((p,i)=>rowDistance(p.screen.slice(0,2),pointsAlong[i].screen.slice(0,2)));
  const alpha=pointsAlong.reduce((n,p)=>n+p.ink,0);
  return {referenceEdge:edge,visibleAfterSideEdge:pointsAlong.length,visibleInFirstQuarter:pointsAlong.filter(p=>p.s<edge+.25).length,
    alphaSum:alpha,maximumAdjacentGapPixels:gaps.length?Math.max(...gaps):null,
    firstVisibleOffset:pointsAlong.length?pointsAlong[0].s-edge:null};
}

async function run(){
  const canvas=byId("artwork"), gl=canvas.getContext("webgl2",{antialias:true});
  if(!gl)throw new Error("WebGL2 is required for the proof.");
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  const scene=generateScene(863,"interwoven"),base=buildFlow(scene),flow=integrateFlow(scene,base);
  const original=makeSampler(flow)(6000,863),agents=redistribute(scene,flow,base.index,original,863).agents;
  const source=streamPoints(agents),geometry=geometryTest(scene,base,flow,agents,source);
  const baseline=relocateDots(agents,source,geometry), revised=makeLegible(scene,base,geometry,agents,baseline);
  const points=[baseline,revised.points], combined=points.map(p=>join(scene.points,p));
  const isolate=(ids,i)=>extract(agents,points[i],ids);
  const renderer=createMeshDepthRenderer(gl,scene), layer=byId("layer"),view=byId("view");
  function draw(){
    const choice=Number(layer.value);
    renderer.upload(choice<3?combined[choice===2?1:0]:isolate(choice===3?geometry.exits:revised.returns,1));
    renderer.setCamera(reviewCamera(scene,view.value),choice===0||choice===2);
    renderer.draw(width,height);
  }
  view.onchange=layer.onchange=draw;draw();
  status("Seed 863 · same camera, materials and point budget");
  document.documentElement.dataset.result="ready";
  if(!new URLSearchParams(location.search).has("export"))return;
  async function capture(camera,p,mesh){
    renderer.upload(p);renderer.setCamera(camera,mesh);
    return exportPNG(gl,renderer,width,height);
  }
  const full=board(2,3,414,690,"Seed 863 · Emergence and attachment legibility",
    "Stage 3.4B and 3.4C · matched mesh-depth views · 6,000 points");
  const isolated=board(4,3,265,442,"Seed 863 · Selected routes isolated",
    "The two exits and three shoulder returns before and after");
  const visibility={},exitVisibility={},changed=[...geometry.newById.keys()];
  for(const [y,name] of reviewViews.entries()){
    status("Exporting "+name+" comparison");
    const camera=reviewCamera(scene,name);
    for(const [i,id] of ["34b","34c"].entries()){
      const out=await capture(camera,combined[i],true);
      full.place(out.canvas,i,y,name+" · "+(i?"3.4C":"3.4B")+" mesh depth");
      await save(name+"-"+id+"-mesh-depth.png",out.blob);
      for(const [j,[group,paths]] of [["exits",geometry.exits],["returns",geometry.returns]].entries()){
        const mark=await capture(camera,isolate(paths,i),false);
        isolated.place(mark.canvas,2*j+i,y,name+" · "+group+" · "+(i?"3.4C":"3.4B"));
        await save(name+"-"+group+"-"+id+".png",mark.blob);
      }
    }
    visibility[name]={
      baseline:compareVisibility(renderer,base.index,camera,agents,baseline,changed),
      revised:compareVisibility(renderer,base.index,camera,agents,revised.points,changed)
    };
    exitVisibility[name]=geometry.exits.map(path=>({id:path.id,baseline:exitMeasurements(path,agents,baseline,base.index,camera),
      revised:exitMeasurements(path,agents,revised.points,base.index,camera)}));
  }
  await save("full-comparison.png",await png(full.canvas));
  await save("isolated-comparison.png",await png(isolated.canvas));

  const exitView=geometry.exits.flatMap(p=>[p.visibility[1].first.p,p.points.at(-1)]);
  const returnView=revised.returns.flatMap(p=>[p.points[0],locate(p,p.total*.42),p.points.at(-1)]);
  const details=board(2,2,410,683,"Seed 863 · Same-scale emergence and return details",
    "Both cropped pairs use mesh depth. All geometry and lighting visible in each comparison are held to the same framing.");
  for(const [j,[id,paths,camera]] of [
    ["side-exits",geometry.exits,tightCamera(reviewCamera(scene,"side"),[...exitView,[-.65,-.54,1.3]],1.65)],
    ["shoulder-tuck",revised.returns,tightCamera(reviewCamera(scene,"three-quarter"),returnView,1.65)]
  ].entries()){
    for(const [i,version] of ["34b","34c"].entries()){
      const out=await capture(camera,join(scene.points,isolate(paths,i)),true);
      details.place(out.canvas,i,j,id.replace("-"," ")+" · "+version);
      await save("close-"+id+"-"+version+".png",out.blob);
    }
  }
  await save("close-comparison.png",await png(details.canvas));

  status("Checking the original buffers, clearances, and deterministic rebuild");
  const rebuiltScene=generateScene(863,"interwoven"), rebuiltBase=buildFlow(rebuiltScene);
  const rebuiltFlow=integrateFlow(rebuiltScene,rebuiltBase), rebuiltOriginal=makeSampler(rebuiltFlow)(6000,863);
  const rebuiltAgents=redistribute(rebuiltScene,rebuiltFlow,rebuiltBase.index,rebuiltOriginal,863).agents;
  const rebuiltSource=streamPoints(rebuiltAgents), rebuiltGeometry=geometryTest(rebuiltScene,rebuiltBase,rebuiltFlow,rebuiltAgents,rebuiltSource);
  const rebuiltPoints=relocateDots(rebuiltAgents,rebuiltSource,rebuiltGeometry);
  const rebuilt=makeLegible(rebuiltScene,rebuiltBase,rebuiltGeometry,rebuiltAgents,rebuiltPoints);
  const current={
    stage34b:await hash(baseline),stage34bPaths:await hash(pathData(geometry.paths)),stage34c:await hash(revised.points),
    stage34cPaths:await hash(pathData(revised.paths)),untouchedPointCount:agents.filter(a=>!geometry.newById.has(a.path.id)).length
  };
  const first=await capture(reviewCamera(scene,"side"),combined[1],true);
  await capture(reviewCamera(scene,"front"),combined[1],true);
  const again=await capture(reviewCamera(scene,"side"),combined[1],true);
  const checks={
    originalFold:await hash(scene.points)===baselineHashes.fold,
    originalMesh:await hash(new Float64Array(scene.faces.flatMap(f=>[f.patch.id,...f.vertices.flatMap(v=>v.p)])))===baselineHashes.mesh,
    stage34b:current.stage34b==="9867f495eeb2e9a8447566e9277184c28dfeff9767caac9738f0edf6e5f4cb10",
    stage34bPaths:current.stage34bPaths==="3593e36253ea9b4edde072e32820718248f46e3724c7188eb999824c4ac0015d",
    sameMaterials:materialsEqual(baseline,revised.points),
    unchangedExits:geometry.exits.every(p=>revised.paths.includes(p)),
    unchangedOtherDots:agents.every((a,i)=>geometry.newById.has(a.path.id)||
      baseline.slice(i*10,i*10+3).every((v,k)=>v===revised.points[i*10+k])),
    deterministicRebuild:current.stage34c===await hash(rebuilt.points)&&current.stage34cPaths===await hash(pathData(rebuilt.paths)),
    sameCameraPng:await hash(await first.blob.arrayBuffer())===await hash(await again.blob.arrayBuffer()),
    budget:revised.points.length===60000
  };
  const shoulders=revised.returns.map(p=>({id:p.id,clearance:p.audit.lowerClearance,intersections:p.audit.collisions,
    rootClearance:base.index.clearance(p.points[0]),returnClearance:base.index.clearance(p.points.at(-1)),tuck:p.tuck}));
  await save("metrics.json",JSON.stringify({seed:863,dots:6000,familyCounts:[2655,3345],checks,current,
    allocation:revised.records,visibility,exitVisibility,shoulders,
    exitClearance:geometry.exits.map(p=>({id:p.id,clearance:p.audit.lowerClearance,intersections:p.audit.collisions})),
    note:"The exit counts use a fixed window after the Stage 3.4B side reappearance edge. Near-surface launch/return classifications outside that window retain the only changed paths."
  },null,2));
  if(!Object.values(checks).every(Boolean))throw new Error("A Stage 3.4C control failed.");
  status("Stage 3.4C proofs and validation saved");
  document.documentElement.dataset.result="saved";draw();
}
try{await run();}catch(error){status(error.message);document.documentElement.dataset.result="error";console.error(error);}
