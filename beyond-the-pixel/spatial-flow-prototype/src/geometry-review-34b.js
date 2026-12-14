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

const width=900,height=1500;
const baselineHashes={
  mesh:"953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
  fold:"bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d",
  routes:"31fbd0394918f6645a2a2c31ed89998ed2505b4910673bd0ae97478eae2a5f7b",
  stage32:"f5ba3bfce1727034190bf687c82312630a167f320b71c18e6d2b9ed768680665",
  stage34a:"b732097b2b2db4bab9137a788841fbbb85176da6b8fb73de38d881e9188a37a8"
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
  const result=await fetch("/save-34b/"+name,{method:"POST",body:value});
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

async function run(){
  const canvas=byId("artwork"),gl=canvas.getContext("webgl2",{antialias:true});
  if(!gl)throw new Error("WebGL2 is required for the proof.");
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  const scene=generateScene(863,"interwoven"),base=buildFlow(scene),flow=integrateFlow(scene,base);
  const original=makeSampler(flow)(6000,863), agents=redistribute(scene,flow,base.index,original,863).agents;
  const b0=streamPoints(original), b1=streamPoints(agents), geometry=geometryTest(scene,base,flow,agents,b1);
  const b2=relocateDots(agents,b1,geometry);
  const combined=[b0,b1,b2].map(p=>join(scene.points,p));
  const isolate=(ids,i)=>extract(agents,i===0?b1:b2,ids);
  const renderer=createMeshDepthRenderer(gl,scene);
  const layer=byId("layer"), view=byId("view");
  function draw(){
    const selection=Number(layer.value), points=selection<3?combined[selection]:
      isolate(selection===3?geometry.exits:geometry.returns,1);
    renderer.upload(points);renderer.setCamera(reviewCamera(scene,view.value),selection<3);
    renderer.draw(width,height);
  }
  view.onchange=layer.onchange=draw;draw();
  status("Seed 863 · geometry and materials fixed across cameras");
  document.documentElement.dataset.result="ready";
  if(!new URLSearchParams(location.search).has("export"))return;

  async function capture(camera,points,depth){
    renderer.upload(points);renderer.setCamera(camera,depth);
    return exportPNG(gl,renderer,width,height);
  }
  const sheet=board(3,3,330,550,"Seed 863 · Geometry and attachment test",
    "Stage 3.2, 3.4A and 3.4B · matched mesh-depth cameras and the same 6,000-dot budget");
  const isolated=board(4,3,274,457,"Seed 863 · Changed routes only",
    "Only the two redirected exits and three shoulder returns · point-only route isolation");
  const visibility={},changed=[...geometry.newById.keys()];
  for(const [j,name] of reviewViews.entries()){
    status("Exporting "+name+" proof views");
    const camera=reviewCamera(scene,name);
    for(const [i,stage] of ["32","34a","34b"].entries()){
      const result=await capture(camera,combined[i],true);
      sheet.place(result.canvas,i,j,name+" · "+["3.2","3.4A","3.4B"][i]+" mesh depth");
      await save(name+"-"+stage+"-mesh-depth.png",result.blob);
    }
    for(const [i,[group,paths]] of [["exits",geometry.exits],["shoulder",geometry.returns]].entries()){
      for(const k of [0,1]){
        const result=await capture(camera,isolate(paths,k),false);
        isolated.place(result.canvas,2*i+k,j,name+" · "+group+" · "+(k?"3.4B":"3.4A"));
        await save(name+"-"+group+"-"+(k?"34b":"34a")+".png",result.blob);
      }
    }
    visibility[name]={
      baseline32:compareVisibility(renderer,base.index,camera,original,b0,changed),
      baseline34a:compareVisibility(renderer,base.index,camera,agents,b1,changed),
      revised34b:compareVisibility(renderer,base.index,camera,agents,b2,changed)
    };
  }
  await save("full-comparison.png",await png(sheet.canvas));
  await save("isolated-comparison.png",await png(isolated.canvas));

  const exits=geometry.exits.flatMap(p=>[p.visibility[1].first.p,p.points.at(-1)]);
  const shoulders=geometry.returns.flatMap(p=>[p.points[0],locate(p,p.total*.44),p.points.at(-1)]);
  const close=board(2,2,410,683,"Seed 863 · Same-scale geometry details",
    "Each pair shares framing, point materials and mesh depth. Highlighted regions are camera crops.");
  const closeGroups=[
    ["side-exits",geometry.exits,tightCamera(reviewCamera(scene,"side"),[...exits,[-.65,-.54,1.3]],1.65)],
    ["shoulder-roots",geometry.returns,tightCamera(reviewCamera(scene,"three-quarter"),shoulders,1.63)]
  ];
  for(const [j,[name,paths,camera]] of closeGroups.entries())for(const i of [0,1]){
    const points=join(scene.points,isolate(paths,i)), result=await capture(camera,points,true);
    close.place(result.canvas,i,j,name.replace("-"," ")+" · "+(i?"3.4B":"3.4A"));
    await save("close-"+name+"-"+(i?"34b":"34a")+".png",result.blob);
  }
  await save("close-comparison.png",await png(close.canvas));

  status("Verifying path, point and camera hashes");
  const current={
    mesh:await hash(new Float64Array(scene.faces.flatMap(f=>[f.patch.id,...f.vertices.flatMap(v=>v.p)]))),
    fold:await hash(scene.points),routes:await hash(pathData(flow.paths)),stage32:await hash(b0),stage34a:await hash(b1),
    stage34b:await hash(b2),revisedRoutes:await hash(pathData(geometry.paths))
  };
  const repeat=geometryTest(scene,base,flow,agents,b1);
  const first=await capture(reviewCamera(scene,"three-quarter"),combined[2],true);
  await capture(reviewCamera(scene,"side"),combined[2],true);
  const same=await capture(reviewCamera(scene,"three-quarter"),combined[2],true);
  const untouchedIndices=agents.flatMap((a,i)=>geometry.newById.has(a.path.id)?[]:[i]);
  const pairedCrossings=flow.paths.filter(p=>p.audit.openings.length).map(p=>{
    const q=geometry.newById.get(p.id)??p;
    const o=p.audit.openings[0],n=q.audit.openings[0];
    return {id:p.id,position:o.p,uv:o.uv,unchanged:JSON.stringify(o)===JSON.stringify(n)};
  });
  const checks={
    archivedControls:Object.entries(baselineHashes).every(([key,value])=>current[key]===value),
    sameMaterialsAndPacking:materialsEqual(b1,b2),
    uneditedPaths:geometry.paths.filter(p=>!p.change).every(p=>flow.paths.includes(p)),
    uneditedDots:untouchedIndices.every(i=>b1.slice(i*10,i*10+3).every((x,k)=>x===b2[i*10+k])),
    crossings:pairedCrossings.length===13&&pairedCrossings.every(p=>p.unchanged),
    deterministicPaths:current.revisedRoutes===await hash(pathData(repeat.paths)),
    deterministicDots:current.stage34b===await hash(relocateDots(agents,b1,repeat)),
    cameraRepeat:await hash(await first.blob.arrayBuffer())===await hash(await same.blob.arrayBuffer())
  };
  const routeDetails=changed.map(id=>{
    const old=flow.paths.find(p=>p.id===id),next=geometry.newById.get(id);
    return {id,role:next.change.kind,dots:agents.filter(a=>a.path.id===id).length,
      oldLength:old.total,newLength:next.total,oldMinimumClearance:old.audit.lowerClearance,minimumClearance:next.audit.lowerClearance,
      collisions:next.audit.collisions,oldRootClearance:base.index.clearance(old.points[0]),oldReturnClearance:base.index.clearance(old.points.at(-1)),
      change:next.change,visibility:next.visibility,visibilityByView:Object.fromEntries(reviewViews.map(v=>[
        v,{baseline:visibility[v].baseline34a.paths[id],revised:visibility[v].revised34b.paths[id]}
      ]))};
  });
  const tail=geometry.exits.map(p=>p.points.slice(p.distances.findIndex(d=>d>=p.visibility[1].first.s)).filter((_,i)=>i%10===0));
  const separation={tailEndWorld:rowDistance(geometry.exits[0].points.at(-1),geometry.exits[1].points.at(-1)),
    firstVisibleWorld:rowDistance(...geometry.exits.map(p=>p.visibility[1].first.p)),
    nearestVisibleTailWorld:Math.min(...tail[0].map(p=>nearest(p,tail[1]))),
    tailEndSidePixels:rowDistance(...geometry.exits.map(p=>p.visibility[1].end))};
  await save("route-report.json",JSON.stringify({seed:863,dotCount:agents.length, familyCounts:[2655,3345],surfacePointCount:scene.points.length/10,
    pathsChanged:changed,pathsUnchanged:flow.paths.length-changed.length,dotsUnchanged:untouchedIndices.length,
    visibility,separation,routeDetails,pairedCrossings,checks,current,depthBias,
    emergenceDefinition:"Same assigned dots whose Stage 3.4A parent-route station is more than 0.19 world units after its verified crossing. Excludes downstream branches."
  },null,2));
  if(!Object.values(checks).every(Boolean))throw new Error("A geometry experiment control failed.");
  status("Stage 3.4B proofs and validation saved");
  document.documentElement.dataset.result="saved";draw();
}
try{await run();}catch(error){status(error.message);document.documentElement.dataset.result="error";console.error(error);}
