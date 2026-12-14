import { noise2D } from "../../press/pen.js";
import { sample } from "../pixel-prototype-phase-3/fields.js";

const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const smooth=(lo,hi,n)=>{
  const t=clamp((n-lo)/(hi-lo));
  return t*t*(3-2*t);
};

export function createFilaments(seed,field,aspect,chance,source){
  const noise=noise2D("phase4:filament-curl:"+seed);
  const lanes=[];
  function gradient(x,y,channel){
    const e=.013;
    return [(sample(field,x+e/aspect,y,channel)-sample(field,x-e/aspect,y,channel))*.5,
      (sample(field,x,y+e,channel)-sample(field,x,y-e,channel))*.5];
  }

  function outlet(){
    let best=null, rank=-Infinity;
    for(let i=0;i<18;i++){
      const [x,y]=source();
      const density=sample(field,x,y,0);
      const [gx,gy]=gradient(x,y,0);
      const slope=Math.hypot(gx,gy);
      const room=Math.min(x*aspect,(1-x)*aspect,y,1-y);
      const spacing=lanes.reduce((d,o)=>Math.min(d,Math.hypot((o.x-x)*aspect,o.y-y)),.19);
      const candidate=spacing*.9+Math.min(slope,.12)*.82+Math.min(.08,room)*.49+
        sample(field,x,y,2)*.047-Math.abs(density-.20)*.18+chance.range(0,.028);
      if(candidate>rank){rank=candidate;best={x,y,gx,gy,slope,density};}
    }
    return best;
  }

  function makeLane(start,parent=null){
    const {x,y,gx,gy,slope}=start;
    const [fx,fy]=[sample(field,x,y,0,field.velocity)*aspect,sample(field,x,y,1,field.velocity)];
    const hand=chance.pick([-1,1]);
    const normal=slope>.009?[-gx/slope,-gy/slope]:[Math.cos(fx*2),Math.sin(fy*2)];
    const launchAngle=Math.atan2(normal[1],normal[0])+hand*chance.range(.35,1.19);
    const ux=Math.cos(launchAngle),uy=Math.sin(launchAngle);
    const radius=chance.range(.026,.078);
    const opening=field.voids.reduce((best,v)=>{
      const d=Math.hypot((v[0]-x)*aspect,v[1]-y);
      return !best||d<best.d?{v,d}:best;
    },null);
    const orbitOpening=opening.d<.136&&chance.random()<.66;
    const centerX=orbitOpening?opening.v[0]*aspect:x*aspect-uy*hand*radius+ux*radius*.42;
    const centerY=orbitOpening?opening.v[1]:y+ux*hand*radius+uy*radius*.42;
    const startTick=parent?chance.int(24,52):chance.int(0,14);
    const lane={x,y,ux,uy,hand,cx:centerX,cy:centerY,
      radius:orbitOpening?opening.v[2]*.83:radius,
      spin:chance.range(.00115,.00245),speed:chance.range(.0018,.0034),
      lean:chance.range(0,110),stretch:chance.range(.74,1.51),
      span:chance.int(64,133),startTick,parent,settle:chance.random()<.66,
      frozen:false,stopAt:420,leftMass:false,history:new Float32Array(421*4),
      vx:ux*.002+fx*.0007,vy:uy*.002+fy*.0007};
    lane.circulation=chance.random()<.23 ? chance.range(.15,.39) : chance.range(.66,1.14);
    lane.permeability=chance.range(.43,1.04);
    lane.width=chance.range(.54,1.33);
    lane.light=chance.range(.58,1.0);
    lanes.push(lane);
    return lane;
  }

  // Branches inherit the live position of the parent lane at their split tick.
  // Only their impulse, wake and later attraction are sampled in advance.
  for(let i=0;i<17;i++){
    const start=outlet(), trunk=makeLane(start);
    if(chance.random()<.53) makeLane(start,trunk);
  }

  function advance(tick){
    for(const lane of lanes){
      if(tick<lane.startTick) continue;
      const t=tick-lane.startTick;
      if(lane.parent && t===0){
        const parent=lane.parent;
        lane.x=parent.x;lane.y=parent.y;
        const angle=lane.hand*.69;
        lane.vx=parent.vx*Math.cos(angle)-parent.vy*Math.sin(angle);
        lane.vy=parent.vx*Math.sin(angle)+parent.vy*Math.cos(angle);
        lane.ux=lane.vx/(Math.hypot(lane.vx,lane.vy)||1);
        lane.uy=lane.vy/(Math.hypot(lane.vx,lane.vy)||1);
        lane.cx=lane.x*aspect-lane.uy*lane.hand*lane.radius;
        lane.cy=lane.y+lane.ux*lane.hand*lane.radius;
      }
      if(!lane.frozen){
        const {x,y}=lane;
        const rho=sample(field,x,y,0);
        const [gx,gy]=gradient(x,y,0), [ox,oy]=gradient(x,y,3);
        const fx=sample(field,x,y,0,field.velocity)*aspect,fy=sample(field,x,y,1,field.velocity);
        if(rho<.10) lane.leftMass=true;
        const reconnect=lane.leftMass&&lane.settle?smooth(26,52,t)*smooth(.10,.39,rho):0;
        const launch=1-smooth(5,24,t);
        const current=(.00115+.0007*smooth(38,110,t))*(1.3-.35*lane.circulation);
        const dx=x*aspect-lane.cx,dy=(y-lane.cy)*lane.stretch;
        const r=Math.hypot(dx,dy)+.008;
        const breathe=lane.radius*(.85+.28*noise(lane.lean,t*.023));
        const irregularTurn=.49+.94*noise(lane.lean*.73,t*.035+29.1);
        const spiral=lane.spin*lane.hand*lane.circulation*irregularTurn*
          (1-smooth(lane.span*.65,lane.span*1.12,t))*(1-reconnect*.81);
        const radial=(breathe-r)*.0125*lane.circulation*lane.permeability*
          (1-reconnect)*(1-smooth(32,lane.span,t)*.85);
        const p=x*3.6+lane.lean,q=y*4.8+t*.013;
        const curlX=(noise(p,q+.06)-noise(p,q-.06))*.0105;
        const curlY=(noise(p-.06,q)-noise(p+.06,q))*.0105;
        const give=(rho<.14?.001:-.00017)*(1-reconnect);
        const ax=lane.ux*lane.speed*launch+fx*current-dy/r*spiral+dx/r*radial+
          curlX+gx*(reconnect*.012+give)+ox*.009;
        const ay=lane.uy*lane.speed*launch+fy*current+dx/r*spiral+dy/r*radial+
          curlY+gy*(reconnect*.012+give)+oy*.009;
        lane.vx=lane.vx*.68+ax*.38;lane.vy=lane.vy*.68+ay*.38;
        const speed=Math.hypot(lane.vx,lane.vy);
        const limit=lane.speed*(1-reconnect*.58);
        if(speed>limit){lane.vx*=limit/speed;lane.vy*=limit/speed;}
        lane.x+=lane.vx/aspect;
        lane.y+=lane.vy;
        lane.cx+=fx*.00074;
        lane.cy+=fy*.00074;
        if(lane.x<.003||lane.x>.997||lane.y<.003||lane.y>.997||t>lane.span+27 ||
          (reconnect>.94&&rho>.45&&t>lane.span*.62)){
          lane.frozen=true;
          lane.stopAt=tick;
          lane.x=clamp(lane.x,.003,.997);lane.y=clamp(lane.y,.003,.997);
        }
      }
      const j=tick*4;
      lane.history[j]=lane.x;lane.history[j+1]=lane.y;
      lane.history[j+2]=lane.vx;lane.history[j+3]=lane.vy;
    }
  }

  return { lanes, advance };
}
