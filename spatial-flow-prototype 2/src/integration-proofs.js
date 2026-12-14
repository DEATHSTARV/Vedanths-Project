import { exportPNG, png } from "../../pixel-prototype/export.js";
import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { project } from "../../spatial-particle-prototype/src/camera.js";
import { add, dot, length, mul, sub } from "../../spatial-particle-prototype/src/math.js";
import { buildFlow, locate } from "./trajectories.js";
import { pointBuffer, schedule } from "./particles.js";
import { developFlow } from "./flow-development.js";
import { densityStats, makeSampler, streamPoints } from "./flow-density.js";
import { depthBias } from "./mesh-depth-renderer.js";
import { integrateFlow } from "./spatial-integration.js";
import { orbitCamera, reframe, reviewCamera, tightCamera, views } from "./review.js";

const baselineHashes = {
  geometry:"953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
  stage2:"bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d",
  stage3Paths:"c617c985b51042c353d7b413a44461dfb0c35586fdcd3e1cefc0086ee1e6335c",
  stage3Dots:"bb1875f5b58d83dd515829c02e1298db67f9f7acf116d89816fcee7495643ec4"
};
const hash = async data=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),b=>b.toString(16).padStart(2,"0")).join("");
const pathBuffer=flow=>new Float64Array(flow.paths.flatMap(p=>p.points.flat()));
const bounds=values=>[Math.min(...values),Math.max(...values)];

export function join(a,b){
  const data=new Float32Array(a.length+b.length);
  data.set(a);data.set(b,a.length);
  return data;
}

function sheet(cols,rows,w,h,title,description){
  const canvas=document.createElement("canvas"), gap=12, top=80;
  canvas.width=cols*(w+gap)+gap;
  canvas.height=top+rows*(h+30)+gap;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0b101a";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#edf3ff";ctx.font="600 22px system-ui";ctx.fillText(title,gap,30);
  ctx.fillStyle="#b9c9de";ctx.font="14px system-ui";ctx.fillText(description,gap,54,canvas.width-2*gap);
  return {canvas,place(panel,x,y,label){
    const left=gap+x*(w+gap),upper=top+y*(h+30);
    ctx.drawImage(panel,left,upper,w,h);ctx.fillText(label,left,upper-7,w);
  }};
}

async function save(name,data){
  const result=await fetch("/save-flow/stage-3-2/"+name,{method:"POST",body:data});
  if(!result.ok)throw new Error("Cannot save "+name+" (HTTP "+result.status+")");
}

function apertureReport(flow,prior){
  const {aperture}=flow;
  const routes=flow.families[0].paths.filter(p=>p.audit.openings.length);
  const crosses=routes.map(p=>({id:p.id,...p.audit.openings[0]}));
  const before=prior.families[0].paths.flatMap(p=>p.audit.openings);
  const distance=(a,b)=>length(sub(a.p,b.p));
  const spread=list=>[0,1,2].map(axis=>bounds(list.map(p=>p.p[axis])));
  const planar=crosses.map(({p})=>[dot(sub(p,aperture.transit.p),aperture.horizontal),dot(sub(p,aperture.transit.p),aperture.vertical)]);
  const nearest=crosses.map(a=>Math.min(...crosses.filter(b=>a!==b).map(b=>distance(a,b))));
  const profile=[-.55,-.18,0,.16,.42,.75].map(offset=>{
    const stations=routes.map(path=>locate(path,path.audit.openings[0].distance+offset));
    const xyz=[0,1,2].map(axis=>bounds(stations.map(p=>p[axis])));
    const along=bounds(stations.map(p=>dot(sub(p,aperture.transit.p),aperture.axis)));
    const widest=Math.max(...stations.flatMap(a=>stations.map(b=>length(sub(a,b)))));
    return {arcOffset:offset,widest,along,xyz};
  });
  return {sectionProfile:profile,candidateCells:aperture.cells.length,probeClearCells:aperture.usable.length,
    patchArea:aperture.cells.reduce((n,c)=>n+c.area,0),
    probeClearArea:aperture.usable.reduce((n,c)=>n+c.area,0),probeLength:2*aperture.radius,requiredClearance:aperture.margin,
    priorCrossings:before.length,priorBoundsXYZ:spread(before),crossings:crosses.length,boundsXYZ:spread(crosses),
    usableBoundsUV:[0,1].map(axis=>bounds(aperture.usable.map(c=>c.uv[axis]))),
    usableBoundsInThroatFrame:[0,1,2].map(axis=>bounds(aperture.usable.map(c=>c.local[axis]))),
    crossingBoundsInThroatPlane:[0,1].map(i=>bounds(planar.map(p=>p[i]))),
    nearestNeighbor:bounds(nearest),nearestNeighborMedian:[...nearest].sort((a,b)=>a-b)[Math.floor(nearest.length/2)],
    maxPairDistance:Math.max(...crosses.flatMap(a=>crosses.map(b=>distance(a,b)))),
    stations:crosses.map((p,i)=>({...p,planar:planar[i],nearest:nearest[i]}))};
}

function apertureImage(aperture,report){
  const canvas=document.createElement("canvas");canvas.width=1100;canvas.height=640;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0b101a";ctx.fillRect(0,0,1100,640);
  ctx.fillStyle="#e2ebfa";ctx.font="600 25px system-ui";ctx.fillText("Seed 863 · Measured aperture and crossing positions",30,41);
  ctx.font="15px system-ui";
  ctx.fillText("Grey · candidate surface     Blue · clear probe corridor     White · accepted crossing     Amber · original guide",30,72);
  const frames=[["Across the opening",0,1],["Along the crossing axis",2,1]];
  for(const [i,[name,x,y]] of frames.entries()){
    const cells=aperture.cells;
    const [lo,hi]=bounds(cells.map(c=>c.local[x])),[bot,top]=bounds(cells.map(c=>c.local[y]));
    const scale=Math.min(440/(hi-lo),420/(top-bot));
    const left=55+i*540+(440-(hi-lo)*scale)/2, upper=153+(410-(top-bot)*scale)/2;
    const pos=p=>[left+(p[x]-lo)*scale,upper+(top-p[y])*scale];
    ctx.fillStyle="#e2ebfa";ctx.fillText(name,47+i*540,118);
    for(const [usable,points] of [[false,cells],[true,aperture.usable]])for(const cell of points){
      const [px,py]=pos(cell.local);
      ctx.fillStyle=usable?`rgba(82,165,240,${Math.min(.70,.17+cell.clearance*4)})`:"rgba(153,160,182,.30)";
      ctx.fillRect(px-2,py-2,4,4);
    }
    for(const station of report.stations){
      const p=sub(station.p,aperture.transit.p);
      const [px,py]=pos([dot(p,aperture.horizontal),dot(p,aperture.vertical),dot(p,aperture.axis)]);
      ctx.strokeStyle=station.id==="Opening transit"?"#ffcb82":"#ffffff";
      ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.fillStyle="#e2ebfa";
  ctx.fillText(`${report.crossings} crossings · nearest-neighbour median ${report.nearestNeighborMedian.toFixed(3)} · widest pair ${report.maxPairDistance.toFixed(3)} world units`,30,610);
  return canvas;
}

function auditVisibility(renderer,index,points,camera,w,h){
  const mesh=renderer.inspect(points,camera,w,h);
  const result={inFrame:0,gpuHidden:0,cpuHidden:0,exactRayDisagreements:0,pixelRayDisagreements:0,nearSurface:0,nearDisagreements:0};
  const atPixel=(x,y,z)=>{
    const side=(2*(Math.floor(x)+.5)/w-1)*z*.6/camera.lens;
    const up=(1-2*(Math.floor(y)+.5)/h)*z/camera.lens;
    return add(add(camera.eye,mul(camera.direction,-z)),add(mul(camera.side,side),mul(camera.up,up)));
  };
  for(const [i,state] of mesh.entries()){
    if(!state)continue;
    const p=points.subarray(10*i,10*i+3), [x,y,z]=project(p,camera,w,h);
    const exact=index.hits(camera.eye,p).find(hit=>(1-hit.t)*z>depthBias);
    const aligned=index.hits(camera.eye,atPixel(x,y,z)).find(hit=>(1-hit.t)*z>depthBias);
    const blocked=state===2, near=index.clearance(p)<.018;
    result.inFrame++;
    result.gpuHidden+=Number(blocked);
    result.cpuHidden+=Number(Boolean(exact));
    result.exactRayDisagreements+=Number(blocked!==Boolean(exact));
    result.pixelRayDisagreements+=Number(blocked!==Boolean(aligned));
    result.nearSurface+=Number(near);
    result.nearDisagreements+=Number(near && blocked!==Boolean(aligned));
  }
  return result;
}

function testBias(renderer,scene,index,camera,w,h){
  const tests=[], expected=[];
  for(let i=0;i<scene.faces.length;i+=89){
    const p=scene.faces[i].center,[x,y,z]=project(p,camera,w,h);
    if(x<1 || x>=w-1 || y<1 || y>=h-1)continue;
    const zFar=z+1, side=(2*(Math.floor(x)+.5)/w-1)*.6/camera.lens;
    const up=(1-2*(Math.floor(y)+.5)/h)/camera.lens;
    const ray=add(mul(camera.direction,-1),add(mul(camera.side,side),mul(camera.up,up)));
    const hit=index.hits(camera.eye,add(camera.eye,mul(ray,zFar)))[0];
    if(!hit)continue;
    for(const delta of [-.006,-.0004,.0004,.006]){
      const p=add(camera.eye,mul(ray,hit.t*zFar+delta));
      tests.push(...p,0,0,1,1,1,1,24);
      expected.push(delta>depthBias?2:1);
    }
  }
  const actual=renderer.inspect(new Float32Array(tests),camera,w,h);
  return {samples:expected.length,disagreements:expected.filter((state,i)=>state!==actual[i]).length,
    offsets:[-.006,-.0004,.0004,.006]};
}

export async function exportIntegration({gl,renderer,scene,baseline,flow,agents,status,quick}){
  const capture=async(camera,points,occlusion=false,w=900,h=1500)=>{
    renderer.upload(points);renderer.setCamera(camera,occlusion);
    return exportPNG(gl,renderer,w,h);
  };
  const byFamily=flow.families.map(f=>agents.filter(a=>a.path.stream===f.id));
  const particles=streamPoints(agents), combined=join(scene.points,particles);
  const cameraFor=view=>reviewCamera(scene,view);
  const prior=developFlow(scene,baseline), report=apertureReport(flow,prior);
  await save("aperture-map.png",await png(apertureImage(flow.aperture,report)));
  const options=[
    ["opening","Opening only",streamPoints(byFamily[0]),false],
    ["shoulder","Shoulder only",streamPoints(byFamily[1]),false],
    ["combined","Combined · ordinary",combined,false],
    ["mesh-depth","Combined · mesh depth",combined,true]
  ];
  const grid=sheet(4,4,312,520,"Seed 863 · Spatial integration","Same 6,000 dots, time, framing and camera within each row");
  for(const [y,view] of views.entries())for(const [x,[key,label,points,occlusion]] of options.entries()){
    status("Rendering "+view);
    const out=await capture(cameraFor(view),points,occlusion);
    grid.place(out.canvas,x,y,view.replace("-"," ")+" · "+label);
    await save(view+"-"+key+".png",out.blob);
  }
  await save("comparison.png",await png(grid.canvas));
  if(quick)return;

  const complete=flow.families[0].paths.filter(p=>p.visibility?.rear).sort((a,b)=>
    Math.abs(b.visibility.rear.depthChange)-Math.abs(a.visibility.rear.depthChange));
  const path=complete[0], exit=path.visibility.rear, throat=path.audit.openings[0].distance;
  const portalPoints=report.stations.map(station=>station.p);
  const transit=flow.families[0].paths.filter(p=>p.audit.openings.length);
  const upper=flow.families[1].paths;
  const details=[
    ["gathering","three-quarter",transit.flatMap(p=>[.25,.53].map(t=>locate(p,p.audit.openings[0].distance*t)))],
    ["passage","front",[...portalPoints,locate(path,throat-.24),locate(path,throat+.32)]],
    ["separation","side",transit.flatMap(p=>[.24,.59].map(t=>locate(p,p.audit.openings[0].distance+t)))],
    ["reappearance","rear",[exit.hidden.p,exit.visible.p,locate(path,(exit.hidden.s+exit.visible.s)/2)]],
    ["shoulder-branching","three-quarter",upper.filter(p=>p.kind==="return-sweep").map(p=>locate(p,p.total*.34))],
    ["fragmented-release","three-quarter",upper.filter(p=>p.kind==="fragment").map(p=>locate(p,p.total*.74))]
  ];
  const close=sheet(3,4,340,567,"Seed 863 · Six spatial details","Ordinary and mesh-depth views share the same framing in each pair");
  for(const [i,[name,view,positions]] of details.entries()){
    const cam=tightCamera(cameraFor(view),positions,1.45);
    for(const j of [0,1]){
      const out=await capture(cam,combined,Boolean(j),720,1200);
      close.place(out.canvas,i%3,2*Math.floor(i/3)+j,name.replace("-"," ")+" · "+(j?"mesh depth":"ordinary"));
      await save("detail-"+name+(j?"-mesh-depth":"-ordinary")+".png",out.blob);
    }
  }
  await save("close-ups.png",await png(close.canvas));
  const reference=await capture(cameraFor("three-quarter"),combined,true);
  const orbit=sheet(6,2,180,300,"Seed 863 · Mesh-depth orbit","One frozen population across 360 degrees");
  const visibility={};
  for(const view of views) {
    status("Checking mesh depth in "+view);
    const cam=cameraFor(view);
    visibility[view]={...auditVisibility(renderer,baseline.index,particles,cam,900,1500),
      biasCheck:testBias(renderer,scene,baseline.index,cam,900,1500)};
  }
  for(let i=0;i<72;i++){
    const cam=reframe(orbitCamera(scene,i/72),scene.target,12.4);
    const out=await capture(cam,combined,true,360,600);
    if(i%6===0)orbit.place(out.canvas,(i/6)%6,Math.floor(i/36),i*5+"°");
    if(i%12===0){
      status("Rendering and checking orbit "+i+" / 72");
      visibility["orbit-"+i*5]=auditVisibility(renderer,baseline.index,particles,cam,360,600);
    }
    await save("orbit/"+String(i).padStart(3,"0")+".png",out.blob);
  }
  await save("orbit-sheet.png",await png(orbit.canvas));
  const repeated=await capture(cameraFor("three-quarter"),combined,true);
  status("Reproducing the paths and checking baseline hashes");
  const current={
    geometry:await hash(new Float64Array(scene.faces.flatMap(f=>[f.patch.id,...f.vertices.flatMap(v=>v.p)]))),
    stage2:await hash(scene.points),stage3Paths:await hash(pathBuffer(baseline)),
    stage3Dots:await hash(pointBuffer(schedule(baseline.paths,863),0))
  };
  const verified=Object.keys(baselineHashes).every(k=>baselineHashes[k]===current[k]);
  const oldMetrics=await (await fetch("../spatial-flow-prototype/proofs/stage-3-1/metrics.json")).json();
  const priorHash=await hash(pathBuffer(prior));
  const priorPointsHash=await hash(streamPoints(makeSampler(prior)(6000,863)));
  const priorVerified=priorHash===oldMetrics.pathsHash && priorPointsHash===oldMetrics.densities.find(d=>d.count===6000).pointsHash;
  const fresh=generateScene(863,"interwoven"), freshFlow=integrateFlow(fresh,buildFlow(fresh));
  const pathsHash=await hash(pathBuffer(flow)), pointsHash=await hash(particles);
  const pathsRepeat=pathsHash===await hash(pathBuffer(freshFlow));
  const pointsRepeat=pointsHash===await hash(streamPoints(makeSampler(freshFlow)(6000,863)));
  const cameraRepeat=await hash(await reference.blob.arrayBuffer())===await hash(await repeated.blob.arrayBuffer());
  const metrics={seed:863,dots:agents.length,stage2Dots:scene.points.length/10,orbitFrames:72,orbitDistance:12.4,knownParentTraces:2,
    depthBias,baselineBefore:baselineHashes,baselineAfter:current,verified,priorHash,priorPointsHash,priorVerified,
    pathsHash,pointsHash,pathsRepeat,pointsRepeat,cameraRepeat,aperture:report,visibility,
    densities:densityStats(agents,flow),families:flow.families.map(f=>({name:f.name,paths:f.paths.map(p=>({
      id:p.id,kind:p.kind,clearance:p.audit.lowerClearance,intersections:p.audit.collisions,
      spanXYZ:[0,1,2].map(i=>bounds(p.points.map(q=>q[i]))),visibility:p.visibility,joins:p.joins,side:p.side
    })),rejections:f.rejections}))};
  await save("metrics.json",JSON.stringify(metrics,null,2));
  if(!verified||!priorVerified||!pathsRepeat||!pointsRepeat||!cameraRepeat)throw new Error("Baseline or deterministic verification failed.");
}
