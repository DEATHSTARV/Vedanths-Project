import { rng } from "../../press/pen.js";
import { sample } from "./fields.js";
import { createCoverage } from "./coverage.js";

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
      role===FRINGE?edge**1.06+density*.24:edge**2.3;
    result[i]=(total+=weight*clearance);
  }
  return result;
}

export function createPopulation(seed,field,count,aspect){
  const chance=rng("phase3:population:"+seed);
  const arrays=()=>new Float32Array(count);
  const x=arrays(),y=arrays(),vx=arrays(),vy=arrays(),age=arrays(),life=arrays();
  const phase=arrays(),gain=arrays(),energy=arrays(),contact=arrays();
  const state=new Uint8Array(count);
  const stream=new Uint8Array(count);
  const tables=[STRUCTURE,CONNECT,FRINGE,FILAMENT].map(role=>birthTable(field,role));
  const coreHistogram=new Uint32Array(128);
  for(let i=1;i<field.density.length;i+=4) coreHistogram[Math.floor(clamp(field.density[i])*127)]++;
  let coreQuantile=127, hotspots=0;
  const peakArea=field.width*field.height*.022;
  while(coreQuantile>0 && hotspots<peakArea) hotspots+=coreHistogram[coreQuantile--];
  const peakFloor=Math.max(.29,coreQuantile/127);
  const cols=57,rows=Math.round(cols/aspect);
  const localMembers=new Int32Array(cols*rows);
  const priorX=arrays(),priorY=arrays(),priorVX=arrays(),priorVY=arrays();
  const capacity=count*14;
  const deposits=new Float32Array(capacity*stride);
  const born=new Uint16Array(capacity),expires=new Uint16Array(capacity);
  const coverage=createCoverage(aspect);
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
  const outlets=Array.from({length:38},()=>{
    const [px,py]=source(FILAMENT);
    let opening=0,distance=Infinity;
    for(let j=0;j<field.voids.length;j++){
      const [x,y]=field.voids[j];
      const d=Math.hypot((px-x)*aspect,py-y);
      if(d<distance){opening=j;distance=d;}
    }
    return {px,py,opening,distance,turn:chance.pick([-1,1]),sway:chance.range(.47,1.38)};
  });

  function birth(i,initial=false){
    const selector=chance.random();
    const role=selector<.23?STRUCTURE:selector<.51?CONNECT:selector<.63?FRINGE:FILAMENT;
    const outlet=role===FILAMENT?chance.int(0,outlets.length-1):255;
    stream[i]=outlet;
    if(role===FILAMENT){
      const {px,py}=outlets[outlet];
      x[i]=clamp(px+chance.gauss(0,.007),.001,.999);
      y[i]=clamp(py+chance.gauss(0,.006),.001,.999);
    }else [x[i],y[i]]=source(role);
    state[i]=role;
    life[i]=role===STRUCTURE?chance.range(91,246):role===FILAMENT?chance.range(46,145):chance.range(52,174);
    age[i]=initial?chance.range(0,life[i]*.58):0;
    vx[i]=vy[i]=contact[i]=0;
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
      if(density<.23) return;
      size=11.2+15.4*g+3.4*core;
      opacity=(.13+.52*g**2.25)*(.76+.24*density)+hotspot*.36*g**2;
      lifetime=105+Math.round(g*89);
    }else if(role===CONNECT){
      if(density<.125) return;
      size=4.1+4.7*g+1.05*density;
      opacity=.27+.30*g+hotspot*.27*g;
      lifetime=66+Math.round(density*65);
    }else if(role===FRINGE){
      if(density<.07) return;
      size=1.75+2.15*g;
      opacity=.26+.28*g;
      lifetime=55+Math.round(g*22);
    }else{
      size=.62+1.02*g;
      opacity=.31+.64*g;
      lifetime=32+Math.round(g*53);
    }
    const supported=visibleFootprint(x[i],y[i],size,clearance);
    const gate=role===FILAMENT?clamp((supported-.045)/.56):clamp((supported-.30)/.54);
    if(gate<=0) return;
    const slot=depositCount++%capacity,a=slot*stride;
    deposits[a]=x[i];deposits[a+1]=y[i];deposits[a+2]=size;
    const concentration=role===STRUCTURE||role===CONNECT ? hotspot*g**.8 : 0;
    deposits[a+3]=clamp(energy[i]+.58*concentration);
    deposits[a+4]=clamp(opacity,0,.87)*gate;
    deposits[a+5]=clamp(core+.27*concentration);
    born[slot]=tickNumber;
    expires[slot]=tickNumber+lifetime;
  }

  function tick(){
    tickNumber++;
    priorX.set(x);priorY.set(y);priorVX.set(vx);priorVY.set(vy);
    localMembers.fill(-1);
    for(let j=0;j<count;j++){
      const i=(j+tickNumber*71)%count;
      localMembers[(y[i]*rows|0)*cols+(x[i]*cols|0)]=i;
    }
    for(let i=0;i<count;i++){
      const px=x[i],py=y[i],role=state[i];
      const density=sample(field,px,py,0),core=sample(field,px,py,1);
      const clearance=sample(field,px,py,3);
      const u=sample(field,px,py,0,field.velocity),v=sample(field,px,py,1,field.velocity);
      let peelX=0,peelY=0;
      if(role===FILAMENT){
        contact[i]=Math.max(density,contact[i]*.983);
        const step=.009;
        const gx=sample(field,px+step,py,0)-sample(field,px-step,py,0);
        const gy=sample(field,px,py+step,0)-sample(field,px,py-step,0);
        // Leave a shoulder, curve along its slope, then turn back toward
        // the next dense region as the memory of the previous source fades.
        const sign=gain[i]<.5?-1:1;
        const push=(age[i]<life[i]*.61?-.0019:.00105)*(.53+gain[i]);
        peelX=gx*push-gy*sign*.0015;
        peelY=gy*push+gx*sign*.0015;
        const outlet=outlets[stream[i]];
        if(outlet.distance<.218){
          const [cx,cy,radius]=field.voids[outlet.opening];
          const dx=(px-cx)*aspect,dy=py-cy,r=Math.hypot(dx,dy)+.013;
          const turn=outlet.turn*outlet.sway*.00116*(1-clamp((age[i]/life[i]-.62)*2.6));
          const rim=1-clamp(Math.abs(r-radius*.92)/.151);
          peelX+=(-dy*turn+(radius*.93-r)*dx*.0065)*rim/r/aspect;
          peelY+=(dx*turn+(radius*.93-r)*dy*.0065)*rim/r;
        }
      }
      const neighbor=localMembers[(py*rows|0)*cols+(px*cols|0)];
      let socialX=0,socialY=0;
      if(neighbor>=0 && neighbor!==i){
        const dx=priorX[neighbor]-px,dy=priorY[neighbor]-py;
        const distance=Math.hypot(dx*aspect,dy);
        const approach=role===STRUCTURE?.025:.014;
        const force=distance<.0038?-.105:approach*density;
        socialX=dx*force+(priorVX[neighbor]-vx[i])*.025;
        socialY=dy*force+(priorVY[neighbor]-vy[i])*.025;
      }
      const pull=role===STRUCTURE?.00027*(1-.64*density):role===CONNECT?.00056:
        role===FRINGE?.00065:.00105;
      const wander=role===STRUCTURE?.00013:role===CONNECT?.00021:role===FRINGE?.00029:.00041;
      const angle=phase[i]+tickNumber*(role===FILAMENT?.053:.11);
      // Weakly steer every role along the boundary of an opening.
      const memory=role===FILAMENT ? .80 : .70;
      let dx=vx[i]*memory+u*pull+Math.cos(angle)*wander+socialX+peelX;
      let dy=vy[i]*memory+v*pull+Math.sin(angle)*wander+socialY+peelY;
      const speed=Math.hypot(dx*aspect,dy);
      if(speed>.006){dx*=.006/speed;dy*=.006/speed;}
      vx[i]=dx;vy[i]=dy;
      x[i]+=dx;y[i]+=dy;
      const g=gain[i];
      const spark=role===FILAMENT?.25+.54*g*g+.27*contact[i]:.15+.37*g*g;
      const crest=clamp((core-.32)*1.75);
      energy[i]+=(clamp(spark+.59*core+crest*(.19+.37*g*g))-energy[i])*.063;
      if(++age[i]>=life[i]||x[i]<0||x[i]>=1||y[i]<0||y[i]>=1){
        birth(i);
        continue;
      }
      const gap=role===STRUCTURE?23:role===CONNECT?14:role===FRINGE?17:role===FILAMENT&&gain[i]>.79?5:10;
      if((tickNumber+i*3)%gap===0){
        const landing=sample(field,x[i],y[i],0);
        const open=sample(field,x[i],y[i],3);
        if(open>.045 && (role!==FILAMENT || (contact[i]>.055 && (landing<.37 || g>.86)))){
          deposit(i,landing,core,Math.min(open,clearance));
        }
      }
    }
  }

  function marks(){
    const countStored=Math.min(capacity,depositCount);
    const first=depositCount-countStored;
    const result=new Float32Array((countStored+count)*stride);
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
        const start=written++*stride;
        result.set(deposits.subarray(a,a+stride),start);
        result[start+4]=accepted;
      }
    }
    for(let i=0;i<count;i++){
      if(state[i]===STRUCTURE && tickNumber>12) continue;
      const location=sample(field,x[i],y[i],3);
      if(location<.095) continue;
      const g=gain[i],role=state[i];
      const size=role===STRUCTURE?10+g*12:role===CONNECT?3.2+g*2.7:role===FRINGE?1.6+g*1.8:.63+g;
      const light=sample(field,x[i],y[i],1);
      const fade=Math.min(.84,.23+g*.68,age[i]/10+.04,(life[i]-age[i])/9+.06);
      const opacity=fade*clamp((visibleFootprint(x[i],y[i],size,location)-.13)/.56);
      const accepted=size>=4?coverage.accept(x[i],y[i],size,opacity):opacity;
      if(accepted<.018) continue;
      const a=written++*stride;
      result[a]=x[i];result[a+1]=y[i];result[a+2]=size;
      result[a+3]=energy[i];result[a+4]=accepted;result[a+5]=light;
    }
    return result.subarray(0,written*stride);
  }
  return { tick, marks };
}
