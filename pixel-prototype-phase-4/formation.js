import { rng } from "../../press/pen.js";
import { compose as composeBase } from "../pixel-prototype-phase-3/composition.js";

export function compose(seed,aspect){
  const plan=composeBase(seed,aspect);
  const chance=rng("phase4:formation-links:"+seed);
  const active=plan.regions.filter(region=>region.weight>0);
  const anchors=active.slice().sort((a,b)=>b.weight-a.weight).slice(0,6);
  const candidates=[];
  for(let i=0;i<anchors.length;i++) for(let j=i+1;j<anchors.length;j++){
    const a=anchors[i],b=anchors[j];
    const dx=(b.x-a.x)*aspect,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<.16||length>.365) continue;
    const t=chance.range(.37,.64);
    const bend=chance.range(-.055,.055);
    const x=a.x+(dx*t-dy/length*bend)/aspect,y=a.y+dy*t+dx/length*bend;
    if(x<.025||x>.975||y<.035||y>.965) continue;
    if(plan.voids.some(([vx,vy,radius])=>Math.hypot((x-vx)*aspect,y-vy)<radius*.89)) continue;
    const proximity=active.reduce((d,region)=>Math.min(d,Math.hypot((region.x-x)*aspect,region.y-y)),1);
    if(proximity<.052) continue;
    candidates.push({a,b,x,y,length,angle:Math.atan2(dy,dx)+chance.range(-.30,.30),
      score:proximity+Math.min(a.weight,b.weight)*.09+chance.range(0,.037)});
  }
  candidates.sort((a,b)=>b.score-a.score);
  const slots=plan.regions.map((region,index)=>({region,index}))
    .sort((a,b)=>a.region.weight-b.region.weight);
  const inserted=[];
  const count=chance.int(1,3);
  for(const next of candidates){
    if(inserted.length>=count) break;
    if(inserted.some(other=>Math.hypot((other.x-next.x)*aspect,other.y-next.y)<.11)) continue;
    const slot=slots[inserted.length];
    if(slot.region.weight>.74) break;
    // A new concentration biases births and velocity in a gap. It has no
    // drawn centreline; the shared field still resolves both sides of a join.
    plan.regions[slot.index]={x:next.x,y:next.y,length:next.length*chance.range(.47,.66),
      radius:chance.range(.036,.070),angle:next.angle,
      weight:Math.min(next.a.weight,next.b.weight)*chance.range(.65,.96),
      spin:(next.a.spin+next.b.spin)*.41+chance.range(-.48,.48)};
    inserted.push(next);
  }
  return plan;
}
