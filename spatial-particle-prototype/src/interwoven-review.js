import { png } from "../../pixel-prototype/export.js";
import { cameraFor, project } from "./camera.js";
import { diagnostic } from "./diagnostics.js";
import { interwovenAudit, depthRaster, rowsOf } from "./interwoven-audit.js";
import { add, dot, mul, sub } from "./math.js";

const views=["front","side","three-quarter","rear","top","bottom"];
const colors=["#71d3ff","#f7a968","#cce989"];
const orbitCount=60;
const nextFrame=()=> new Promise(resolve=>requestAnimationFrame(resolve));

function canvas(w,h){
  const c=document.createElement("canvas");
  c.width=w;c.height=h;
  return c;
}

function sheet(title,columns,rows,w,h,description=""){
  const gap=12,top=description?89:68,step=h+38;
  const c=canvas(columns*(w+gap)+gap,top+step*rows);
  const ctx=c.getContext("2d");
  ctx.fillStyle="#0d1722";ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle="#e3eefb";ctx.font="bold 22px system-ui";ctx.fillText(title,gap,29);
  ctx.fillStyle="#b5cadd";ctx.font="13px system-ui";ctx.fillText(description,gap,54);
  return { c, insert(image,x,y,label){
    const left=gap+x*(w+gap),upper=top+y*step;
    ctx.drawImage(image,left,upper,w,h);
    ctx.fillStyle="#d1e0ef";ctx.font="13px system-ui";ctx.fillText(label,left,upper-9);
  }};
}
async function save(name,blob){
  const response=await fetch("/save-interwoven/"+name,{method:"POST",body:blob});
  if(!response.ok)throw new Error("Start the server with --proofs to save the interwoven review.");
}
async function hash(data){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",data));
  return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
}
function frame(before,after){
  const low=before.low.map((n,i)=>Math.min(n,after.low[i]));
  const high=before.high.map((n,i)=>Math.max(n,after.high[i]));
  return {plan:before.plan,low,high,target:mul(add(low,high),.5),framing:[...before.framing,...after.framing]};
}
function fixedCamera(model,yaw,elevation,distance,target=model.target){
  const cam=cameraFor({...model,target},yaw,elevation);
  return {...cam,distance,eye:add(target,mul(cam.direction,distance))};
}
function depthPanel(scene,camera){
  const w=180,h=300, c=canvas(w,h), ctx=c.getContext("2d");
  const {parent,extension,stats}=depthRaster(scene,camera,w,h);
  const out=ctx.createImageData(w,h);
  for(let i=0;i<parent.length;i++){
    const p=parent[i],e=extension[i], hasP=Number.isFinite(p),hasE=Number.isFinite(e);
    let rgb=[7,13,21];
    if(hasP&&hasE) rgb=e<p?[247,155,76]:[78,184,242];
    else if(hasP)rgb=[34,54,76];
    else if(hasE)rgb=[129,126,126];
    out.data.set([...rgb,255],i*4);
  }
  ctx.putImageData(out,0,0);
  // These compact markers locate the two known parent self-intersection traces.
  for(const p of [[.203,-.794,.609],[.203,-.808,.600]]){
    const q=project(p,camera,w,h);
    if(!q)continue;
    ctx.strokeStyle="#ff5977";ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(q[0],q[1],3,0,2*Math.PI);ctx.stroke();
  }
  return {c,stats};
}
function profiles(before,after){
  const w=1150,h=684,c=canvas(w,h),ctx=c.getContext("2d");
  ctx.fillStyle="#0d1722";ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#e5effd";ctx.font="bold 23px system-ui";
  ctx.fillText("Seed 863 · Matched longitudinal profiles",15,32);
  ctx.font="14px system-ui";
  ["Shoulder A","Middle","Shoulder B"].forEach((name,i)=>{
    ctx.fillStyle=colors[i];ctx.fillText(name,15+i*135,60);
  });
  const source=[before,after].map(scene=>rowsOf(scene.meshes[scene.joint.extensionId]));
  const o=after.joint.center, axes=[
    [[1,0,0],[0,1,0],"XY · front plane"],
    [[0,0,-1],[0,1,0],"ZY · side plane"],
    [[1,0,0],[0,0,-1],"XZ · top plane"]
  ];
  for(const [i,[side,up,label]] of axes.entries()){
    const positions=source.flatMap(rows=>[...rows.values()].flatMap(row=>[row[1],row[5],row[8]]));
    const X=positions.map(p=>dot(sub(p,o),side)),Y=positions.map(p=>dot(sub(p,o),up));
    const xmin=Math.min(...X),ymin=Math.min(...Y), xmax=Math.max(...X),ymax=Math.max(...Y);
    const scale=Math.min(313/(xmax-xmin),234/(ymax-ymin));
    for(const [r,rows] of source.entries()){
      const x=15+i*377,y=99+r*275;
      ctx.fillStyle="#080f17";ctx.fillRect(x,y,362,247);
      ctx.fillStyle="#d1e0ef";ctx.fillText((r?"After":"Before")+" · "+label,x,y-9);
      for(const [k,column] of [1,5,8].entries()){
        ctx.strokeStyle=colors[k];ctx.lineWidth=2;
        ctx.beginPath();
        for(const [j,p] of [...rows.values()].map(row=>row[column]).entries()){
          const px=x+16+(dot(sub(p,o),side)-xmin)*scale,py=y+237-(dot(sub(p,o),up)-ymin)*scale;
          if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
        }
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle="#a8bfd6";
  ctx.fillText("Each column uses the same axes and scale before and after. Curves follow actual vertices on the three material lanes.",15,655);
  return c;
}

export async function reviewInterwoven(load,capture,progress){
  const before=load(863,"folded"), after=load(863,"interwoven"), common=frame(before,after);
  const raw=[
    ...Array.from({length:orbitCount},(_,i)=>[i*2*Math.PI/orbitCount,.16]),
    [0,0],[Math.PI/2,0],[before.plan.azimuth+.56,before.plan.elevation+.11],
    [Math.PI,0],[0,Math.PI/2-.001],[0,-Math.PI/2+.001]
  ];
  const distance=Math.max(...raw.map(([yaw,elev])=>cameraFor(common,yaw,elev).distance));
  const set=Object.fromEntries(views.map((view,i)=>[view,fixedCamera(common,...raw[orbitCount+i],distance)]));
  const focus=[.50,-.24,.95],detail=fixedCamera(common,1.17,.29,3.45,focus);
  const pointSheet=sheet("Seed 863 · Interwoven extension · Point-only comparison",7,2,191,318,
    "Matched cameras and scale. Each row uses one fixed 62,000-point scene.");
  const isoSheet=sheet("Seed 863 · Surface isolation",2,2,302,503);
  const depthSheet=sheet("Seed 863 · Parent / extension depth",6,2,180,300,
    "Blue overlap: parent nearer. Orange overlap: extension nearer. Grey: extension alone. Pink rings: pre-existing parent traces.");
  const geometry=sheet("Seed 863 · Normal and curvature close-ups",4,2,261,435,
    "Normal directions encoded as RGB. Amber curvature marks larger measured adjacent-face turns.");
  const orbit=sheet("Seed 863 · Matched 360-degree orbit (30-degree samples)",12,2,108,180,
    "Camera moves around static geometry. Full turn is included in the paired video.");
  const rows=[];
  for(const [row,name] of ["before","after"].entries()){
    const label=row?"After":"Before", version=row?"interwoven":"folded";
    progress(label+" · checking geometry");
    await nextFrame();
    const scene=load(863,version);
    const audit=interwovenAudit(scene), pointsHash=await hash(scene.points);
    const snapshot=s=>new Float64Array(s.faces.flatMap(face=>[face.patch.id,...face.vertices.flatMap(v=>v.p)]));
    const geometryHash=await hash(snapshot(scene));
    if(!audit.continuous||audit.sharedEdges!==9||audit.connectedExtensionFaces!==audit.extensionFaces||
      audit.windingIssues||audit.duplicateFaces||audit.nonManifoldEdges||audit.degenerate||audit.intersections.length||
      (row&&!audit.portal.hits.some(hit=>hit.column===5))) throw new Error("The interwoven mesh failed its integrity or aperture check.");
    const depthViews={};
    let pngHash;
    for(const [i,view] of [...views,"fold-detail"].entries()){
      const camera=set[view]??detail;
      const output=await capture(camera);
      pointSheet.insert(output.canvas,i,row,label+" · "+view.replaceAll("-"," "));
      await save(name+"/"+view+".png",output.blob);
      if(view==="three-quarter")pngHash=await hash(await output.blob.arrayBuffer());
      if(i<views.length){
        const depth=depthPanel(scene,camera);
        depthViews[view]=depth.stats;
        depthSheet.insert(depth.c,i,row,label+" · "+view+" · "+(100*depth.stats.overlapFraction).toFixed(1)+"%");
      }
    }
    for(const [i,[nameOfPatch,id]] of [["parent",scene.joint.parentId],["extension",scene.joint.extensionId]].entries()){
      const camera=set["three-quarter"], output=await capture(camera,0,id);
      isoSheet.insert(output.canvas,i,row,label+" · "+nameOfPatch);
      await save(name+"/"+nameOfPatch+"-only.png",output.blob);
      for(const [j,mode] of ["normals","curvature"].entries()){
        const image=diagnostic(scene,detail,mode,canvas(261,435),id);
        geometry.insert(image,i*2+j,row,label+" · "+nameOfPatch+" "+mode);
      }
    }
    for(let i=0;i<orbitCount;i++){
      if(i%10===0){progress(label+" · orbit "+i+"/"+orbitCount);await nextFrame();}
      const view=fixedCamera(common,...raw[i],distance);
      const image=await capture(view,0,-1,360,600);
      if(i%5===0)orbit.insert(image.canvas,i/5,row,label+" "+i*6+"°");
      await save("orbit-"+name+"/"+String(i).padStart(3,"0")+".png",image.blob);
    }
    const repeat=await capture(set["three-quarter"]);
    rows.push({version,geometryHash,pointsHash,pointCount:scene.points.length/10,audit,depthViews,
      geometryStable:geometryHash===await hash(snapshot(scene)),pointsStable:pointsHash===await hash(scene.points),
      pngHash,cameraRepeat:pngHash===await hash(await repeat.blob.arrayBuffer())});
  }
  for(const [name,result] of [
    ["point-comparison",pointSheet.c],["depth",depthSheet.c],["isolation",isoSheet.c],
    ["normals-curvature",geometry.c],["profiles",profiles(before,after)],["orbit-sheet",orbit.c]
  ])await save(name+".png",await png(result));
  await save("metrics.json",JSON.stringify({seed:863,cameraDistance:distance,orbitCount:60,
    frozenParent:{selfCrossingTraces:2,trianglePairs:9,sharedEdges:9},
    disclaimer:"Aperture hits use a virtual cap inside the original opening; depth views count the audited pair only.",
    rows},null,2));
  progress("Seed 863 interwoven proof set saved");
}
