import { rng } from "../../../press/pen.js";
import { add, cross, length, mul, sub, unit } from "../../spatial-particle-prototype/src/math.js";

// Pixel organism: a spatial current with nested filaments, branching tendrils,
// return loops and shed particles. All geometry is seed-deterministic.
export function buildTendrils(scene, seed) {
  const random = rng("pixel-organism-v3:" + seed);
  const span = length(sub(scene.high, scene.low));
  const scale = Math.max(1.0, Math.min(2.35, span * .34));
  const center = scene.target;
  const data = [];
  const push = (p, size, light, opacity, family) => {
    data.push(p[0], p[1], p[2], 0, 1, 0, size, light, opacity, family);
  };
  const direction = () => {
    const a = random.range(-Math.PI, Math.PI), y = random.range(-.78, .78);
    const r = Math.sqrt(1-y*y);
    return [Math.cos(a)*r, y, Math.sin(a)*r];
  };
  const frame = axis => {
    const helper = Math.abs(axis[1]) > .88 ? [1,0,0] : [0,1,0];
    const side = unit(cross(axis,helper));
    return [side,unit(cross(axis,side))];
  };
  const bezier = (a,b,c,d,t) => {
    const u=1-t;
    return add(add(mul(a,u*u*u),mul(b,3*u*u*t)),add(mul(c,3*u*t*t),mul(d,t*t*t)));
  };
  const mix = (a,b,t) => add(mul(a,1-t),mul(b,t));

  // Dotted multi-lane stream. Each lane has its own spacing, wobble and
  // occasional breaks, so the flow reads as pixel trails rather than tubes.
  function stream(points, family, cfg={}) {
    const samples=cfg.samples ?? 260, lanes=cfg.lanes ?? 6;
    const width=cfg.width ?? scale*.025, phase=random.range(0,Math.PI*2);
    const laneData=Array.from({length:lanes},(_,i)=>{
      const a=(i/(Math.max(1,lanes-1))- .5)*Math.PI*1.25;
      return {offset:a, drift:random.range(.72,1.3), phase:random.range(0,Math.PI*2),
        skip:random.range(.035,.15)};
    });
    for(let i=0;i<samples;i++){
      const t=i/(samples-1), p=bezier(...points,t);
      const before=bezier(...points,Math.max(0,t-.003));
      const after=bezier(...points,Math.min(1,t+.003));
      const tangent=unit(sub(after,before)), [side,depth]=frame(tangent);
      const envelope=Math.pow(Math.sin(Math.PI*t),.32);
      for(let lane=0;lane<lanes;lane++){
        const l=laneData[lane];
        const wave=Math.sin(t*randomWave+l.phase+phase)*width*.16;
        const offset=(l.offset/(Math.PI*.625))*width*envelope*l.drift;
        const q=add(p,add(mul(side,offset+wave),mul(depth,Math.sin(t*8+l.phase)*width*.08)));
        if(random.random()<l.skip*(.45+.55*Math.abs(2*t-1))) continue;
        const sparkle=random.random();
        const size=sparkle>.993?random.range(2.8,4.8):sparkle>.88?random.range(1.2,2.2):random.range(.62,1.25);
        const light=sparkle>.94?random.range(.9,1):random.range(.48,.86);
        const alpha=(.22+.74*envelope)*random.range(.58,1);
        push(q,size,light,alpha,family);
      }
    }
  }
  let randomWave=7.2;

  // Main organism: overlapping sweeping currents cross and fold around a
  // bright central nucleus, then diverge into long asymmetrical arms.
  const nucleus=Array.from({length:4},()=>add(center,[
    random.range(-.13,.13)*scale,random.range(-.16,.16)*scale,random.range(-.13,.13)*scale
  ]));
  for(let i=0;i<16;i++){
    const origin=nucleus[i%nucleus.length], axis=direction(), [side,depth]=frame(axis);
    const reach=scale*random.range(.9,2.15);
    const start=add(origin,mul(axis,-reach*random.range(.32,.78)));
    const end=add(origin,mul(axis,reach*random.range(.7,1.35)));
    const bend=reach*random.range(.28,.72);
    const c1=add(add(start,mul(axis,reach*.38)),add(mul(side,bend*random.range(-1,1)),mul(depth,bend*random.range(-.45,.45))));
    const c2=add(add(end,mul(axis,-reach*.34)),add(mul(side,bend*random.range(-1,1)),mul(depth,bend*random.range(-.7,.7))));
    stream([start,c1,c2,end],20+i%6,{samples:random.int(210,330),lanes:random.int(3,7),width:scale*random.range(.018,.055)});
    // A branch peels away from the parent and curls onto another depth plane.
    if(i%2===0){
      const t=random.range(.34,.78), fork=bezier(start,c1,c2,end,t);
      const forkAxis=unit(add(axis,mul(direction(),.9))), forkReach=reach*random.range(.42,.88);
      const forkEnd=add(fork,mul(forkAxis,forkReach));
      const [fs,fd]=frame(forkAxis);
      const b1=add(fork,mul(forkAxis,forkReach*.36));
      const b2=add(add(forkEnd,mul(fs,bend*random.range(-.8,.8))),mul(fd,bend*.45));
      stream([fork,b1,b2,forkEnd],27+i%5,{samples:random.int(130,220),lanes:random.int(3,6),width:scale*random.range(.009,.027)});
    }
  }

  // Long calligraphic loops. These are deliberately broad and irregular:
  // they form open hooks, spirals and return paths around the main body.
  for(let i=0;i<10;i++){
    const axis=direction(), [side,depth]=frame(axis);
    const origin=add(center,mul(direction(),scale*random.range(.12,.9)));
    const radius=scale*random.range(.30,.92);
    const turns=random.range(.62,1.42), phase=random.range(0,Math.PI*2);
    const lanes=random.int(2,5), samples=220;
    for(let lane=0;lane<lanes;lane++){
      const r0=radius*(.76+lane*.075);
      const lanePhase=phase+lane*.035;
      for(let j=0;j<samples;j++){
        const t=j/(samples-1), a=lanePhase+t*turns*Math.PI*2;
        const r=r0*(.62+.38*Math.sin(t*Math.PI*.5));
        const axial=(t-.5)*scale*randomWave*.12;
        const wobble=Math.sin(t*13+lanePhase)*scale*.018;
        const p=add(add(origin,mul(axis,axial)),
          add(mul(side,Math.cos(a)*r+wobble),mul(depth,Math.sin(a)*r*.72)));
        if(random.random()<.075) continue;
        const bright=random.random();
        push(p,bright>.985?random.range(2.1,3.5):random.range(.46,1.12),
          bright>.91?random.range(.86,1):random.range(.4,.78),
          random.range(.22,.58),34+i%4);
      }
    }
  }

  // Fine satellite filaments: shorter arcs and delicate cross-connections
  // make the structure feel like a network rather than isolated ribbons.
  for(let i=0;i<22;i++){
    const axis=direction(), [side,depth]=frame(axis);
    const origin=add(center,mul(direction(),scale*random.range(.25,1.05)));
    const reach=scale*random.range(.24,.82), bend=reach*random.range(.35,1.05);
    const start=add(origin,mul(axis,-reach));
    const end=add(origin,mul(axis,reach));
    const c1=add(add(start,mul(axis,reach*.45)),mul(side,bend*random.range(-1,1)));
    const c2=add(add(end,mul(axis,-reach*.4)),add(mul(side,bend*random.range(-1,1)),mul(depth,bend*.5)));
    stream([start,c1,c2,end],40+i%5,{samples:random.int(100,175),lanes:random.int(2,4),width:scale*random.range(.004,.014)});
  }

  // Loose particles drift off the filaments in a tapered halo.
  for(let i=0;i<3000;i++){
    const axis=direction(), distance=scale*random.range(.2,1.75);
    const p=add(center,mul(axis,distance));
    if(random.random()<.46) continue;
    const bright=random.random();
    push(p,bright>.985?random.range(1.5,2.6):random.range(.34,.86),
      bright>.92?random.range(.72,.94):random.range(.28,.66),
      random.range(.07,.25),48);
  }
  return new Float32Array(data);
}
