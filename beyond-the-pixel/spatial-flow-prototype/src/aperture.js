import { add, cross, dot, length, mul, sub, unit } from "../../spatial-particle-prototype/src/math.js";
import { locate } from "./trajectories.js";

const uvBox = [[.204,.668],[.049,.541]];
const resolution = 49;
const radius = .13;
const margin = .010;

export function measureAperture(scene, baseline) {
  const patch = scene.meshes[scene.joint.parentId].patch;
  const { index } = baseline, guide = baseline.paths[0], transit = baseline.audits[0].openings[0];
  const axis = unit(sub(locate(guide,transit.distance+.07),locate(guide,transit.distance-.07)));
  const horizontal = unit(cross(axis,[0,0,1])), vertical = cross(axis,horizontal);
  const directions = [[0,0],[-.5,0],[.5,0],[0,-.5],[0,.5],[-.35,.35],[.35,-.35]]
    .map(([a,b])=>unit(add(axis,add(mul(horizontal,a),mul(vertical,b)))));
  const du=(uvBox[0][1]-uvBox[0][0])/resolution, dv=(uvBox[1][1]-uvBox[1][0])/resolution;
  const cells=[], usable=[];
  for(let i=0;i<resolution;i++) for(let j=0;j<resolution;j++){
    const u=uvBox[0][0]+(i+.5)*du, v=uvBox[1][0]+(j+.5)*dv;
    const p=patch.point(u,v).p;
    if(patch.domain(u,v,p)>=-.009) continue;
    const a=sub(patch.point(u+du*.5,v).p,patch.point(u-du*.5,v).p);
    const b=sub(patch.point(u,v+dv*.5).p,patch.point(u,v-dv*.5).p);
    const normal=cross(a,b), area=length(normal);
    const local=sub(p,transit.p);
    if(Math.abs(dot(local,axis))>.24 || length(local)>.45 || Math.abs(dot(unit(normal),axis))<.28) continue;
    const clearance=index.clearance(p);
    const row={i,j,uv:[u,v],p,area,clearance,local:[dot(local,horizontal),dot(local,vertical),dot(local,axis)]};
    cells.push(row);
    if(clearance<margin) continue;
    let best=null;
    for(const direction of directions){
      if(Math.abs(dot(unit(normal),direction))<.27) continue;
      const from=add(p,mul(direction,-radius)), to=add(p,mul(direction,radius));
      if(index.hits(from,to).length) continue;
      let minimum=clearance;
      for(let k=-8;k<=8;k++) minimum=Math.min(minimum,index.clearance(add(p,mul(direction,k*radius/8))));
      const lower=minimum-radius/16;
      if(lower>=margin && (!best || lower>best.clearance)) best={direction,clearance:lower};
    }
    if(best) usable.push({...row,...best});
  }
  return {transit,axis,horizontal,vertical,radius,margin,cells,usable};
}
