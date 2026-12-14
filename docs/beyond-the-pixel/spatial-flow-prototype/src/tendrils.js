import { rng } from "../../../press/pen.js";
import { add, cross, length, mul, sub, unit } from "../../spatial-particle-prototype/src/math.js";

// Seeded spatial pixel-stream grammar. Every strand is sampled as a family of
// offset dotted lanes, so the image reads as flowing pixel filaments, not ribbons.
export function buildTendrils(scene, seed) {
  const random = rng("pixel-organism-streams-v2:" + seed);
  const span = length(sub(scene.high, scene.low));
  const scale = Math.max(.82, Math.min(1.9, span * .235));
  const center = scene.target;
  const data = [];
  const push = (p, size, light, opacity, family) => {
    data.push(p[0], p[1], p[2], 0, 1, 0, size, light, opacity, family);
  };
  const randDir = () => {
    const a = random.range(-Math.PI, Math.PI);
    const y = random.range(-.82, .82);
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const frame = axis => {
    const helper = Math.abs(axis[1]) > .88 ? [1,0,0] : [0,1,0];
    const side = unit(cross(axis, helper));
    return [side, unit(cross(axis, side))];
  };
  const bezier = (a,b,c,d,t) => {
    const u=1-t;
    return add(add(mul(a,u*u*u),mul(b,3*u*u*t)),add(mul(c,3*u*t*t),mul(d,t*t*t)));
  };

  // A single current bends through space. Several neighbouring lanes follow it,
  // with controlled drift, gaps and occasional square-pixel bursts.
  function current(points, family, options={}) {
    const samples = options.samples ?? 190;
    const lanes = options.lanes ?? random.range(3,7);
    const width = options.width ?? scale * random.range(.018,.075);
    const phase = random.range(0,Math.PI*2);
    const basisAxis = unit(sub(points[3],points[0]));
    const [side, depth] = frame(basisAxis);
    const laneOffsets = Array.from({length:lanes},(_,i) => {
      const a=(i/lanes)*Math.PI*2+phase;
      return [Math.cos(a),Math.sin(a),random.range(.72,1.28)];
    });
    for(let i=0;i<samples;i++){
      const t=i/(samples-1);
      const p=bezier(points[0],points[1],points[2],points[3],t);
      const tangent=unit(sub(bezier(points[0],points[1],points[2],points[3],Math.min(1,t+.006)),
        bezier(points[0],points[1],points[2],points[3],Math.max(0,t-.006))));
      const [s,d]=frame(tangent);
      const envelope=.22+.78*Math.pow(Math.sin(Math.PI*t),.38);
      for(let lane=0;lane<lanes;lane++){
        const [cs,sn,variation]=laneOffsets[lane];
        const wave=Math.sin(t*randomWave+phase+lane*.31);
        const offset=width*envelope*variation;
        const q=add(p,add(mul(s,cs*offset+wave*width*.12),mul(d,sn*offset)));
        const skip=random.random() < (t<.08||t>.96 ? .34 : .10);
        if(skip) continue;
        const sparkle=random.random();
        const size=sparkle>.985 ? random.range(2.1,3.8) :
          sparkle>.83 ? random.range(1.05,1.8) : random.range(.48,1.08);
        const light=sparkle>.94 ? random.range(.88,1) : random.range(.52,.88);
        const opacity=(.25+.68*envelope)*random.range(.56,1);
        push(add(q,randDir().map(v=>v*scale*.002)),size,light,opacity,family);
      }
    }
  }
  let randomWave=5.4;

  // The central body is a knot of currents, not a single filled blob.
  const knots = Array.from({length:3},(_,i) =>
    add(center,[random.range(-.16,.16),random.range(-.2,.2),random.range(-.17,.17)].map(v=>v*scale)));
  for(let i=0;i<19;i++){
    const origin=knots[i%knots.length];
    const axis=randDir(), [side,depth]=frame(axis);
    const reach=scale*random.range(.72,1.72);
    const bend=scale*random.range(.20,.62);
    const start=add(origin,mul(axis,-reach*random.range(.08,.32)));
    const end=add(origin,mul(axis,reach));
    const c1=add(add(start,mul(axis,reach*.34)),mul(side,bend*random.range(-1,1)));
    const c2=add(add(end,mul(axis,-reach*.30)),add(mul(side,bend*random.range(-1,1)),mul(depth,bend*random.range(-.7,.7))));
    current([start,c1,c2,end],20+i%5,{samples:random.range(155,245),lanes:random.range(3,7),width:scale*random.range(.014,.052)});
    // Forks peel from the parent current and travel on a different depth plane.
    if(i%2===0){
      const t=random.range(.38,.72), fork=bezier(start,c1,c2,end,t);
      const forkAxis=unit(add(axis,mul(randDir(),.82))), forkReach=reach*random.range(.32,.68);
      const forkEnd=add(fork,mul(forkAxis,forkReach));
      const [fs,fd]=frame(forkAxis);
      current([fork,add(fork,mul(forkAxis,forkReach*.28)),
        add(forkEnd,add(mul(fs,random.range(-1,1)*bend),mul(fd,bend*.35))),forkEnd],
        25+i%4,{samples:random.range(72,126),lanes:random.range(2,5),width:scale*random.range(.009,.028)});
    }
  }

  // Long looping tendrils and nested return curls create the signature
  // calligraphic silhouettes visible in the reference.
  for(let i=0;i<9;i++){
    const axis=randDir(), [side,depth]=frame(axis);
    const origin=add(center,mul(randDir(),scale*random.range(.12,.46)));
    const radius=scale*random.range(.24,.64), turns=random.range(.72,1.55);
    const phase=random.range(0,Math.PI*2), samples=180;
    const lanes=random.range(3,6);
    for(let lane=0;lane<lanes;lane++){
      const laneRadius=radius*(.72+lane*.105);
      for(let j=0;j<samples;j++){
        const t=j/(samples-1), a=phase+t*turns*Math.PI*2;
        const r=laneRadius*(.28+.72*t);
        const p=add(add(origin,mul(axis,(t-.5)*scale*.92)),
          add(mul(side,Math.cos(a)*r),mul(depth,Math.sin(a)*r*.72)));
        if(random.random()<.13) continue;
        const bright=random.random();
        push(p,bright>.975?random.range(2.2,3.4):random.range(.48,1.18),
          bright>.91?random.range(.88,1):random.range(.42,.78),
          random.range(.18,.52),31+i%3);
      }
    }
  }

  // Sparse detached pixels trail away from the streams, like fragments shed
  // from a living digital structure. Their density follows the nearby currents.
  for(let i=0;i<2100;i++){
    const axis=randDir(), distance=scale*random.range(.18,1.05);
    const p=add(center,mul(axis,distance));
    const bias=random.random();
    if(bias<.58) continue;
    push(p,random.range(.38,1.05),random.range(.34,.76),random.range(.08,.28),35);
  }
  return new Float32Array(data);
}
