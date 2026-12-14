import { classify } from "../src/intersections.js";
import { add, clamp, cross, dot, length, mul, sub, unit } from "../src/math.js";
import { pose, project } from "../src/camera.js";

const degrees = n => n * 180 / Math.PI;
const radiansBetween = (a,b) => Math.acos(clamp(dot(a,b),-1,1));
export const categories = ["flat","bend","crease"];
export const category = rate => rate < .8 ? "flat" : rate < 4.5 ? "bend" : "crease";

function quantile(sorted, t) {
  const n = t*(sorted.length-1);
  return sorted.length ? sorted[Math.floor(n)]*(1-(n%1)) + sorted[Math.ceil(n)]*(n%1) : null;
}

function stats(values) {
  const sorted = values.slice().sort((a,b)=>a-b);
  return { count:sorted.length, median:quantile(sorted,.5), p90:quantile(sorted,.9), max:sorted.at(-1) ?? null };
}

const areaOf = faces => faces.reduce((sum,face)=>sum+face.area,0);
const fractions = (faces,measure) => {
  const area = areaOf(faces), counts = Object.fromEntries(categories.map(name=>[name,0]));
  for (const face of faces) counts[category(measure.get(face).rate)] += face.area;
  return Object.fromEntries(categories.map(name=>[name,area ? counts[name]/area : 0]));
};

function selfContacts(mesh) {
  const sort = mesh.faces.map((face,id)=>({
    id, face, bounds:[0,1,2].map(i=>{
      const coords=face.vertices.map(v=>v.p[i]);
      return [Math.min(...coords)-1e-6,Math.max(...coords)+1e-6];
    })
  })).sort((a,b)=>a.bounds[0][0]-b.bounds[0][0]);
  const counts={crossing:0,overlap:0}, examples=[];
  for (const [i,a] of sort.entries()) for(let j=i+1;j<sort.length;j++){
    const b=sort[j];
    if(b.bounds[0][0]>a.bounds[0][1]) break;
    if(![1,2].every(axis=>a.bounds[axis][0]<=b.bounds[axis][1] &&
      b.bounds[axis][0]<=a.bounds[axis][1])) continue;
    const result=classify(a.face,b.face);
    if (!result || !Object.hasOwn(counts,result.type)) continue;
    const shared=a.face.vertices.filter(vertex=>b.face.vertices.includes(vertex));
    if (result.segment && shared.length===2 &&
      result.segment.every(p=>shared.some(vertex=>length(sub(p,vertex.p))<1e-5))) continue;
    counts[result.type]++;
    if(examples.length<30) examples.push({ faces:[a.id,b.id],kind:result.type,
      center:result.segment ? mul(add(...result.segment),.5) : a.face.center });
  }
  return { ...counts,examples };
}

const extensionDepth = vertex => vertex.key.startsWith("extension:") ? vertex.uv[1] : 0;
const faceDepth = face => face.vertices.reduce((sum,vertex)=>sum+extensionDepth(vertex),0)/3;

export function measureMesh(mesh, weldedExtension = false) {
  const edges=new Map(), ids=new Map(), faceSet=new Set(), measure=new Map();
  const winding=[], thin=[], degenerate=[], uvSign=[0,0];
  let duplicateFaces=0, nonmanifold=0;
  for(const [i,face] of mesh.faces.entries()){
    measure.set(face,{ id:i, numerator:0, denominator:0, neighbours:[], rate:0, maxAngle:0 });
    for(const vertex of face.vertices) if(!ids.has(vertex)) ids.set(vertex,ids.size);
    const key=face.vertices.map(v=>ids.get(v)).sort((a,b)=>a-b).join("/");
    if(faceSet.has(key)) duplicateFaces++;
    faceSet.add(key);
    const [a,b,c]=face.vertices.map(vertex=>vertex.p);
    const longest=Math.max(length(sub(b,a)),length(sub(c,b)),length(sub(a,c)));
    if(face.area<1e-10 || !Number.isFinite(face.area)) degenerate.push(i);
    if(2*face.area/(longest*longest||1)<.025) thin.push(i);
    if(!weldedExtension || face.vertices.every(vertex=>vertex.key.startsWith("extension:"))){
      const [uv0,uv1,uv2]=face.vertices.map(vertex=>vertex.uv);
      const sign=(uv1[0]-uv0[0])*(uv2[1]-uv0[1])-(uv1[1]-uv0[1])*(uv2[0]-uv0[0]);
      if(Math.abs(sign)>1e-10) uvSign[sign>0?1:0]++;
    }
    for(let j=0;j<3;j++){
      const a=face.vertices[j],b=face.vertices[(j+1)%3];
      const x=ids.get(a),y=ids.get(b), key=Math.min(x,y)+":"+Math.max(x,y);
      if(!edges.has(key)) edges.set(key,[]);
      edges.get(key).push({a,b,face});
    }
  }
  const hinges=[];
  for(const uses of edges.values()){
    if(uses.length>2) nonmanifold++;
    if(uses.length!==2)continue;
    const [a,b]=uses, aa=measure.get(a.face),bb=measure.get(b.face);
    if(a.a!==b.b || a.b!==b.a)winding.push([aa.id,bb.id]);
    const angle=radiansBetween(a.face.normal,b.face.normal), t=unit(sub(a.b.p,a.a.p));
    const edgeLength=length(sub(a.b.p,a.a.p));
    const distance=length(cross(sub(a.face.center,a.a.p),t))+length(cross(sub(b.face.center,a.a.p),t));
    hinges.push({angle,aa,bb,faces:[a.face,b.face]});
    for(const [here,there] of [[aa,bb],[bb,aa]]){
      here.numerator+= angle * edgeLength;
      here.denominator+= Math.max(distance,1e-6) * edgeLength;
      here.maxAngle=Math.max(here.maxAngle,degrees(angle));
      here.neighbours.push(there);
    }
  }
  const spikes=[];
  for(const [face,m] of measure){
    m.rate=m.denominator ? m.numerator/m.denominator : 0;
    if(m.maxAngle>=65 && m.neighbours.filter(other=>other.maxAngle>=40).length <= 1) {
      spikes.push({face:m.id,center:face.center,adjacentAngle:m.maxAngle});
    }
  }
  const byBand = weldedExtension ? [0,1,2,3].map(i=>{
    const faces=mesh.faces.filter(face=>Math.min(3,Math.floor(faceDepth(face)*4))===i);
    const angles=hinges.filter(hinge=>Math.min(3,Math.floor(
      (faceDepth(hinge.faces[0])+faceDepth(hinge.faces[1]))*2))===i).map(edge=>degrees(edge.angle));
    return { interval:[i/4,(i+1)/4],area:areaOf(faces),fractionByArea:fractions(faces,measure),adjacentAngles:stats(angles) };
  }) : null;
  const report={
    id:mesh.patch.id+1,kind:mesh.patch.kind,triangles:mesh.faces.length,area:areaOf(mesh.faces),
    fractionByArea:fractions(mesh.faces,measure),curvatureRate:stats([...measure.values()].map(m=>m.rate)),
    adjacentAngles:stats(hinges.map(hinge=>degrees(hinge.angle))),byBand,
    integrity:{ windingMismatches:winding.length, materialOrientationSignMismatches:Math.min(...uvSign),
      nonManifoldEdges:nonmanifold, duplicateFaces, degenerateFaces:degenerate.length,
      thinTriangles:thin.length, nearReversals:hinges.filter(edge=>degrees(edge.angle)>=150).length,
      spikeCandidates:spikes.length, spikeExamples:spikes.slice(0,20), selfContacts:selfContacts(mesh) }
  };
  return { mesh,measure,report };
}

export function selectPair(scene) {
  if(scene.joint)return [scene.joint.parentId,scene.joint.extensionId];
  const parent=scene.meshes.find(mesh=>mesh.patch.id===0);
  const related=scene.meshes.filter(mesh=>mesh.patch.parent===parent.patch.id&&mesh.patch.kind==="secondary");
  return [parent.patch.id,related.sort((a,b)=>areaOf(b.faces)-areaOf(a.faces))[0].patch.id];
}

function depthMap(mesh,camera,width,height){
  const buffer=new Float64Array(width*height).fill(Infinity);
  for(const face of mesh.faces){
    const [a,b,c]=face.vertices.map(v=>project(v.p,camera,width,height));
    if(!a||!b||!c)continue;
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
    const right=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
    const bottom=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    if(Math.abs(det)<1e-9)continue;
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const dx=x+.5-c[0],dy=y+.5-c[1];
      const u=((b[1]-c[1])*dx+(c[0]-b[0])*dy)/det;
      const v=((c[1]-a[1])*dx+(a[0]-c[0])*dy)/det;
      const w=1-u-v;
      if(Math.min(u,v,w)<0)continue;
      const z=1/(u/a[2]+v/b[2]+w/c[2]);
      const id=y*width+x;
      buffer[id]=Math.min(z,buffer[id]);
    }
  }
  return buffer;
}

export function viewDepth(scene,[a,b],cameraScene=scene){
  return Object.fromEntries(["front","side","three-quarter","rear"].map(view=>{
    const camera=pose(cameraScene,view), width=180,height=300;
    const parent=depthMap(scene.meshes[a],camera,width,height), child=depthMap(scene.meshes[b],camera,width,height);
    let parentPixels=0,extensionPixels=0,overlap=0,extensionNearer=0;
    const gaps=[];
    for(let i=0;i<parent.length;i++){
      const p=parent[i],c=child[i];
      if(Number.isFinite(p))parentPixels++;
      if(Number.isFinite(c))extensionPixels++;
      if(!Number.isFinite(c)||!Number.isFinite(p))continue;
      overlap++; if(c<p)extensionNearer++; gaps.push(Math.abs(p-c));
    }
    return [view,{parentPixels,extensionPixels,sharedPixels:overlap,
      extensionOverlap:overlap/Math.max(extensionPixels,1),extensionNearerInOverlap:overlap?extensionNearer/overlap:null,
      medianDepthGap:stats(gaps).median}];
  }));
}
