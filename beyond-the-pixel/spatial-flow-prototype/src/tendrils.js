import { rng } from "../../../press/pen.js";
import { add, cross, length, mul, sub, unit } from "../../spatial-particle-prototype/src/math.js";

export function buildTendrils(scene, seed) {
  const chance = rng("pixel-organism-tendrils:" + seed);
  const extent = length(sub(scene.high, scene.low));
  const scale = Math.max(.72, Math.min(1.65, extent * .19));
  const center = scene.target, output = [];
  const push = (p,size,light,opacity,family) => output.push(p[0],p[1],p[2],0,1,0,size,light,opacity,family);
  const direction = () => {
    const a=chance.range(-Math.PI,Math.PI), z=chance.range(-.72,.72), r=Math.sqrt(1-z*z);
    return [Math.cos(a)*r,z,Math.sin(a)*r];
  };
  const strand = (origin,axis,lengthFactor,phase,count,family) => {
    const side=unit(cross(axis,Math.abs(axis[1])>.88?[1,0,0]:[0,1,0]));
    const depth=unit(cross(axis,side)), reach=scale*lengthFactor;
    const curl=chance.range(1.2,3.8), bend=chance.range(.12,.58)*scale, loops=chance.range(.45,1.65);
    for(let i=0;i<count;i++){
      const t=i/(count-1), envelope=Math.sin(Math.PI*(.08+.88*t));
      const sweep=Math.sin(t*curl*Math.PI+phase), coil=t*loops*Math.PI*2+phase;
      const axial=reach*(t+.11*Math.sin(t*Math.PI*2+phase));
      const lateral=bend*(.24*sweep+.62*Math.sin(coil)*t);
      const deep=bend*(.18*Math.cos(coil*1.13)*t+.12*Math.sin(t*9+phase));
      const jitter=(chance.random()-.5)*scale*.012;
      const p=add(add(add(origin,mul(axis,axial)),mul(side,lateral)),mul(depth,deep+jitter));
      const taper=.22+.78*Math.pow(1-t,.48), pulse=.72+.28*Math.sin(t*18+phase);
      const anchor=chance.random()<.055, size=anchor?chance.range(2.8,4.8):chance.range(.72,1.95);
      push(p,size*(.72+.28*taper),.64+.36*pulse,(.28+.54*taper)*(.55+.45*envelope),family);
    }
  };
  for(let i=0;i<14;i++){
    const axis=direction(), origin=add(center,[chance.range(-.16,.16),chance.range(-.18,.18),chance.range(-.16,.16)].map(v=>v*scale));
    const phase=chance.range(0,Math.PI*2), reach=chance.range(.72,1.55);
    strand(origin,axis,reach,phase,104,20+i%4);
    if(i%2===0) strand(add(origin,mul(axis,scale*reach*.42)),unit(add(axis,mul(direction(),.82))),reach*chance.range(.30,.62),phase+1.7,54,24+i%4);
  }
  for(let i=0;i<9;i++){
    const axis=direction(), side=unit(cross(axis,[0,1,0]));
    const origin=add(center,mul(direction(),scale*chance.range(.22,.58))), count=72;
    for(let j=0;j<count;j++){
      const t=j/(count-1), angle=t*Math.PI*2, radius=scale*(.16+.22*t);
      const p=add(add(origin,mul(axis,(t-.5)*scale*.7)),add(mul(side,Math.cos(angle)*radius),mul(unit(cross(axis,side)),Math.sin(angle)*radius*.48)));
      push(p,chance.range(.48,1.25),chance.range(.48,.82),chance.range(.12,.34),29+i%3);
    }
  }
  return new Float32Array(output);
}
