import { rng } from "../../../press/pen.js";
import { add, dot, length, mix, mul, smooth, sub, unit } from "../../spatial-particle-prototype/src/math.js";
import { project } from "../../spatial-particle-prototype/src/camera.js";
import { auditPath, locate, route, spline } from "./trajectories.js";
import { openingCap } from "./spatial.js";
import { corridorRouter } from "./aperture-corridors.js";
import { measureAperture } from "./aperture.js";
import { reviewCamera, views } from "./review.js";

const distance = (a,b) => length(sub(a,b));

function span(path, from, to, step=.12) {
  const n=Math.ceil((to-from)/step);
  return Array.from({length:n+1},(_,i)=>locate(path,from+(to-from)*i/n));
}

function visibility(path, s, index, camera, parentId) {
  let hidden, parent, first;
  for(let d=s+.028;d<path.total;d+=.035){
    const p=locate(path,d), z=project(p,camera,900,1500)?.[2];
    const hits=index.hits(camera.eye,p).filter(hit=>(1-hit.t)*z>.003);
    if(hits.length){
      const item={s:d,p,z,patch:hits[0].patch,depthBehind:(1-hits[0].t)*z};
      if(!hidden && item.depthBehind>.045) hidden=item;
      const wall=hits.find(hit=>hit.patch===parentId && (1-hit.t)*z>.045);
      if(!parent && wall) parent={...item,patch:parentId,depthBehind:(1-wall.t)*z};
    } else if(hidden && d>(parent??hidden).s+.12 && Math.abs(z-(parent??hidden).z)>.075) {
      const visible={s:d,p,z};
      const entry={hidden:parent??hidden,visible,parent:Boolean(parent),depthChange:z-(parent??hidden).z};
      if(parent)return entry;
      first??=entry;
    }
  }
  return first??null;
}

function passage(guide, aperture, cell, r, attempt, lane) {
  const center = aperture.transit.distance;
  const root = r.range(.065,1.15);
  const tighten = r.range(.04,.17);
  const before = r.range(.16,.92);
  const after = r.range(.12,.65);
  const attraction = sub(cell.p, aperture.transit.p);
  const speed = r.range(.79,1.18);
  const place = s => {
    const p = locate(guide,s), d = s-center;
    const influence = 1-smooth(tighten,d < 0 ? before : after,Math.abs(d));
    const line = add(cell.p,mul(cell.direction,d*speed));
    const throat = attempt % 4===0 ? line : mix(add(p,attraction),line,1-smooth(.016,.12,Math.abs(d)));
    const lift = randoid(s,lane,attempt) * smooth(3.81,4.48,s);
    const release = [lift*.37,-lift*(lane%2===0?.69:-.83),lift*(lane%3===0?1.26:.47)];
    return add(mix(p,throat,influence),release);
  };
  const n = Math.ceil((guide.total-root)/.003);
  return Array.from({length:n+1},(_,i)=>place(root+(guide.total-root)*i/n));
}

function randoid(s,lane,attempt){
  return .17*Math.sin(s*3.1+lane*.49+attempt*.70);
}

function linkedPassage(guide,cell,r,attempt,router,lane){
  const from=1.47+attempt%4*.15,to=3.18+attempt%5*.13;
  const lead=locate(guide,from), exit=locate(guide,to);
  const gate=.085+attempt%3*.019;
  const a=add(cell.p,mul(cell.direction,-gate)),b=add(cell.p,mul(cell.direction,gate));
  const approach=router(lead,a), departure=router(b,exit);
  if(!approach||!departure)return null;
  const root=span(guide,r.range(.12,.9),from,.115).slice(0,-1);
  const tail=span(guide,to,guide.total-r.range(.04,.21),.12).slice(1).map((p,i,arr)=>{
    const branch=smooth(0,1,i/Math.max(1,arr.length-1));
    const offset=lane%2===0 ? [.03,-.19,.23] : [-.11,.23,.09];
    return add(p,mul(offset,branch));
  });
  return spline([...root,...approach,cell.p,...departure,...tail]);
}

function shoulderPath(guide, kind, i, r, variant) {
  const start=guide.total*r.range(.035,.59);
  const inherited=span(guide,start,start+.08,.025), origin=inherited.at(-1);
  const tangent=unit(sub(origin,inherited.at(-2)));
  const lead=add(origin,mul(tangent,r.range(.09,.20)));
  const side=i%2 ? 1 : -1, band=r.range(-.24,.24);
  if(kind==="return") {
    return spline([...inherited,lead,
      add(lead,[side*.14,.14,.17+band*.28]),
      [1.19+band,.83+variant*.08,1.38+band],
      [1.00+band,.62+variant*.10,1.34+band],
      [1.06+band,.40+variant*.055,1.13+band*.4]]);
  }
  if(kind==="return-sweep"){
    const ends=[[.47,.25,1.40],[.05,-.09,1.64],[.39,.16,1.89],[.18,-.35,1.60]];
    const end=ends[(i+variant)%ends.length];
    return spline([...inherited,lead,
      [1.34+band*.7,1.20+side*.14,1.52+band*.65],
      [.86+band,1.11+side*.12,1.65+variant*.075+band],
      [.39+band,.68+side*.26,1.77+variant*.085+band],
      add(end,[band*.55,band*.4,band])]);
  }
  if(kind==="fragment"){
    const spread=[r.range(-.26,.19),r.range(-.11,.16),r.range(-.15,.39)];
    return spline([...inherited,lead,add(lead,[side*.09,.085,.09]),add(lead,spread),
      add(add(lead,spread),mul(tangent,r.range(.19,.36)))]);
  }
  return spline([...inherited,lead,
    [1.44+band*.7,1.01+side*.15,1.40+band+variant*.09],
    [1.12+band*.9,1.19+side*.18,1.52+band+variant*.09],
    [.78+band,.96+side*.25,1.40+variant*.11+band],
    [r.range(.44,.89),r.range(.60,1.12),1.38+variant*.10+band]]);
}

export function integrateFlow(scene, baseline, aperture=measureAperture(scene,baseline)) {
  const {index}=baseline, cap=openingCap(scene), main=baseline.paths[0];
  const cameras=Object.fromEntries(views.map(view=>[view,reviewCamera(scene,view)]));
  const parent=scene.joint.parentId, router=corridorRouter(index,cap);
  const families=[{name:"Opening transit",id:0,paths:[],rejections:0},{name:"Upper shoulder",id:1,paths:[],rejections:0}];
  const make=(id,stream,kind,points,r,importance)=>({
    ...route(id,stream,points,0,1,r.range(.31,.68)),stream,kind,importance
  });
  const evidence=(path,audit)=>Object.fromEntries(views.map(view=>[
    view,visibility(path,audit.openings[0].distance,index,cameras[view],parent)
  ]));
  const guideAudit=baseline.audits[0];
  const origin={...main,kind:"guide",stream:0,importance:.76,audit:guideAudit,visibility:evidence(main,guideAudit)};
  families[0].paths.push(origin);
  const accepted=[guideAudit.openings[0].p];
  const rejected={blocked:0,cap:0,clearance:0,visibility:0};
  // Take interior cells in separated parts of the measured passage first.
  // A small second pass deliberately retains a close group beside the guide.
  const candidates=aperture.usable.filter(c=>c.clearance>.014 && Math.abs(c.local[2])<.16);
  const queue=[...candidates];
  for(let i=0;i<64 && accepted.length<13 && queue.length;i++){
    const grouped=accepted.length>=9 || i>=38;
    const ranked=queue.map(c=>{
      const spacing=Math.min(...accepted.map(p=>distance(p,c.p)));
      const central=distance(c.p,aperture.transit.p);
      return {c,spacing,score:grouped ? -central+2*Math.min(.018,spacing)+.3*c.clearance :
        Math.min(spacing,.091)+.46*c.clearance-.23*Math.abs(c.local[2])-.19*central};
    }).filter(item=>grouped ? item.spacing>.010 : item.spacing>.038).sort((a,b)=>b.score-a.score);
    const cell=ranked[0]?.c;
    if(!cell) break;
    queue.splice(queue.indexOf(cell),1);
    for(let attempt=0;attempt<16;attempt++){
      const r=rng("spatial-transit:"+scene.plan.seed+":"+cell.i+":"+cell.j+":"+attempt);
      const points=attempt<9 ? passage(main,aperture,cell,r,attempt,accepted.length) :
        linkedPassage(main,cell,r,attempt-9,router,accepted.length);
      if(!points){families[0].rejections++;continue;}
      const path=make("passage-"+accepted.length,0,"transit",points,r,r.range(.63,1.08));
      const blocked=path.points.some((p,j)=>j>0 && j%5===0 && index.hits(path.points[j-5],p).length>0);
      if(blocked){rejected.blocked++;families[0].rejections++;continue;}
      const crossings=path.points.flatMap((p,j)=>j?cap(path.points[j-1],p):[]);
      if(crossings.length!==1 || distance(crossings[0].p,cell.p)>.026){rejected.cap++;families[0].rejections++;continue;}
      const audit=auditPath(path,index,cap);
      const hit=audit.openings[0];
      if(audit.collisions.length || audit.lowerClearance<.004 || audit.openings.length!==1 || distance(hit.p,cell.p)>.026){
        rejected.clearance++;families[0].rejections++; continue;
      }
      const looks=evidence(path,audit);
      if(!Object.values(looks).some(result=>result?.parent)){
        rejected.visibility++;families[0].rejections++; continue;
      }
      families[0].paths.push({...path,audit,visibility:looks,cell:cell.uv,throat:hit.p});
      accepted.push(hit.p);
      break;
    }
  }

  const through=[...families[0].paths];
  for(let i=0;i<5;i++){
    const trunk=through[1+(i*3)%(through.length-1)]??through[0];
    for(let attempt=0;attempt<12;attempt++){
      const r=rng("aperture-release:"+scene.plan.seed+":"+i+":"+attempt);
      const at=trunk.total*r.range(.78,.94);
      const prefix=span(trunk,at,at+.043,.014);
      const start=prefix.at(-1), tangent=unit(sub(start,prefix.at(-2)));
      const lead=add(start,mul(tangent,r.range(.09,.19)));
      const end=[
        [-1.18,-.96,1.88],[-.98,-1.27,1.6],[-1.41,-.48,1.7],
        [-1.01,-.96,1.43],[-1.09,-.39,1.92]
      ][i];
      const drift=add(mix(lead,end,.45),[r.range(-.14,.12),r.range(-.16,.17),r.range(-.10,.10)]);
      const points=spline([...prefix,lead,drift,end]);
      const path=make("downstream-"+(i+1),0,"after-opening",points,r,.77);
      const audit=auditPath(path,index,null);
      if(audit.collisions.length||audit.lowerClearance<.009)continue;
      const joined={...trunk,
        points:[...trunk.points.filter((_,j)=>trunk.distances[j]<at),...points]};
      const complete=route(path.id,0,joined.points,0,1,path.speed);
      const side=visibility(complete,trunk.audit.openings[0].distance,index,cameras.side,parent);
      families[0].paths.push({...path,audit,joins:trunk.id,side});
      break;
    }
  }

  const shoulder=baseline.paths.find(path=>path.id==="Upper release");
  const old=baseline.audits.find(a=>a.id===shoulder.id);
  families[1].paths.push({...shoulder,kind:"guide",stream:1,importance:1.04,audit:old});
  for(const [kind,count] of [["shoulder",10],["return",7],["return-sweep",12],["fragment",12]]){
    for(let i=0;i<count;i++) for(let attempt=0;attempt<9;attempt++){
      const id=kind+"-"+(i+1);
      const r=rng("spatial-shoulder:"+scene.plan.seed+":"+id+":"+attempt);
      const path=make(id,1,kind,shoulderPath(shoulder,kind,i,r,attempt%4),r,r.range(.65,1.34));
      const audit=auditPath(path,index,null);
      if(audit.collisions.length || audit.lowerClearance<.008){families[1].rejections++;continue;}
      families[1].paths.push({...path,audit});
      break;
    }
  }
  return {aperture,families,rejected,paths:families.flatMap(family=>family.paths)};
}
