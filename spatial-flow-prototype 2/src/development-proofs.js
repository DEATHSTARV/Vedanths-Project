import { exportPNG, png } from "../../pixel-prototype/export.js";
import { project } from "../../spatial-particle-prototype/src/camera.js";
import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { densityStats, makeSampler, streamPoints } from "./flow-density.js";
import { developFlow } from "./flow-development.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildFlow, locate } from "./trajectories.js";
import { orbitCamera, reviewCamera, tightCamera, views } from "./review.js";

export const densities = [4000,6000,8000];
const archive = {
  geometry:"953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
  stage2:"bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d",
  paths:"c617c985b51042c353d7b413a44461dfb0c35586fdcd3e1cefc0086ee1e6335c",
  stage3:"bb1875f5b58d83dd515829c02e1298db67f9f7acf116d89816fcee7495643ec4"
};

export function joinPoints(a,b) {
  const joined = new Float32Array(a.length+b.length);
  joined.set(a);
  joined.set(b,a.length);
  return joined;
}
async function hash(data) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256",data));
  return Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
}
const arcs = flow => new Float64Array(flow.paths.flatMap(path=>path.points.flat()));
async function hashes(scene, baseline, agents) {
  return {
    geometry:await hash(new Float64Array(scene.faces.flatMap(f=>[f.patch.id,...f.vertices.flatMap(v=>v.p)]))),
    stage2:await hash(scene.points),paths:await hash(arcs(baseline)),stage3:await hash(pointBuffer(agents,0))
  };
}
async function save(name, data) {
  const response = await fetch("/save-flow/stage-3-1/"+name,{method:"POST",body:data});
  if (!response.ok) throw new Error("Stage 3.1 proof was not saved: "+name+" (HTTP "+response.status+")");
}
function sheet(cols,rows,w,h,title,caption) {
  const canvas=document.createElement("canvas"), gap=12, top=88;
  canvas.width=cols*(w+gap)+gap;
  canvas.height=top+rows*(h+32)+gap;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0b101a";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#edf3ff";
  ctx.font="600 22px system-ui";
  ctx.fillText(title,gap,30);
  ctx.fillStyle="#bacce0";
  ctx.font="14px system-ui";
  ctx.fillText(caption,gap,55);
  return {canvas, place(panel,col,row,label) {
    const x=gap+col*(w+gap),y=top+row*(h+32);
    ctx.drawImage(panel,x,y,w,h);
    ctx.fillText(label,x,y-8,w);
  }};
}

export async function exportDevelopment({gl,renderer,scene,baseline,agents,developed,samples,choice,status,quick}) {
  const capture = async (camera,points,w=900,h=1500) => {
    renderer.upload(points);
    renderer.setCamera(camera);
    return exportPNG(gl,renderer,w,h);
  };
  const st2 = scene.points, st3 = pointBuffer(agents,0), st31 = streamPoints(samples.get(choice));
  const combined=joinPoints(st2,st31);
  const layers=[["stage-2","Stage 2 only",st2],["stage-3","Original Stage 3",st3],
    ["stage-3-1","Stage 3.1 only",st31],["combined","Stage 2 + Stage 3.1",combined]];
  const density = sheet(3,4,300,500,"Seed 863 · Density study",
    "Identical paths at 4,000, 6,000 and 8,000 dots · front then three-quarter");
  for (const [i,n] of densities.entries()) {
    const marks=streamPoints(samples.get(n));
    const both=joinPoints(st2,marks);
    for (const [j,view] of ["front","three-quarter"].entries()) for (const [k,points] of [marks,both].entries()) {
      status("Rendering the density study");
      const panel=await capture(reviewCamera(scene,view),points,600,1000);
      density.place(panel.canvas,i,2*j+k,n.toLocaleString()+" · "+view.replace("-"," ")+" · "+(k?"combined":"paths"));
      await save("density-"+n+"-"+view+"-"+(k?"combined":"paths")+".png",panel.blob);
    }
  }
  await save("density-comparison.png",await png(density.canvas));
  const comparison=sheet(4,4,305,508,"Seed 863 · Two flow families",
    "Matched framing and time · "+choice.toLocaleString()+" dots in Stage 3.1");
  for (const [i,view] of views.entries()) for (const [j,[key,label,points]] of layers.entries()) {
    status("Rendering "+view+" comparisons");
    const panel=await capture(reviewCamera(scene,view),points);
    comparison.place(panel.canvas,j,i,view.replace("-"," ")+" · "+label);
    await save(view+"-"+key+".png",panel.blob);
  }
  await save("point-comparison.png",await png(comparison.canvas));
  if (quick) return;

  const hero=developed.families[0].paths[0], upper=developed.families[1].paths[0];
  const depth=hero.depth, portal=hero.audit.openings[0].distance;
  const front=reviewCamera(scene,"front"), rear=reviewCamera(scene,"rear"), quarter=reviewCamera(scene,"three-quarter");
  const details=[
    ["branch",quarter,[.29,.47,.65].map(u=>locate(upper,upper.total*u)).concat([[1.24,.94,1.58]]),"Branches separate at the upper shoulder"],
    ["opening",front,[portal-.26,portal,portal+.50].map(s=>locate(hero,s)),"The stream through the verified opening"],
    ["depth",rear,[depth.behind.p,depth.visible.p,locate(hero,(depth.behind.s+depth.visible.s)/2)],"The hidden pass and rear-view reappearance"],
    ["release",quarter,developed.families[1].paths.filter(p=>p.kind==="fragment").map(p=>locate(p,p.total*.53)),"Fragments leaving the shoulder wake"],
    ["concentration",front,[.15,.22,.31].map(u=>locate(hero,hero.total*u)).concat([[1.28,.23,1.00]]),"A dense turn against the fold"]
  ];
  const close=sheet(5,2,280,467,"Seed 863 · Five spatial details",
    "Trajectory population in the top row · fold and trajectories together below");
  for (const [i,[id,base,positions,label]] of details.entries()) {
    const camera=tightCamera(base,positions,id==="release"?1.4:1.55);
    for (const [j,points] of [st31,combined].entries()) {
      const panel=await capture(camera,points,690,1150);
      close.place(panel.canvas,i,j,j===0?label:"Combined");
      await save("detail-"+id+"-"+(j?"combined":"paths")+".png",panel.blob);
    }
  }
  await save("close-ups.png",await png(close.canvas));

  const depthCamera = tightCamera(rear,details[2][2],1.55);
  const visible = new Float32Array(st31);
  let hiddenInFrame = 0;
  for (let i=0;i<visible.length;i+=10) {
    if (visible[i+9] !== 24) continue;
    const p = visible.subarray(i,i+3), screen=project(p,depthCamera,690,1150);
    if (!screen || screen[0]<0 || screen[0]>690 || screen[1]<0 || screen[1]>1150) continue;
    if (baseline.index.hits(depthCamera.eye,p).some(hit=>hit.t<.998)) {
      visible[i+8]=0;
      hiddenInFrame++;
    }
  }
  const occlusion = sheet(2,1,435,725,"Seed 863 · Where the opening stream passes out of sight",
    "Rear detail · the right panel hides opening-family dots with a mesh triangle in front");
  const ordinary=await capture(depthCamera,combined,690,1150);
  const tested=await capture(depthCamera,joinPoints(st2,visible),690,1150);
  occlusion.place(ordinary.canvas,0,0,"Standard point render");
  occlusion.place(tested.canvas,1,0,"Triangle visibility diagnostic · "+hiddenInFrame+" masked dots");
  await save("depth-occlusion.png",await png(occlusion.canvas));

  const fixed=sheet(6,2,195,325,"Seed 863 · Fixed-population orbit","The same point buffer across 360°");
  const reference=reviewCamera(scene,"three-quarter");
  const referenceHash=await hash(await (await capture(reference,combined)).blob.arrayBuffer());
  for (let i=0;i<72;i++) {
    if (i%6===0) status("Rendering orbit "+i+" / 72");
    const panel=await capture(orbitCamera(scene,i/72),combined,360,600);
    if (i%6===0) fixed.place(panel.canvas,(i/6)%6,Math.floor(i/36),i*5+"°");
    await save("orbit/"+String(i).padStart(3,"0")+".png",panel.blob);
  }
  await save("orbit-sheet.png",await png(fixed.canvas));
  status("Checking baseline hashes and deterministic reproduction");
  const current=await hashes(scene,baseline,agents);
  const baselineMatches=Object.keys(archive).every(k=>archive[k]===current[k]);
  const freshScene=generateScene(863,"interwoven"), freshBaseline=buildFlow(freshScene);
  const freshFlow=developFlow(freshScene,freshBaseline), freshSampling=makeSampler(freshFlow);
  const reproducibility = await Promise.all(densities.map(async n=>{
    const firstHash=await hash(streamPoints(samples.get(n)));
    return {count:n, pointsHash:firstHash, equal:firstHash===await hash(streamPoints(freshSampling(n,863)))};
  }));
  const pathsHash=await hash(arcs(developed));
  const pathsRepeat=pathsHash===await hash(arcs(freshFlow));
  const sameCameraPNG=referenceHash===await hash(await (await capture(reference,combined)).blob.arrayBuffer());
  const metrics={
    seed:863,selectedDensity:choice,orbitFrames:72,stage2Points:st2.length/10,stage3Points:st3.length/10,
    originalPathCount:baseline.paths.length,baselineBefore:archive,baselineAfter:current,baselineMatches,
    pathsHash,pathsRepeat,knownParentTraces:2,hiddenInRearDetail:hiddenInFrame,sameCameraPNG,densities:reproducibility,
    measurements:densities.map(n=>({particles:n,families:densityStats(samples.get(n),developed)})),
    families:developed.families.map(g=>({family:g.name,rejectedAttempts:g.rejections,paths:g.paths.map(p=>({
      id:p.id,kind:p.kind,guide:p.guide, inheritedTangent:p.inheritedTangent,audit:p.audit,rearParentPass:p.depth
    }))}))
  };
  await save("metrics.json",JSON.stringify(metrics,null,2));
  if (!baselineMatches || !pathsRepeat || !sameCameraPNG || reproducibility.some(test=>!test.equal)) {
    throw new Error("Stage 3.1 failed a baseline or deterministic reproduction check.");
  }
}
