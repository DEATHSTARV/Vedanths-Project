import { rng } from "../../press/pen.js";
import { sample } from "../pixel-prototype-phase-3/fields.js";
import { createCoverage } from "./coverage.js";
import { createFilaments } from "./filaments.js";
import { createPlacement } from "./placement.js";

const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const stride=6;
const STRUCTURE=0, CONNECT=1, FRINGE=2, FILAMENT=3;

function birthTable(field,role){
  const result=new Float64Array(field.width*field.height);
  let total=0;
  for(let i=0;i<result.length;i++){
    const j=i*4;
    const density=field.density[j],core=field.density[j+1],edge=field.density[j+2];
    const clearance=field.density[j+3];
    const weight=role===STRUCTURE?density**1.85*(.58+core*.8):
      role===CONNECT?density**1.15*(.45+edge*.9):
      role===FRINGE?edge**1.10+density*.16:edge**2.3;
    result[i]=(total+=weight*clearance);
  }
  return result;
}

export function createPopulation(seed,field,count,aspect){
  const chance=rng("phase5:population:"+seed);
  const arrays=()=>new Float32Array(count);
  const x=arrays(),y=arrays(),vx=arrays(),vy=arrays(),age=arrays(),life=arrays();
  const phase=arrays(),gain=arrays(),energy=arrays(),contact=arrays(),edgeMemory=arrays();
  const state=new Uint8Array(count);
  const stream=new Uint8Array(count);
  const returned=new Uint8Array(count);
  const lag=arrays(),travel=arrays();
  const tables=[STRUCTURE,CONNECT,FRINGE,FILAMENT].map(role=>birthTable(field,role));
  const coreHistogram=new Uint32Array(128);
  for(let i=1;i<field.density.length;i+=4) coreHistogram[Math.floor(clamp(field.density[i])*127)]++;
  let coreQuantile=127, hotspots=0;
  const peakArea=field.width*field.height*.022;
  while(coreQuantile>0 && hotspots<peakArea) hotspots+=coreHistogram[coreQuantile--];
  const peakFloor=Math.max(.29,coreQuantile/127);
  const cols=57,rows=Math.round(cols/aspect);
  const localMembers=new Int32Array(cols*rows);
  const wetness=new Float32Array(cols*rows);
  const priorX=arrays(),priorY=arrays(),priorVX=arrays(),priorVY=arrays();
  const capacity=count*14;
  const deposits=new Float32Array(capacity*stride);
  const depositRoles=new Uint8Array(capacity);
  const born=new Uint16Array(capacity),expires=new Uint16Array(capacity);
  const coverage=createCoverage(aspect);
  const place=createPlacement(seed,aspect);
  let lastInstances,lastRoles;
  let tickNumber=0,depositCount=0;

  function source(role){
    const table=tables[role];
    let lo=0,hi=table.length-1;
    const target=chance.random()*table.at(-1);
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(table[mid]<target) lo=mid+1;
      else hi=mid;
    }
    return [(lo%field.width+chance.random())/field.width,
      (Math.floor(lo/field.width)+chance.random())/field.height];
  }
  const filaments=createFilaments(seed,field,aspect,chance,()=>source(FILAMENT));

  function birth(i,initial=false){
    const selector=chance.random();
    const role=selector<.13?STRUCTURE:selector<.61?CONNECT:selector<.79?FRINGE:FILAMENT;
    if(role===FILAMENT){
      stream[i]=chance.int(0,filaments.lanes.length-1);
      const lane=filaments.lanes[stream[i]];
      lag[i]=chance.range(0,107);
      x[i]=lane.x;y[i]=lane.y;
    }else{
      [x[i],y[i]]=source(role);
      stream[i]=255;
    }
    travel[i]=role===FILAMENT?chance.range(0,.014):0;
    state[i]=role;
    life[i]=role===STRUCTURE?chance.range(91,246):role===FILAMENT?chance.range(46,145):chance.range(52,174);
    age[i]=initial?chance.range(0,life[i]*.58):0;
    vx[i]=vy[i]=contact[i]=0;
    returned[i]=0;
    edgeMemory[i]=0;
    gain[i]=chance.random();
    phase[i]=chance.range(0,Math.PI*2);
    energy[i]=chance.range(.16,.65);
  }
  for(let i=0;i<count;i++) birth(i,true);

  function visibleFootprint(px,py,side,center){
    if(center<.24 || side<4) return center;
    const dx=side/1800,dy=dx*aspect;
    // Do not bridge a protected opening with the edge of a large square.
    return Math.min(center,
      sample(field,px-dx,py-dy,3),sample(field,px+dx,py-dy,3),
      sample(field,px-dx,py+dy,3),sample(field,px+dx,py+dy,3));
  }

  function deposit(i,density,core,clearance){
    const role=state[i],g=gain[i];
    const hotspot=clamp((core-peakFloor)/.16);
    let size,opacity,lifetime;
    if(role===STRUCTURE){
      if(density<.27 || (hotspot<.19 && (core<.17 || g<.66))) return;
      size=10.3+6.5*g+2.1*core;
      opacity=(.15+.43*g**2.25)*(.76+.24*density)+hotspot*.32*g**2;
      lifetime=105+Math.round(g*89);
    }else if(role===CONNECT){
      if(density<.098) return;
      size=Math.min(9.85,4.55+4.8*g+1.51*density);
      opacity=.41+.35*g+hotspot*.27*g;
      lifetime=66+Math.round(density*65);
    }else if(role===FRINGE){
      const dust=g<.24;
      if(density<.07 && (!dust||edgeMemory[i]<.048)) return;
      size=dust?.75+2*g:1.75+2.15*g;
      opacity=dust?.38*clamp(edgeMemory[i]*4.2,.12,.93):
        (.16+.35*g)*clamp((density-.038)*5.8,.26,1);
      lifetime=55+Math.round(g*22);
    }else{
      const lane=filaments.lanes[stream[i]];
      const t=tickNumber-lag[i]-lane.startTick;
      const phase=.5+.5*Math.sin(t*.17+lane.lean);
      const dissolved=clamp((t-lane.span*.62)/(lane.span*.43));
      const arrival=returned[i]!==0 ? clamp((density-.18)*3.4) : 0;
      size=.56+g*g*(.94+phase*1.06)*(1-.72*dissolved)+arrival*(.46+g*1.08);
      opacity=(.36+.53*g)*lane.light*(1-.64*dissolved+arrival*.24)*
        (.69+.31*clamp(density*4.7));
      lifetime=35+Math.round(g*49);
    }
    let px=x[i],py=y[i],tileLight=.5,glint=0;
    if(role<=CONNECT){
      const mark=place(px,py,size,phase[i]);
      px=clamp(mark.x,.0001,.9999);py=clamp(mark.y,.0001,.9999);
      size=mark.size;
      if(role===STRUCTURE && (mark.patch<.38 || mark.grain<.39) && hotspot<.5) return;
      tileLight=clamp(.08+.54*g+.48*mark.grain);
      glint=hotspot*clamp((mark.grain-.48)*3.1)*g;
      opacity=opacity*(.81+.29*tileLight)+glint*.30;
    }
    const supported=visibleFootprint(px,py,size,clearance);
    const gate=role===FILAMENT?clamp((supported-.045)/.56):clamp((supported-.30)/.54);
    if(gate<=0) return;
    if(role===STRUCTURE||role===CONNECT){
      const cell=(py*rows|0)*cols+(px*cols|0);
      wetness[cell]=Math.min(1,wetness[cell]+.068*gate);
    }
    const slot=depositCount++%capacity,a=slot*stride;
    depositRoles[slot]=role;
    deposits[a]=px;deposits[a+1]=py;deposits[a+2]=size;
    const concentration=role===STRUCTURE||role===CONNECT ? hotspot*g**.8 : 0;
    const tileEnergy=role<=CONNECT?(tileLight-.5)*.54+hotspot*.16:0;
    const focal=role===CONNECT && glint>.28 && core>peakFloor+.05;
    deposits[a+3]=focal ? .90+.10*g : clamp(energy[i]+.54*concentration+tileEnergy+glint*.38);
    deposits[a+4]=(focal ? Math.max(.78,clamp(opacity,0,.94)) : clamp(opacity,0,.94))*gate;
    deposits[a+5]=focal ? Math.max(.70,core) : clamp(core+.22*concentration+glint*.19);
    born[slot]=tickNumber;
    expires[slot]=tickNumber+lifetime;
  }

  function advanceFilament(i){
    const lane=filaments.lanes[stream[i]],g=gain[i];
    const clock=tickNumber-lag[i];
    const target=Math.min(tickNumber,clock+(g-.5)*Math.max(0,clock-lane.startTick)*.057);
    const launch=Math.max(1,lane.startTick);
    if(target<launch || returned[i]===2) return;
    const stop=lane.stopAt;
    const step=Math.min(target,stop),index=Math.floor(step),fraction=step-index;
    const j=index*4,k=Math.min(index+1,tickNumber)*4;
    const history=lane.history;
    const ux=history[j+2]+(history[k+2]-history[j+2])*fraction;
    const uy=history[j+3]+(history[k+3]-history[j+3])*fraction;
    const speed=Math.hypot(ux,uy)||1;
    const span=target-lane.startTick;
    const faded=clamp((target-stop)/29);
    const taper=clamp((span-lane.span*.65)/(lane.span*.44));
    if(!contact[i]){
      const offset=(g-.5)*lane.width*.013;
      x[i]=clamp(history[launch*4]-uy*offset/speed/aspect,.001,.999);
      y[i]=clamp(history[launch*4+1]+ux*offset/speed,.001,.999);
      vx[i]=ux/aspect;vy[i]=uy;
      contact[i]=1;
    }
    // Share the velocity impulse, then integrate from each particle's own
    // position. No position samples pull particles back to a traced path.
    const px=x[i],py=y[i],density=sample(field,px,py,0);
    const vxField=sample(field,px,py,0,field.velocity);
    const vyField=sample(field,px,py,1,field.velocity);
    if(span>27 && edgeMemory[i]>.2 && density>.27 && g<.73) returned[i]=1;
    edgeMemory[i]=Math.max(edgeMemory[i],clamp((.19-density)*8));
    const settle=returned[i]===1?clamp((density-.21)*3.9):0;
    const angle=phase[i]+span*.092;
    const wobble=(.000031+g*.00014)*lane.width*(1+taper*1.6);
    const shove=(.90+g*.18)*(1-faded*.80)*(1-settle*.72);
    const fieldForce=(.00013+g*.00023)*(1+faded*.54);
    const dx=ux/aspect*shove+vxField*fieldForce+Math.cos(angle)*wobble/aspect;
    const dy=uy*shove+vyField*fieldForce+Math.sin(angle)*wobble;
    vx[i]=vx[i]*.29+dx*.71;
    vy[i]=vy[i]*.29+dy*.71;
    x[i]+=vx[i];y[i]+=vy[i];
    if(x[i]<.001||x[i]>.999||y[i]<.001||y[i]>.999){
      x[i]=clamp(x[i],.001,.999);y[i]=clamp(y[i],.001,.999);
      returned[i]=2;return;
    }
    travel[i]+=Math.hypot(vx[i]*aspect,vy[i]);
    const clearance=sample(field,x[i],y[i],3);
    const core=sample(field,x[i],y[i],1);
    const localPulse=.36+.64*Math.sin(span*.15+lane.lean+g*.48)**2;
    const lit=.27+g*g*.62*localPulse*lane.light+(1-faded)*.12+core*.32;
    energy[i]+=(clamp(lit)-energy[i])*.23;
    // Distance gates deposits, leaving interruptions where a thin lane fades.
      const spacing=.0038+g*.008+(1-localPulse)*.010+taper*.016;
    if(travel[i]<spacing || clearance<.075 || (density>.50 && span<12) || faded>.84) return;
    travel[i]-=spacing;
    deposit(i,density,core,clearance*(1-faded*.77));
  }

  function tick(){
    tickNumber++;
    filaments.advance(tickNumber);
    for(let i=0;i<wetness.length;i++) wetness[i]*=.951;
    priorX.set(x);priorY.set(y);priorVX.set(vx);priorVY.set(vy);
    localMembers.fill(-1);
    for(let j=0;j<count;j++){
      const i=(j+tickNumber*71)%count;
      localMembers[(y[i]*rows|0)*cols+(x[i]*cols|0)]=i;
    }
    for(let i=0;i<count;i++){
      const px=x[i],py=y[i],role=state[i];
      if(role===FILAMENT){advanceFilament(i);continue;}
      const density=sample(field,px,py,0),core=sample(field,px,py,1);
      if(role===FRINGE) edgeMemory[i]=Math.max(density,edgeMemory[i]*.981);
      const clearance=sample(field,px,py,3);
      const u=sample(field,px,py,0,field.velocity),v=sample(field,px,py,1,field.velocity);
      const col=px*cols|0,row=py*rows|0,cell=row*cols+col;
      const neighbor=localMembers[cell];
      let socialX=0,socialY=0;
      if(neighbor>=0 && neighbor!==i){
        const dx=priorX[neighbor]-px,dy=priorY[neighbor]-py;
        const distance=Math.hypot(dx*aspect,dy);
        const approach=role===STRUCTURE?.025:.014;
        const force=distance<.0038?-.105:approach*density;
        socialX=dx*force+(priorVX[neighbor]-vx[i])*.025;
        socialY=dy*force+(priorVY[neighbor]-vy[i])*.025;
      }
      const retention=role<=CONNECT?wetness[cell]*density:0;
      const pull=(role===STRUCTURE?.00027*(1-.64*density):role===CONNECT?.00057:.00067)*(1-.36*retention);
      const drifting=role===FRINGE && gain[i]<.36;
      const wander=role===STRUCTURE?.00013:role===CONNECT?.00021:drifting?.00059:.00032;
      const angle=phase[i]+tickNumber*.11;
      // Weakly steer every role along the boundary of an opening.
      const memory=.70;
      const l=col?cell-1:cell,r=col<cols-1?cell+1:cell;
      const b=row?cell-cols:cell,t=row<rows-1?cell+cols:cell;
      const seek=role<=CONNECT?.00022*(1-retention):0;
      let dx=vx[i]*memory+u*pull+Math.cos(angle)*wander+socialX+(wetness[r]-wetness[l])*seek;
      let dy=vy[i]*memory+v*pull+Math.sin(angle)*wander+socialY+(wetness[t]-wetness[b])*seek;
      if(drifting && density>.075 && density<.51){
        dx+=(sample(field,px-.014,py,0)-sample(field,px+.014,py,0))*.0036;
        dy+=(sample(field,px,py-.012,0)-sample(field,px,py+.012,0))*.0036;
      }
      const speed=Math.hypot(dx*aspect,dy);
      if(speed>.006){dx*=.006/speed;dy*=.006/speed;}
      vx[i]=dx;vy[i]=dy;
      x[i]+=dx;y[i]+=dy;
      const g=gain[i];
      const spark=.15+.37*g*g;
      const crest=clamp((core-.32)*1.75);
      energy[i]+=(clamp(spark+.59*core+crest*(.19+.37*g*g))-energy[i])*.063;
      if(++age[i]>=life[i]||x[i]<0||x[i]>=1||y[i]<0||y[i]>=1){
        birth(i);
        continue;
      }
      const gap=role===STRUCTURE?27:role===CONNECT?9:17;
      if((tickNumber+i*3)%gap===0){
        const landing=sample(field,x[i],y[i],0);
        const open=sample(field,x[i],y[i],3);
        if(open>.045){
          deposit(i,landing,core,Math.min(open,clearance));
        }
      }
    }
  }

  function marks(){
    const countStored=Math.min(capacity,depositCount);
    const first=depositCount-countStored;
    const result=new Float32Array((countStored+count)*stride);
    const roles=new Uint8Array(countStored+count);
    const facets=[];
    coverage.reset();
    let written=0;
    // Structural squares go under the connective squares and fine deposits.
    // Within each scale alternate the order only through chronological age.
    for(const minimum of [10,4,1.7,0]){
      const maximum=minimum===10?Infinity:minimum===4?10:minimum===1.7?4:1.7;
      for(let j=depositCount-1;j>=first;j--){
        const slot=j%capacity,a=slot*stride,size=deposits[a+2];
        if(size<minimum||size>=maximum||expires[slot]<=tickNumber) continue;
        const fade=Math.min(1,(expires[slot]-tickNumber)/19,(tickNumber-born[slot]+5)/12);
        const opacity=deposits[a+4]*fade;
        const accepted=size>=4?coverage.accept(deposits[a],deposits[a+1],size,opacity):opacity;
        if(accepted<.018) continue;
        if(depositRoles[slot]===CONNECT && deposits[a+3]>.91 && deposits[a+5]>=.70){
          facets.push([a,accepted]);
          continue;
        }
        roles[written]=depositRoles[slot];
        const start=written++*stride;
        result.set(deposits.subarray(a,a+stride),start);
        result[start+4]=accepted;
      }
    }
    for(let i=0;i<count;i++){
      if((state[i]===STRUCTURE && tickNumber>12) ||
        (state[i]===FILAMENT && (contact[i]===0 || returned[i]===2))) continue;
      const location=sample(field,x[i],y[i],3);
      if(location<.095) continue;
      const g=gain[i],role=state[i];
      const size=role===STRUCTURE?10+g*12:role===CONNECT?3.2+g*2.7:role===FRINGE&&g>=.24?1.6+g*1.8:.63+g;
      const light=sample(field,x[i],y[i],1);
      const fade=Math.min(.84,.23+g*.68,age[i]/10+.04,(life[i]-age[i])/9+.06);
      const atmosphere=role===FRINGE&&g<.24?clamp(edgeMemory[i]*4.2,.08,.83):1;
      const opacity=fade*atmosphere*clamp((visibleFootprint(x[i],y[i],size,location)-.13)/.56)*
        (role===CONNECT&&tickNumber>12?.58:1);
      const accepted=size>=4?coverage.accept(x[i],y[i],size,opacity):opacity;
      if(accepted<.018) continue;
      roles[written]=role;
      const a=written++*stride;
      result[a]=x[i];result[a+1]=y[i];result[a+2]=size;
      result[a+3]=energy[i];result[a+4]=accepted;result[a+5]=light;
    }
    // Keep a few accepted facets at the surface instead of burying them
    // under later deposits. They consume the same overlap budget.
    for(const [offset,alpha] of facets){
      roles[written]=CONNECT;
      const start=written++*stride;
      result.set(deposits.subarray(offset,offset+stride),start);
      result[start+4]=alpha;
    }
    lastInstances=result.subarray(0,written*stride);
    lastRoles=roles.subarray(0,written);
    return lastInstances;
  }
  const inspect=()=>({instances:lastInstances,roles:lastRoles});
  return { tick, marks, inspect };
}
