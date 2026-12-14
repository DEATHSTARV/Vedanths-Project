import {rng} from "../../../press/pen.js";
import {clamp,dot,length,smooth,sub,unit} from "../../spatial-particle-prototype/src/math.js";
import {locate} from "./trajectories.js";
import {reviewCamera} from "./review.js";
import {depthBias} from "./mesh-depth-renderer.js";

export const reviewViews=["front","side","three-quarter"];
export const bins=120;
const bell=(x,mean,width)=>Math.exp(-((x-mean)**2)/(width*width));

export function region(path,s){
  if(path.kind==="after-opening") return "downstream branch";
  if(path.stream===1) return s<.22?"launch":s>.72?"outer release":"body / return";
  const delta=s*path.total-path.audit.openings[0].distance;
  return delta<-.19?"approach":delta<=.19?"throat":"emergence";
}
export function clearRay(index,camera,p){
  const z=dot(sub(camera.eye,p),camera.direction);
  return !index.hits(camera.eye,p).some(h=>(1-h.t)*z>depthBias);
}

function fields(path, cameras,index,focus,seed){
  const random=rng("34a-density:"+seed+":"+path.id);
  const notch=random.range(.56,.88), phase=random.range(0,6.28);
  const launch=index.clearance(path.points[0]);
  const nearLaunch=1-smooth(.080,.36,launch);
  const priority=random.range(.69,1.25);
  const branch=path.kind==="after-opening", fragment=path.kind==="fragment";
  const key=path.audit.openings[0]?.distance;
  const output=[];
  for(let i=0;i<bins;i++){
    const u=(i+.5)/bins, distance=u*path.total, p=locate(path,distance);
    const a=unit(sub(p,locate(path,Math.max(0,distance-.048))));
    const b=unit(sub(locate(path,Math.min(path.total,distance+.048)),p));
    const turn=clamp((1-dot(a,b))*10);
    const surface=index.clearance(p);
    const proximity=1-smooth(.10,.36,surface);
    const aroundFocus=1-smooth(.33,1.05,length(sub(p,focus)));
    const availability=cameras.reduce((n,cam)=>n+Number(clearRay(index,cam,p)),0)/cameras.length;
    let weight;
    if(path.stream===0){
      if(branch){
        weight=(.34+1.5*bell(u,.43,.23)+.52*aroundFocus)*(.55+.45*availability);
      }else{
        const delta=distance-key;
        const lead=.66*bell(delta,-.46,.26)*(path.kind==="guide" ? .47 : priority);
        const throat=.44*bell(delta,-.03,.19)*priority;
        const emerge=1.38*bell(delta,.39+priority*.24,.40)+.37*bell(delta,1.08,.33);
        weight=(.23+lead+throat+emerge+.24*turn)*(.31+.69*availability);
        if(delta<-.77)weight*=.55;
      }
    }else if(path.kind==="return"){
      weight=(.35+.62*bell(u,.34,.25)+1.17*proximity+.34*nearLaunch*bell(u,.17,.15)+.30*turn)
        *(.65+.35*availability);
    }else{
      const inward=.77*proximity+.64*nearLaunch*bell(u,.14,.13)+.42*aroundFocus;
      weight=(.23+inward+.36*bell(u,.35,.21)+.31*turn)*(.60+.40*availability);
      if(path.kind==="return-sweep")weight*=1-.63*smooth(.49,.98,u);
      if(fragment)weight*=.42+.58*smooth(-.65,.70,Math.cos(43*u+phase));
    }
    const smoothBreak=1-.63*bell(u,notch,.044);
    const tail=1-(branch||fragment ? .82 : .60)*smooth(.66,1,u);
    const inlet=.22+.78*smooth(0,.09,u);
    output.push(Math.max(.02,weight*smoothBreak*tail*inlet*(.84+.16*Math.cos(25*u+phase))));
  }
  const mean=output.reduce((n,x)=>n+x,0)/bins;
  const weights=output.map(w=>Math.min(w,mean*2.65));
  return {weights,launch,priority,mean:weights.reduce((n,w)=>n+w,0)/bins};
}

const quotas={
  guide:.76,transit:.90,"after-opening":1.64,shoulder:.82,return:1.29,"return-sweep":.73,fragment:.49
};

function assign(entries,total){
  let remaining=total-entries.reduce((n,p)=>n+p.count,0);
  while(remaining>0){
    const active=entries.filter(p=>p.count<p.cap);
    if(!active.length)throw new Error("Path capacities cannot hold the fixed population.");
    const mass=active.reduce((n,p)=>n+p.weight,0), tranche=remaining;
    for(const p of active){
      const desired=tranche*p.weight/mass;
      const grant=Math.min(p.cap-p.count,Math.floor(desired));
      p.count+=grant;remaining-=grant;p.remainder=desired-Math.floor(desired);
    }
    for(const p of active.sort((a,b)=>b.remainder-a.remainder)){
      if(!remaining)break;
      if(p.count<p.cap){p.count++;remaining--;}
    }
  }
}

function distributeMaterials(entries,seed){
  const donors=[];
  for(const entry of entries){
    const initial=entry.old;
    const keep=Math.min(initial.length,entry.count), retained=new Set();
    for(let i=0;i<keep;i++)retained.add(Math.floor((i+.5)*initial.length/keep));
    entry.materials=initial.filter((a,i)=>retained.has(i));
    donors.push(...initial.filter((a,i)=>!retained.has(i)));
  }
  const rngForMaterials=rng("34a-materials:"+seed);
  for(let i=donors.length-1;i>0;i--){
    const j=rngForMaterials.int(0,i);
    [donors[i],donors[j]]=[donors[j],donors[i]];
  }
  for(const entry of entries)while(entry.materials.length<entry.count)entry.materials.push(donors.pop());
  if(donors.length)throw new Error("Unused dot materials.");
}

export function redistribute(scene, flow, index, baseline, seed){
  const focus=flow.aperture.transit.p;
  const cameras=reviewViews.map(view=>reviewCamera(scene,view));
  const results=[], allocations=[];
  const initialByPath=Map.groupBy(baseline,a=>a.path);
  for(const family of flow.families){
    const entries=family.paths.map(path=>{
      const old=initialByPath.get(path)??[], shape=fields(path,cameras,index,focus,seed);
      const branch=path.kind==="after-opening", guide=path.kind==="guide";
      const role=quotas[path.kind]*(path.side ? 1.38 : 1), nearest=1-smooth(.08,.38,shape.launch);
      const floor=branch?Math.round(20+7*shape.priority):4;
      const cap=Math.max(floor,Math.ceil(path.total*(branch?87:guide?77:112)));
      const roleFocus=path.stream===1?(path.kind==="return"?1+.55*nearest:.91+.20*nearest):1;
      const weight=shape.mean*path.total*role*shape.priority*roleFocus;
      return {path,old,shape,role,weight,count:floor,cap};
    });
    const total=baseline.filter(a=>a.path.stream===family.id).length;
    assign(entries,total);
    distributeMaterials(entries,seed+":"+family.id);
    for(const entry of entries){
      const {path,old,shape,count,materials}=entry;
      const random=rng("34a-arclength:"+seed+":"+path.id);
      const cdf=shape.weights.reduce((a,n)=>(a.push(a.at(-1)+n),a),[0]);
      const density=Array(20).fill(0), original=Array(20).fill(0), regions={}, oldRegions={};
      for(const a of old){
        original[Math.floor(a.s*20)]++;
        const zone=region(path,a.s);oldRegions[zone]=(oldRegions[zone]??0)+1;
      }
      for(let i=0,k=0;i<count;i++){
        const draw=(i+random.range(.08,.92))/count*cdf.at(-1);
        while(cdf[k+1]<draw)k++;
        const s=(k+(draw-cdf[k])/(cdf[k+1]-cdf[k]))/bins;
        const zone=region(path,s);
        density[Math.floor(s*20)]++;
        regions[zone]=(regions[zone]??0)+1;
        results.push({...materials[i],path,s});
      }
      allocations.push({id:path.id,family:family.name,behaviour:path.kind,arcLength:path.total,
        baseline:old.length,revised:count,weight:entry.weight,roleWeight:entry.role,originClearance:shape.launch,
        densityCap:entry.cap,baselineRegions:oldRegions,revisedRegions:regions,
        startDots:density.slice(0,4).reduce((n,x)=>n+x,0),endDots:density.slice(-4).reduce((n,x)=>n+x,0),
        baselineArcBins:original,revisedArcBins:density,samplingCurve:shape.weights});
    }
  }
  return {agents:results,allocations,focus};
}
