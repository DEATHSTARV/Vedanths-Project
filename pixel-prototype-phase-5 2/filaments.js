import { noise2D } from "../../press/pen.js";
import { sample } from "../pixel-prototype-phase-3/fields.js";

const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));

export function createFilaments(seed,field,aspect,chance,source){
  const noise=noise2D("phase5:shoulders:"+seed);
  const lanes=[];
  function gradient(x,y,c){
    const e=.017;
    return [(sample(field,x+e/aspect,y,c)-sample(field,x-e/aspect,y,c))*.5,
      (sample(field,x,y+e,c)-sample(field,x,y-e,c))*.5];
  }
  function choose(){
    let best,score=-Infinity;
    for(let i=0;i<24;i++){
      const [x,y]=source();
      const [gx,gy]=gradient(x,y,0);
      const near=lanes.reduce((d,l)=>Math.min(d,Math.hypot((x-l.x)*aspect,y-l.y)),.16);
      const room=Math.min(x*aspect,(1-x)*aspect,y,1-y);
      const rank=.8*near+.61*Math.min(.16,Math.hypot(gx,gy))+.39*Math.min(.1,room)+
        .13*sample(field,x,y,2)+chance.range(0,.037);
      if(rank>score){score=rank;best={x,y,gx,gy};}
    }
    return best;
  }
  const count=chance.int(10,16);
  for(let i=0;i<count;i++){
    const {x,y,gx,gy}=choose();
    const d=Math.hypot(gx,gy)||1;
    const ox=-gx/d,oy=-gy/d;
    const fx=sample(field,x,y,0,field.velocity)*aspect,fy=sample(field,x,y,1,field.velocity);
    const s=Math.hypot(fx,fy)||1,fold=chance.range(.21,.82);
    const vx=(fx/s+ox*fold)*.0022,vy=(fy/s+oy*fold)*.0022;
    lanes.push({x,y,vx,vy,ox,oy,lean:chance.range(4,121),span:chance.int(53,115),
      startTick:chance.int(2,28),stopAt:420,leftMass:false,history:new Float32Array(421*4),
      width:chance.range(.6,1.4),light:chance.range(.47,.87),curl:chance.range(.18,1.2),
      speed:chance.range(.00155,.00313),release:chance.range(.00095,.00264)});
  }

  function advance(tick){
    for(const lane of lanes){
      if(tick<lane.startTick) continue;
      const t=tick-lane.startTick;
      if(tick<=lane.stopAt){
        const {x,y}=lane;
        const body=sample(field,x,y,0),[gx,gy]=gradient(x,y,0),[ox,oy]=gradient(x,y,3);
        const fx=sample(field,x,y,0,field.velocity)*aspect,fy=sample(field,x,y,1,field.velocity);
        if(body<.14) lane.leftMass=true;
        const settle=lane.leftMass?clamp((body-.18)*3.1)*clamp((t-22)/30):0;
        const launch=Math.exp(-t/22)*lane.release;
        const k=x*5.2+lane.lean,l=y*6.4+t*.012;
        const curlX=(noise(k,l+.06)-noise(k,l-.06))*lane.curl*.004;
        const curlY=(noise(k-.06,l)-noise(k+.06,l))*lane.curl*.004;
        const ax=fx*.00185+lane.ox*launch+gx*settle*.006+ox*.0036+curlX;
        const ay=fy*.00185+lane.oy*launch+gy*settle*.006+oy*.0036+curlY;
        lane.vx=lane.vx*.67+ax*.41;lane.vy=lane.vy*.67+ay*.41;
        const speed=Math.hypot(lane.vx,lane.vy),limit=lane.speed*(1-settle*.52);
        if(speed>limit){lane.vx*=limit/speed;lane.vy*=limit/speed;}
        lane.x=clamp(x+lane.vx/aspect,.002,.998);
        lane.y=clamp(y+lane.vy,.002,.998);
        if(t>lane.span||lane.x===.002||lane.x===.998||lane.y===.002||lane.y===.998||
          (settle>.80&&t>42)) lane.stopAt=tick-1;
      }
      const j=tick*4;
      lane.history[j]=lane.x;lane.history[j+1]=lane.y;
      lane.history[j+2]=lane.vx;lane.history[j+3]=lane.vy;
    }
  }
  return {lanes,advance};
}
