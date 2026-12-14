import {exportPNG,png} from "../../pixel-prototype/export.js";
import {generateScene} from "../../spatial-particle-prototype/src/scene.js";
import {project} from "../../spatial-particle-prototype/src/camera.js";
import {add,dot,length,mul,sub} from "../../spatial-particle-prototype/src/math.js";
import {buildFlow,locate} from "./trajectories.js";
import {integrateFlow} from "./spatial-integration.js";
import {makeSampler,streamPoints,densityStats} from "./flow-density.js";
import {reviewCamera,tightCamera} from "./review.js";
import {createMeshDepthRenderer,depthBias} from "./mesh-depth-renderer.js";
import {join} from "./integration-proofs.js";
import {redistribute,reviewViews,bins,clearRay,region} from "./density-34a.js";

const expected={
  geometry:"953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
  stage2Dots:"bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d",
  paths:"31fbd0394918f6645a2a2c31ed89998ed2505b4910673bd0ae97478eae2a5f7b",
  baselineDots:"f5ba3bfce1727034190bf687c82312630a167f320b71c18e6d2b9ed768680665"
};
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
const pathBuffer=flow=>new Float64Array(flow.paths.flatMap(p=>p.points.flat()));
const byId=id=>document.getElementById(id);
const width=900,height=1500,tile=20;

function board(w,h,title,note){
  const canvas=Object.assign(document.createElement("canvas"),{width:w,height:h});
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0b101a";ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#eef5ff";ctx.font="600 24px system-ui";ctx.fillText(title,14,31);
  ctx.font="14px system-ui";ctx.fillStyle="#b7c7dc";ctx.fillText(note,14,57,w-28);
  return {canvas,ctx,place(panel,x,y,pw,ph,label){
    ctx.fillStyle="#b7c7dc";ctx.fillText(label,x,y-7,pw);
    ctx.drawImage(panel,x,y,pw,ph);
  }};
}

async function save(name,body){
  const response=await fetch("/save-34a/"+name,{method:"POST",body});
  if(!response.ok)throw new Error("Proof export failed: "+name);
}

function chart(allocations){
  const a=board(1240,1480,"Seed 863 · Arc-length density by path",
    "Each row is one path from launch to tip. Dot counts per 5% arc bin. Same scale on both sides.");
  const {ctx}=a, max=84;
  ctx.fillStyle="#e0ebfc";ctx.fillText("Stage 3.2",220,82);ctx.fillText("Stage 3.4A",755,82);
  for(const [i,p] of allocations.entries()){
    const y=94+i*22;
    ctx.fillStyle="#c8d5e6";ctx.fillText(p.id,14,y+13,144);
    ctx.fillText(p.baseline+" → "+p.revised,153,y+13);
    for(const [j,bins] of [p.baselineArcBins,p.revisedArcBins].entries()){
      bins.forEach((count,k)=>{
        const shade=Math.sqrt(Math.min(1,count/max));
        ctx.fillStyle=`rgb(${14+116*shade},${20+170*shade},${32+221*shade})`;
        ctx.fillRect(215+j*520+k*24,y,23,18);
      });
    }
  }
  return a.canvas;
}

function screen(p,camera){return project(p,camera,width,height);}

function visibility(index,flow,agents,buffer,scene,renderer,camera,focus){
  const gpu=renderer.inspect(buffer,camera,width,height);
  const area=Array.from({length:3},()=>new Set());
  const near={opening:0,shoulder:0,launches:0,returns:0};
  const branches={}, regions={}, shoulderRegions={};
  const summary={inFrame:0,visible:0,hidden:0,visibleAfterOcclusion:0,exactDisagreements:0,pixelDisagreements:0};
  const known=new Map();
  for(const path of flow.paths){
    let hidden=false;
    const series=[];
    for(let j=0;j<=bins;j++){
      const p=locate(path,path.total*j/bins);
      const open=clearRay(index,camera,p);
      series.push(open&&hidden);
      if(!open)hidden=true;
    }
    known.set(path,series);
  }
  const cell=(x,y)=>45*Math.floor(y/tile)+Math.floor(x/tile);
  const inFrame=(x,y)=>x>=0&&y>=0&&x<width&&y<height;
  for(let i=0;i<scene.points.length;i+=10){
    const [x,y]=screen(scene.points.subarray(i,i+3),camera)??[-1,-1];
    if(inFrame(x,y))area[0].add(cell(x,y));
  }
  for(const [i,a] of agents.entries()){
    const xyz=buffer.subarray(i*10,i*10+3), pose=screen(xyz,camera);
    if(!pose||!inFrame(pose[0],pose[1]))continue;
    const [x,y,z]=pose, clear=clearRay(index,camera,xyz), hidden=gpu[i]===2;
    const pixel=add(add(camera.eye,mul(camera.direction,-z)),
      add(mul(camera.side,(2*(Math.floor(x)+.5)/width-1)*z*.6/camera.lens),
        mul(camera.up,(1-2*(Math.floor(y)+.5)/height)*z/camera.lens)));
    const pixelClear=clearRay(index,camera,pixel);
    const zone=a.path.stream===0?region(a.path,a.s):a.path.kind+":"+region(a.path,a.s);
    const record=a.path.stream===0?regions:shoulderRegions;
    record[zone]??={visible:0,hidden:0,reappeared:0};
    summary.inFrame++;
    summary.exactDisagreements+=Number(hidden===clear);
    summary.pixelDisagreements+=Number(hidden===pixelClear);
    if(hidden){summary.hidden++;record[zone].hidden++;}
    else {summary.visible++;record[zone].visible++;}
    if(a.path.kind==="after-opening"){
      branches[a.path.id]??={visible:0,hidden:0};
      branches[a.path.id][hidden?"hidden":"visible"]++;
    }
    if(!clear)continue;
    area[1+a.path.stream].add(cell(x,y));
    if(!hidden&&known.get(a.path)[Math.floor(a.s*bins)]){
      summary.visibleAfterOcclusion++;record[zone].reappeared++;
    }
    if(length(sub(xyz,focus))<.66)near[a.path.stream===0?"opening":"shoulder"]++;
    if(a.path.stream===1&&index.clearance(xyz)<.20){
      if(a.s<.22)near.launches++;
      if(a.path.kind==="return")near.returns++;
    }
  }
  const shared=(a,b)=>[...area[a]].filter(k=>area[b].has(k)).length;
  const occupied=new Set(area.flatMap(a=>[...a])).size;
  return {...summary,openingRegions:regions,shoulderRegions,branches,focalAndNearMesh:near,
    occupiedTiles:area.map(a=>a.size),foldOpeningTiles:shared(0,1),foldShoulderTiles:shared(0,2),
    sharedFamilyTiles:shared(1,2),emptyTilePercent:100*(1-occupied/3375)};
}

function materialProof(agents){
  return agents.map(({size,intensity,alpha,speed,glint,path})=>[path.stream,size,intensity,alpha,speed,Number(glint)].join("/")).sort().join("\n");
}

async function run(){
  const canvas=byId("artwork"), status=message=>{byId("status").textContent=message;};
  const gl=canvas.getContext("webgl2",{antialias:true});
  if(!gl)throw new Error("This proof requires WebGL2.");
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  const scene=generateScene(863,"interwoven"), base=buildFlow(scene), flow=integrateFlow(scene,base);
  const original=makeSampler(flow)(6000,863), source=streamPoints(original), beforePaths=await hash(pathBuffer(flow));
  const experiment=redistribute(scene,flow,base.index,original,863), next=streamPoints(experiment.agents);
  const materialOriginal=materialProof(original), materialRevised=materialProof(experiment.agents);
  if(materialOriginal!==materialRevised)throw new Error("Dot materials changed.");
  const renderer=createMeshDepthRenderer(gl,scene);
  const opening=streamPoints(experiment.agents.filter(a=>a.path.stream===0));
  const shoulder=streamPoints(experiment.agents.filter(a=>a.path.stream===1));
  if(opening.length!==26550||shoulder.length!==33450)throw new Error("Family allocations changed.");
  const baseline=join(scene.points,source), combined=join(scene.points,next);
  const frames=[
    ["baseline","Stage 3.2 · mesh depth",baseline,true],
    ["opening","Stage 3.4A · opening",opening,false],
    ["shoulder","Stage 3.4A · shoulder",shoulder,false],
    ["ordinary","Stage 3.4A · combined ordinary",combined,false],
    ["mesh-depth","Stage 3.4A · mesh depth",combined,true]
  ];
  const layer=byId("layer"),view=byId("view");
  function draw(){
    const [, ,points,mesh]=frames[Number(layer.value)];
    renderer.upload(points);renderer.setCamera(reviewCamera(scene,view.value),mesh);
    renderer.draw(width,height);
  }
  layer.onchange=view.onchange=draw;
  draw();
  status("Seed 863 · fixed routes and materials");
  document.documentElement.dataset.result="ready";
  if(!new URLSearchParams(location.search).has("export"))return;

  async function capture(camera,points,mesh){
    renderer.upload(points);renderer.setCamera(camera,mesh);
    return exportPNG(gl,renderer,width,height);
  }
  const sheet=board(1604,1749,"Seed 863 · Stage 3.4A matched full views",
    "Same mesh, routes, dot count, dot materials and cameras. Front, side and three-quarter.");
  const pointComparison=board(786,1994,"Seed 863 · Where the existing dots moved",
    "Both trajectory families isolated, with identical framing. Left Stage 3.2. Right Stage 3.4A.");
  const comparisons={};
  for(const [row,key] of reviewViews.entries()){
    status("Exporting "+key+" comparison");
    const camera=reviewCamera(scene,key);
    for(const [col,[id,label,points,mesh]] of frames.entries()){
      const output=await capture(camera,points,mesh);
      await save(key+"-"+id+".png",output.blob);
      sheet.place(output.canvas,14+col*318,92+row*548,304,507,key+" · "+label);
    }
    const baselineOrdinary=await capture(camera,baseline,false);
    await save(key+"-baseline-ordinary.png",baselineOrdinary.blob);
    for(const [i,points] of [source,next].entries()){
      const output=await capture(camera,points,false);
      pointComparison.place(output.canvas,14+i*385,94+row*631,367,612,key+" · "+(i?"revised":"baseline"));
    }
    comparisons[key]={
      baseline:visibility(base.index,flow,original,source,scene,renderer,camera,experiment.focus),
      revised:visibility(base.index,flow,experiment.agents,next,scene,renderer,camera,experiment.focus)
    };
  }
  await save("full-comparison.png",await png(sheet.canvas));
  await save("point-distributions.png",await png(pointComparison.canvas));
  await save("dot-allocation.png",await png(chart(experiment.allocations)));

  const close=board(1158,1390,"Seed 863 · Close-ups at matched scale","Top Stage 3.2, bottom Stage 3.4A in each pair. The combined close-up uses mesh depth.");
  const openingRoutes=flow.families[0].paths.filter(p=>p.audit.openings.length);
  const beforeOpen=streamPoints(original.filter(a=>a.path.stream===0));
  const beforeShoulder=streamPoints(original.filter(a=>a.path.stream===1));
  const closeups=[
    ["opening",openingRoutes.flatMap(p=>[-.32,.12,.64].map(offset=>locate(p,p.audit.openings[0].distance+offset))),beforeOpen,opening,false],
    ["shoulder",flow.families[1].paths.filter(p=>p.kind==="return"||p.kind==="shoulder").map(p=>locate(p,p.total*.31)),beforeShoulder,shoulder,false],
    ["focus",[experiment.focus,experiment.focus.map((n,i)=>n+([-.24,.44,.07][i])),experiment.focus.map((n,i)=>n+([.36,-.45,-.15][i]))],baseline,combined,true]
  ];
  for(const [c,[name,positions,left,right,mesh]] of closeups.entries()){
    const camera=tightCamera(reviewCamera(scene,"three-quarter"),positions,1.8);
    for(const [r,points] of [left,right].entries()){
      const out=await capture(camera,points,mesh);
      close.place(out.canvas,14+c*380,93+r*644,364,607,name+" · "+(r?"revised":"baseline"));
      await save("close-"+name+"-"+(r?"revised":"baseline")+".png",out.blob);
    }
  }
  await save("close-comparison.png",await png(close.canvas));

  const existingAudit=await (await fetch("./proofs/stage-3-3/audit/baseline-measurements.json")).json();
  const one=await capture(reviewCamera(scene,"three-quarter"),combined,true);
  await capture(reviewCamera(scene,"side"),combined,true);
  const two=await capture(reviewCamera(scene,"three-quarter"),combined,true);
  const current={
    geometry:await hash(new Float64Array(scene.faces.flatMap(f=>[f.patch.id,...f.vertices.flatMap(v=>v.p)]))),
    stage2Dots:await hash(scene.points),paths:await hash(pathBuffer(flow)),baselineDots:await hash(source)
  };
  const repeat=streamPoints(redistribute(scene,flow,base.index,original,863).agents);
  const fresh=generateScene(863,"interwoven"), freshBase=buildFlow(fresh), freshFlow=integrateFlow(fresh,freshBase);
  const rebuilt=streamPoints(redistribute(fresh,freshFlow,freshBase.index,makeSampler(freshFlow)(6000,863),863).agents);
  const checks={
    baseline:Object.keys(expected).every(k=>expected[k]===current[k]),
    geometryUnchanged:beforePaths===current.paths,
    identicalMaterials:materialOriginal===materialRevised,
    deterministicSampling:await hash(next)===await hash(repeat),
    deterministicRebuild:await hash(next)===await hash(rebuilt),
    identicalCameraPNG:await hash(await one.blob.arrayBuffer())===await hash(await two.blob.arrayBuffer())
  };
  await save("metrics.json",JSON.stringify({seed:863,dots:6000,stage2Dots:scene.points.length/10,expected,current,checks,
    dotHash:await hash(next),original:densityStats(original,flow),revised:densityStats(experiment.agents,flow),
    metricsDefinition:{tilePixels:20,focalRadius:.66,nearMeshThreshold:.20,depthBias,
      reappearance:"Visible sampled point after an earlier mesh-hidden station on the same route",
      projectedGeometry:"Same anchored paths in both versions, so fixed station spacing remains unchanged"},
    projectedOpeningSections:existingAudit.sectionDistancesWorld.filter(r=>reviewViews.includes(r.view)).map(r=>[r.view,r.sections]),
    shoulderOrigins:existingAudit.shoulderOrigins,comparisons,paths:experiment.allocations},null,2));
  if(!Object.values(checks).every(Boolean))throw new Error("An experimental control failed.");
  status("Stage 3.4A proofs and validation saved");
  document.documentElement.dataset.result="saved";
  draw();
}

try{await run();}catch(error){
  byId("status").textContent=error.message;
  document.documentElement.dataset.result="error";
  console.error(error);
}
