import { rng } from "../../../press/pen.js";
import { add, cross, length, mul, sub, unit } from "../../spatial-particle-prototype/src/math.js";

// Seeded spatial filaments: each strand is a tapered, curling ribbon of square points.
export function buildTendrils(scene, seed) {
  const chance = rng("pixel-organism-tendrils:" + seed);
  const extent = length(sub(scene.high, scene.low));
  const scale = Math.max(.72, Math.min(1.65, extent * .19));
  const center = scene.target;
  const output = [];
  const push = (p, size, light, opacity, family) => {
    output.push(p[0],p[1],p[2], 0,1,0, size,light,opacity,family);
  };
  const direction = () => {
    const a=chance.range(-Math.PI,Math.PI), z=chance.range(-.72,.72);
    const r=Math.sqrt(1-z*z);
    return [Math.cos(a)*r,z,Math.sin(a)*r];
  };
  const strand = (origin, axis, lengthFactor, phase, count, family) => {
    const side=unit(cross(axis,Math.abs(axis[1])>.88?[1,0,0]:[0,1,0]));
    const depth=unit(cross(axis,side));
    const reach=scale*lengthFactor;
    const curl=chance.range(1.2,3.8), bend=chance.range(.12,.58)*scale;
    const loops=chance.range(.45,1.65);
    for(let i=0;i<count;i++){
      const t=i/(count-1);
      const envelope=Math.sin(Math.PI*(.08+.88*t));
      const sweep=Math.sin(t*curl*Math.PI+phase);
      const coil=t*loops*Math.PI*2+phase;
      const axial=reach*(t + .11*Math.sin(t*Math.PI*2+phase));
      const lateral=bend*(.24*sweep + .62*Math.sin(coil)*t);
      const deep=bend*(.18*Math.cos(coil*1.13)*t + .12*Math.sin(t*9+phase));
      const jitter=(chance.random()-.5)*scale*.012;
      const p=add(add(add(origin,mul(axis,axial)),mul(side,lateral)),mul(depth,deep+jitter));
      const taper=.22+.78*Math.pow(1-t,.48);
      const pulse=.72+.28*Math.sin(t*18+phase);
      const anchor=chance.random()<.055;
      const size=anchor?chance.range(2.8,4.8):chance.range(.72,1.95);
      push(p,size*(.72+.28*taper),.64+.36*pulse,
        (.28+.54*taper)*(.55+.45*envelope),family);
    }
  };

  // Main filaments leave a dense central body in different directions and depths.
  const mainCount=14;
  for(let i=0;i<mainCount;i++){
    const axis=direction();
    const origin=add(center,[chance.range(-.16,.16),chance.range(-.18,.18),chance.range(-.16,.16)].map(v=>v*scale));
    const phase=chance.range(0,Math.PI*2);
    const reach=chance.range(.72,1.55);
    strand(origin,axis,reach,phase,104,20+i%4);
    // Each parent has one or two daughter tendrils which split away from its middle.
    if(i%2===0){
      const branchOrigin=add(origin,mul(axis,scale*reach*.42));
      const branchAxis=unit(add(axis,mul(direction(),.82)));
      strand(branchOrigin,branchAxis,reach*chance.range(.30,.62),phase+1.7,54,24+i%4);
    }
  }

  // Fine satellite traces and dotted arcs create the reference's layered depth.
  for(let i=0;i<9;i++){
    const axis=direction(), side=unit(cross(axis,[0,1,0]));
    const origin=add(center,mul(direction(),scale*chance.range(.22,.58)));
    const count=72;
    for(let j=0;j<count;j++){
      const t=j/(count-1), angle=t*Math.PI*2+chance.range(-.01,.01);
      const radius=scale*(.16+.22*t);
      const p=add(add(origin,mul(axis,(t-.5)*scale*.7)),
        add(mul(side,Math.cos(angle)*radius),mul(unit(cross(axis,side)),Math.sin(angle)*radius*.48)));
      push(p,chance.range(.48,1.25),chance.range(.48,.82),chance.range(.12,.34),29+i%3);
    }
  }
  return new Float32Array(output);
}
