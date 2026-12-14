import {rng} from "../../../press/pen.js";
import {add,clamp,dot,length,mix,mul,smooth,sub,unit} from "../../spatial-particle-prototype/src/math.js";
import {project} from "../../spatial-particle-prototype/src/camera.js";
import {reviewCamera} from "./review.js";
import {locate,route,spline,auditPath} from "./trajectories.js";
import {arcToRevised} from "./geometry-34b.js";
import {clearRay} from "./density-34a.js";

const views=["front","side","three-quarter"];
const distance=(a,b)=>length(sub(a,b));

function stations(path,index,cameras){
  const bins=100, counts=[0,0,0], closing=[0,0,0];
  for(let i=0;i<=bins;i++){
    const u=i/bins,p=locate(path,path.total*u);
    if(index.clearance(p)>=.20)continue;
    for(const [j,camera] of cameras.entries())if(clearRay(index,camera,p)){
      counts[j]++;
      if(u>=.61)closing[j]++;
    }
  }
  return {counts,closing};
}

function shapeReturn(old,index,cameras){
  const random=rng("34c-tuck:"+old.id), start=old.change.root.p,end=old.change.end.p;
  const endDirection=unit(sub(end,locate(old,old.total-.024)));
  const startDirection=unit(sub(locate(old,.024),start));
  const before=stations(old,index,cameras);
  const best=[];
  for(let trial=0;trial<160&&best.length<20;trial++){
    const contraction=random.range(.08,.35), lead=random.range(.10,.27);
    const terminal=add(add(end,mul(endDirection,-lead)),mul(old.change.end.normal,random.range(.018,.075)));
    const approach=add(add(end,mul(endDirection,-lead*.40)),mul(old.change.end.normal,.008));
    const hinge=mix(locate(old,old.total*.71),terminal,random.range(.10,.52));
    const shape=[.17,.35,.53].map(u=>mix(locate(old,old.total*u),mix(start,end,u),contraction));
    const takeoff=add(add(start,mul(startDirection,.078)),mul(old.change.root.normal,random.range(.003,.025)));
    const points=spline([start,add(start,mul(startDirection,.028)),takeoff,...shape,hinge,terminal,approach,
      add(end,mul(endDirection,-.026)),end]);
    if(points.some((p,i)=>i%5===0&&i>0&&index.hits(points[i-5],p).length))continue;
    const path={...old,...route(old.id,old.family,points,0,old.gain,old.speed)};
    const audit=auditPath(path,index,null);
    if(audit.collisions.length||audit.lowerClearance<.012||path.total<old.total*.76)continue;
    const after=stations(path,index,cameras);
    const startTangent=dot(unit(sub(points[1],start)),old.change.root.normal);
    const returnTangent=dot(unit(sub(end,points.at(-2))),old.change.end.normal);
    if(Math.abs(startTangent)>.08||Math.abs(returnTangent)>.08||after.closing[2]<before.closing[2]||
      after.closing[1]<before.closing[1])continue;
    const gain=after.closing.reduce((n,a,j)=>n+a-before.closing[j],0);
    const score=gain+.25*after.counts.reduce((n,a)=>n+a,0)-.7*Math.abs(path.total-old.total);
    best.push({...path,audit,tuck:{before,after,startTangent,returnTangent,rootClearance:index.clearance(start),
      returnClearance:index.clearance(end)},score});
  }
  return best.sort((a,b)=>b.score-a.score)[0]??old;
}

function allocateEmergence(path,index,points,agents,baseline,cameras){
  const edge=path.visibility[1].first.s;
  const start=path.audit.openings[0].distance+.205, side=cameras[1];
  const random=rng("34c-emergence:"+path.id);
  const owned=agents.flatMap((a,i)=>{
    if(a.path.id!==path.id)return [];
    const d=arcToRevised(path,a.s*a.path.total);
    if(d<start)return [];
    const p=Array.from(baseline.slice(i*10,i*10+3));
    const other=Number(clearRay(index,cameras[0],p))+Number(clearRay(index,cameras[2],p));
    const alreadyVisible=clearRay(index,side,p);
    const nearEntry=d<edge-.30;
    const weight=Number(alreadyVisible)*3.7+other*.85+(nearEntry?.08:.32)+random.range(0,.38);
    return [{i,d,weight,alpha:baseline[i*10+8]}];
  });
  // Reuse dot identities with enough existing opacity, preferably from
  // hidden or overlapping parts of the same exit, without altering ink.
  const keep=owned.filter(d=>d.d>=edge&&clearRay(index,side,Array.from(baseline.slice(d.i*10,d.i*10+3))));
  const donors=owned.filter(d=>!keep.includes(d)&&d.alpha>=.23).sort((a,b)=>a.weight-b.weight);
  const transfer=donors.slice(0,path.id==="passage-6"?52:46);
  const selected=[...keep,...transfer].sort((a,b)=>b.alpha-a.alpha);
  const startSample=Math.max(start,edge-.045), end=path.total-.023;
  const n=selected.length;
  const destinations=Array.from({length:n},(_,i)=>{
    const t=(i+random.range(.12,.90))/n;
    // A denser beginning opens progressively into wider and irregular gaps.
    return startSample+(end-startSample)*(.53*t+.47*t**2.6);
  });
  const exposure=(s)=>{
    const p=locate(path,s), frac=clamp((s-edge)/(end-edge));
    const isVisible=clearRay(index,side,p);
    return (isVisible?1:0)*(1-.66*frac)+random.range(0,.15);
  };
  const order=destinations.map(s=>({s,score:exposure(s)})).sort((a,b)=>b.score-a.score);
  selected.forEach(({i},j)=>points.set(locate(path,order[j].s),i*10));
  return {id:path.id,owned:agents.filter(a=>a.path.id===path.id).length,moved:selected.length,
    movedFromHidden:transfer.length,edge,window:[startSample,end],alphaPreserved:true};
}

function tuckDots(old,path,points,agents,index,cameras){
  const random=rng("34c-return:"+old.id);
  const pool=agents.flatMap((a,i)=>a.path.id===old.id?[{i,s:a.s}]:[]);
  const moved=[];
  for(const [edge,range] of [[0,[.055,.23]],[1,[.72,.96]]]){
    const arc=Array.from({length:90},(_,i)=>range[0]+(range[1]-range[0])*(i+.5)/90);
    const available=arc.filter(u=>{
      const p=locate(path,path.total*u);
      return index.clearance(p)<.17&&cameras.filter(c=>clearRay(index,c,p)).length>=2;
    });
    if(available.length<5)continue;
    const candidates=pool.filter(a=>a.s>.27&&a.s<.67&&!moved.includes(a.i)).map(a=>{
      const p=locate(path,path.total*a.s);
      return {...a,weight:(1-points[10*a.i+8])*.32+
        Number(index.clearance(p)>.16)*.52+random.range(0,.22)};
    }).sort((a,b)=>b.weight-a.weight);
    const count=Math.min(edge?18:12,Math.ceil(available.length/2));
    candidates.slice(0,count).forEach(({i},j)=>{
      const k=Math.min(available.length-1,Math.floor((j+random.range(.13,.88))/count*available.length));
      points.set(locate(path,path.total*available[k]),10*i);
      moved.push(i);
    });
  }
  return moved.length;
}

export function makeLegible(scene,baseline,geometry,agents,before){
  const index=baseline.index, cameras=views.map(v=>reviewCamera(scene,v));
  const points=new Float32Array(before), records=[];
  for(const path of geometry.exits)records.push(allocateEmergence(path,index,points,agents,before,cameras));
  const returns=geometry.returns.map(old=>{
    const path=shapeReturn(old,index,cameras);
    agents.forEach((a,i)=>{if(a.path.id===old.id)points.set(locate(path,a.s*path.total),10*i);});
    records.push({id:path.id,movedToNearSurface:tuckDots(old,path,points,agents,index,cameras),changedGeometry:path!==old});
    return path;
  });
  const map=new Map(returns.map(p=>[p.id,p]));
  return {points,records,returns,paths:geometry.paths.map(p=>map.get(p.id)??p)};
}
