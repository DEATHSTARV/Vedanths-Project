import { rng } from "../../press/pen.js";
import { sample } from "./fields.js";

const stride = 6;
const clamp = (n,lo=0,hi=1) => Math.max(lo,Math.min(hi,n));

function birthTable(field, mode) {
  const table = new Float64Array(field.width * field.height);
  let total = 0;
  for (let i=0;i<table.length;i++) {
    const d = field.density[i*4], mass = field.density[i*4+1], filament = field.density[i*4+2];
    const weight = mode===0 ? d**1.20*(.22+mass*1.9) :
      mode===1 ? d**.82 : mode===2 ? .006+d**.51*(1-d)*.91 : .00005+filament**2.1;
    table[i] = (total += weight);
  }
  return table;
}

export function createPopulation(seed, field, count, aspect) {
  const chance = rng("pixel:population:"+seed);
  // Structure-of-arrays keeps the fixed order explicit and limits allocation per tick.
  const arrays = () => new Float32Array(count);
  const x=arrays(), y=arrays(), vx=arrays(), vy=arrays(), age=arrays(), life=arrays();
  const energy=arrays(), size=arrays(), opacity=arrays(), local=arrays(), phase=arrays();
  const state = new Uint8Array(count);
  const tables = [0,1,2,3].map(mode => birthTable(field,mode));
  const rows=83, cols=Math.round(rows*aspect), cells=rows*cols;
  const perCell=4;
  const hits=new Uint16Array(cells), members=new Int32Array(cells*perCell);
  const oldX=arrays(), oldY=arrays(), oldVX=arrays(), oldVY=arrays();
  const deposits = new Float32Array(count * 4 * stride);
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
    local[i]=sample(field,x[i],y[i],0);
  }
  for(let i=0;i<count;i++) spawn(i,true);

  function mark(buffer, index, i, fade) {
    const a=index*stride;
    buffer[a]=x[i]; buffer[a+1]=y[i]; buffer[a+2]=size[i];
    buffer[a+3]=energy[i]; buffer[a+4]=opacity[i]*fade; buffer[a+5]=local[i];
  }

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
      local[i]=d;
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
      const slow = mode===0 ? (1-d*.8) : 1;
      const response=social/Math.max(1,weight);
      let u=vx[i]*.79+fx*.00055*pull*slow+socialX*response+Math.cos(angle)*wander;
      let v=vy[i]*.79+fy*.00055*pull*slow+socialY*response+Math.sin(angle)*wander;
      const speed=Math.hypot(u*aspect,v);
      if(speed>.005){u*=.005/speed;v*=.005/speed;}
      x[i]+=u; y[i]+=v; vx[i]=u; vy[i]=v;
      energy[i]=clamp(energy[i]+(d*.75+(mode===3?.38:.16)-energy[i])*.028,.07,1);
      if(++age[i]>life[i] || x[i]<0 || x[i]>=1 || y[i]<0 || y[i]>=1){
        spawn(i);
        continue;
      }
      if(mode!==0 && (ticks+i*7)%(mode===1?17:mode===2?33:19)===0 && d>(mode===1?.07:mode===2?.16:.045)){
        mark(deposits,depositCount % (deposits.length/stride),i,mode===1?.43:mode===2?.34:.48);
        depositCount++;
      }
    }
  }

  function marks() {
    const accumulated=Math.min(depositCount,deposits.length/stride);
    const instances=new Float32Array((accumulated+count)*stride);
    // Copy accumulated squares in deposition order, even after the buffer wraps.
    const start=(depositCount-accumulated)%(deposits.length/stride)*stride;
    const end=Math.min(deposits.length,start+accumulated*stride);
    instances.set(deposits.subarray(start,end));
    if(end-start<accumulated*stride) instances.set(deposits.subarray(0,accumulated*stride-end+start),end-start);
    for(let i=0;i<count;i++){
      const fade=Math.min(1,.26+age[i]/12,(life[i]-age[i])/8+.10);
      mark(instances,i+accumulated,i,fade);
    }
    return instances;
  }
  return { tick, marks };
}
