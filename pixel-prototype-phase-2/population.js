import { rng } from "../../press/pen.js";
import { sample } from "./fields.js";

const stride = 6;
const clamp = (n,lo=0,hi=1) => Math.max(lo,Math.min(hi,n));

function birthTable(field, mode) {
  const table = new Float64Array(field.width * field.height);
  let total = 0;
  for (let i=0;i<table.length;i++) {
    const d = field.density[i*4], base = field.density[i*4+1], filament = field.density[i*4+2];
    const clearance = field.density[i*4+3];
    const weight = mode===0 ? base**1.30*(.22+base*1.2) :
      mode===1 ? d**.74*(.75+2.2*(d-base)) :
      mode===2 ? .006+d**.51*(1-d)*.91 : .00005+filament**2.1;
    table[i] = (total += weight * clamp((clearance-.15)/.55));
  }
  return table;
}

export function createPopulation(seed, field, count, aspect) {
  const chance = rng("pixel:population:"+seed);
  // Structure-of-arrays keeps the fixed order explicit and limits allocation per tick.
  const arrays = () => new Float32Array(count);
  const x=arrays(), y=arrays(), vx=arrays(), vy=arrays(), age=arrays(), life=arrays();
  const energy=arrays(), size=arrays(), opacity=arrays(), phase=arrays();
  const state = new Uint8Array(count);
  const tables = [0,1,2,3].map(mode => birthTable(field,mode));
  const rows=83, cols=Math.round(rows*aspect), cells=rows*cols;
  const perCell=4;
  const hits=new Uint16Array(cells), members=new Int32Array(cells*perCell);
  const oldX=arrays(), oldY=arrays(), oldVX=arrays(), oldVY=arrays();
  const deposits = new Float32Array(count * 4 * stride);
  const depositExpiry = new Uint16Array(count * 4);
  const markRows=224, markCols=Math.round(markRows*aspect);
  const lastDeposit=new Float32Array(markRows*markCols).fill(-100);
  const occupied=new Uint8Array(markRows*markCols);
  const largeOccupied=new Uint8Array(77*46);
  let depositCount=0, ticks=0;

  function spawn(i, initial=false) {
    const choice=chance.random();
    const mode=choice<.31 ? 0 : choice<.76 ? 1 : choice<.87 ? 2 : 3;
    const table=tables[mode], value=chance.random()*table.at(-1);
    let lo=0, hi=table.length-1;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(table[mid]<value) lo=mid+1;
      else hi=mid;
    }
    state[i]=mode;
    x[i]=(lo%field.width+chance.random())/field.width;
    y[i]=(Math.floor(lo/field.width)+chance.random())/field.height;
    vx[i]=chance.range(-.0008,.0008);
    vy[i]=chance.range(-.0008,.0008);
    life[i]=mode===3 ? chance.range(20,72) : chance.range(54,230);
    age[i]=initial ? chance.range(0,life[i]*.67) : 0;
    phase[i]=chance.range(0,Math.PI*2);
    energy[i]=chance.range(.28,1);
    opacity[i]=chance.range(.25,1);
    const pick=chance.random();
    size[i]=mode===0 ? (pick<.29 ? chance.range(4.6,10.8) : chance.range(1.25,4.25)) :
      mode===1 ? (pick<.22 ? chance.range(2.3,4.3) : chance.range(.58,2.0)) :
      mode===2 ? (pick<.035 ? chance.range(5.0,9.2) : chance.range(.55,1.8)) :
      (pick<.17 ? chance.range(2.1,3.8) : chance.range(.64,2.1));
  }
  for(let i=0;i<count;i++) spawn(i,true);

  function mark(buffer, index, i, fade, side, base) {
    const a=index*stride;
    buffer[a]=x[i]; buffer[a+1]=y[i]; buffer[a+2]=side;
    buffer[a+3]=energy[i]; buffer[a+4]=opacity[i]*fade; buffer[a+5]=base;
  }

  const bin = (x,y) => (y*markRows|0)*markCols+(x*markCols|0);

  function tick() {
    ticks++;
    hits.fill(0);
    oldX.set(x); oldY.set(y); oldVX.set(vx); oldVY.set(vy);
    for(let j=0;j<count;j++){
      const i=(j+ticks*113)%count;
      const c=(y[i]*rows|0)*cols+(x[i]*cols|0);
      const slot=hits[c]++;
      if(slot<perCell) members[c*perCell+slot]=i;
    }
    for(let i=0;i<count;i++){
      const px=x[i], py=y[i], mode=state[i];
      const d=sample(field,px,py,0);
      const base=sample(field,px,py,1);
      const fx=sample(field,px,py,0,field.velocity), fy=sample(field,px,py,1,field.velocity);
      const gx=px*cols|0, gy=py*rows|0;
      // Bins locate candidates. Forces depend on actual distances, never on
      // cell centres. Rotate the bounded samples so dense bins share influence.
      let socialX=0,socialY=0,weight=0;
      const social=mode>=2?.28:1;
      for(let row=Math.max(0,gy-1);row<=Math.min(rows-1,gy+1);row++){
        for(let col=Math.max(0,gx-1);col<=Math.min(cols-1,gx+1);col++){
          const cell=row*cols+col;
          const limit=Math.min(hits[cell],perCell);
          for(let k=0;k<limit;k++){
            const j=members[cell*perCell+k];
            if(j===i) continue;
            const dx=oldX[j]-px,dy=oldY[j]-py;
            const distance2=dx*dx*aspect*aspect+dy*dy;
            if(distance2>=.000122 || distance2<1e-12) continue;
            const proximity=1-Math.sqrt(distance2)/.01105;
            const shortRange=Math.max(0,1-distance2/(.000005+size[i]*.0000011));
            const force=(.029*d - .15*shortRange)*proximity;
            socialX+=dx*force+(oldVX[j]-vx[i])*.06*proximity;
            socialY+=dy*force+(oldVY[j]-vy[i])*.06*proximity;
            weight+=proximity;
          }
        }
      }
      const pull = mode===0 ? .34 : mode===1 ? .95 : mode===2 ? .25 : .16;
      const wander = mode===2 ? .00053 : mode===3 ? .00011 : .00024;
      const angle = phase[i]+ticks*(mode===2?.031:.056);
      const slow = mode===0 ? (1-d*.8) : mode===1 ? 1-.37*clamp((d-.15)*2.2) : 1;
      const response=social/Math.max(1,weight);
      let u=vx[i]*.79+fx*.00055*pull*slow+socialX*response+Math.cos(angle)*wander;
      let v=vy[i]*.79+fy*.00055*pull*slow+socialY*response+Math.sin(angle)*wander;
      const speed=Math.hypot(u*aspect,v);
      if(speed>.005){u*=.005/speed;v*=.005/speed;}
      x[i]+=u; y[i]+=v; vx[i]=u; vy[i]=v;
      energy[i]=clamp(energy[i]+(base*.75+(mode===3?.38:.16)-energy[i])*.028,.07,1);
      if(++age[i]>life[i] || x[i]<0 || x[i]>=1 || y[i]<0 || y[i]>=1){
        spawn(i);
        continue;
      }
      if(mode===0 || (ticks+i*7)%(mode===1?13:mode===2?33:19)!==0 ||
        d<=(mode===1?.085:mode===2?.16:.045)) continue;
      const clearance=sample(field,x[i],y[i],3);
      const visibility=clamp((clearance-.18)/.56);
      if(visibility<=0) continue;
      const landing=sample(field,x[i],y[i],0), light=sample(field,x[i],y[i],1);
      const cohesion=clamp((landing-.09)*3.1 + (landing-light)*3.3);
      const cadence=.5+.5*Math.sin(phase[i]+ticks*.19);
      const cell=bin(x[i],y[i]);
      const medium=mode===1 && clearance>.50 && cohesion>.19 &&
        cadence<.17+cohesion*.72 && ticks-lastDeposit[cell]>10+Math.round(cadence*11);
      if(medium) lastDeposit[cell]=ticks;
      const side=medium ? Math.min(7.05,3.8+cohesion*2.1+cadence*1.15+energy[i]*.7) :
        clamp(size[i],.65,mode===3?3.3:2.45);
      const slot=depositCount % depositExpiry.length;
      const fade=mode===1 ? (medium?.46:.34) : mode===2?.34:.48;
      mark(deposits,slot,i,fade*visibility,side,light);
      depositExpiry[slot]=ticks+(medium?76+Math.round(cohesion*48):62);
      depositCount++;
    }
  }

  function marks() {
    const accumulated=Math.min(depositCount,deposits.length/stride);
    const instances=new Float32Array((accumulated+count)*stride);
    occupied.fill(0);
    largeOccupied.fill(0);
    let marks=0;
    for(let j=depositCount-accumulated;j<depositCount;j++){
      const slot=j%depositExpiry.length, expiry=depositExpiry[slot];
      if(expiry<=ticks) continue;
      const a=slot*stride, side=deposits[a+2];
      const cell=bin(deposits[a],deposits[a+1]);
      const medium=side>=3.7;
      if(medium && occupied[cell]>=2) continue;
      const falloff=medium && occupied[cell]===1 ? .69 : 1;
      if(medium) occupied[cell]++;
      const start=marks++*stride;
      instances.set(deposits.subarray(a,a+stride),start);
      instances[start+4]*=Math.min(1,(expiry-ticks)/21)*falloff;
    }
    for(let i=0;i<count;i++){
      const clearance=sample(field,x[i],y[i],3);
      const visibility=clamp((clearance-.18)/.58);
      if(visibility===0) continue;
      const base=sample(field,x[i],y[i],1);
      const d=sample(field,x[i],y[i],0);
      const cell=bin(x[i],y[i]);
      const largeCell=(y[i]*77|0)*46+(x[i]*46|0);
      const core=state[i]===0 && base>.43 && energy[i]>.45 && size[i]>=7.1 &&
        clearance>.77 && largeOccupied[largeCell]===0;
      let side=clamp(size[i],.64,2.65);
      if(core){
        side=size[i];
        largeOccupied[largeCell]=1;
      } else if(state[i]<2 && clearance>.56 && d>.19 && occupied[cell]<2){
        side=3.75+clamp((d-.16)*2.2)*2.15+(size[i]%1)*.95;
        occupied[cell]++;
      }
      const fade=Math.min(1,.26+age[i]/12,(life[i]-age[i])/8+.10);
      mark(instances,marks++,i,fade*visibility,side,base);
    }
    return instances.subarray(0,marks*stride);
  }
  return { tick, marks };
}
