import { add, clamp, cross, dot, length, mix, mul, sub, unit } from "./math.js";
import { auditAttachment } from "./attachment-audit.js";
import { project } from "./camera.js";

export function rowsOf(mesh) {
  const rows = new Map();
  for (const f of mesh.faces) for (const v of f.vertices) {
    if (!/^(extension|weave):/.test(v.key)) continue;
    const [,row,column] = v.key.split(":").map(Number);
    if (!rows.has(row)) rows.set(row,[]);
    rows.get(row)[column] = v.p;
  }
  return rows;
}

const pointSegment = (p,a,b) => {
  const v=sub(b,a);
  return length(sub(p,add(a,mul(v,clamp(dot(sub(p,a),v)/(dot(v,v)||1))))));
};
function pointTriangle(p,face){
  const [a,b,c]=face.vertices.map(v=>v.p), n=face.normal;
  const d=dot(sub(p,a),n), q=sub(p,mul(n,d));
  const side=(a,b)=>dot(cross(sub(b,a),sub(q,a)),n);
  return Math.min(side(a,b),side(b,c),side(c,a))>=0 ? Math.abs(d) :
    Math.min(pointSegment(p,a,b),pointSegment(p,b,c),pointSegment(p,c,a));
}

function vertexClearance(scene,rows,clearance){
  const faces=scene.faces.filter(f=>f.patch.id!==scene.joint.extensionId).map(face=>({face,
    box:[0,1,2].map(i=>[Math.min(...face.vertices.map(v=>v.p[i])),Math.max(...face.vertices.map(v=>v.p[i]))])}));
  let min=.65, location;
  for(const [row,vertices] of rows){
    if(row<=clearance)continue;
    for(const [column,p] of vertices.entries())for(const {face,box} of faces){
      if(!box.every(([lo,hi],i)=>lo<=p[i]+min&&hi>=p[i]-min))continue;
      const distance=pointTriangle(p,face);
      if(distance<min){ min=distance;location={row,column,patch:face.patch.id,p}; }
    }
  }
  return {distance:min,location};
}

// Mesh the missing material only for the diagnostic. A line/triangle test
// against this virtual cap tells whether a material lane really transits it.
function portal(scene,rows){
  const parent=scene.meshes[scene.joint.parentId].patch, samples=[];
  for(let y=0;y<=34;y++)for(let x=0;x<=34;x++){
    const [u,v]=[.204+x*.464/34,.049+y*.492/34];
    const p=parent.point(u,v).p;
    samples.push({p,uv:[u,v],inside:parent.domain(u,v,p)<-.009});
  }
  const cap=[];
  for(let y=0;y<34;y++)for(let x=0;x<34;x++){
    const a=y*35+x,b=a+1,c=a+35,d=c+1;
    for(const ids of [[a,b,c],[b,d,c]]){
      const tri=ids.map(i=>samples[i]);
      if(tri.every(v=>v.inside))cap.push(tri);
    }
  }
  const hits=[];
  for(const column of [1,3,5,7,8]){
    for(let row=7;row<=Math.max(...rows.keys());row++){
      const p=rows.get(row-1)[column],q=rows.get(row)[column], dir=sub(q,p);
      for(const triangle of cap){
        const [a,b,c]=triangle.map(v=>v.p),e=sub(b,a),f=sub(c,a),h=cross(dir,f),det=dot(e,h);
        if(Math.abs(det)<1e-11)continue;
        const s=sub(p,a), v=dot(s,h)/det, k=cross(s,e), w=dot(dir,k)/det, t=dot(f,k)/det;
        if(t<0||t>1||v<0||w<0||v+w>1)continue;
        hits.push({column,row,p:add(p,mul(dir,t)),uv:triangle[0].uv.map((u,i)=>
          u*(1-v-w)+v*triangle[1].uv[i]+w*triangle[2].uv[i])});
      }
    }
  }
  return { capTriangles:cap.length,hits };
}

export function interwovenAudit(scene) {
  const mesh=scene.meshes[scene.joint.extensionId], rows=rowsOf(mesh);
  const stations=[.26,.49,.66,.78,.93].map(t=>{
    const row=Math.round(Math.max(...rows.keys())*t), p=rows.get(row);
    const directions=[1,5,8].map(c=>unit(sub(rows.get(row+1)[c],rows.get(row-1)[c])));
    const angle=(a,b)=>Math.acos(clamp(dot(a,b),-1,1))*180/Math.PI;
    return {t,row,width:length(sub(p[9],p[0])),shoulderAngle:angle(directions[0],directions[2]),
      leftToMiddle:angle(directions[0],directions[1]),middleToRight:angle(directions[1],directions[2]),directions};
  });
  let degenerate=0, skinny=0;
  for(const face of mesh.faces){
    const [a,b,c]=face.vertices.map(v=>v.p), longest=Math.max(length(sub(b,a)),length(sub(c,b)),length(sub(a,c)));
    if(face.area<1e-10||!Number.isFinite(face.area))degenerate++;
    if(2*face.area/(longest*longest)<.025)skinny++;
  }
  return {...auditAttachment(scene),stations,degenerate,skinny,
    vertexClearanceAwayFromWeld:vertexClearance(scene,rows,6),portal:portal(scene,rows)};
}

export function depthRaster(scene,camera,width,height) {
  const [parent,extension]=[scene.joint.parentId,scene.joint.extensionId].map(id=>{
    const cells=new Float64Array(width*height).fill(Infinity);
    for(const f of scene.meshes[id].faces){
      const projected=f.vertices.map(v=>project(v.p,camera,width,height));
      if(!projected.every(Boolean))continue;
      const [a,b,c]=projected;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
      if(Math.abs(det)<1e-9)continue;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const dx=x+.5-c[0],dy=y+.5-c[1];
        const u=((b[1]-c[1])*dx+(c[0]-b[0])*dy)/det,v=((c[1]-a[1])*dx+(a[0]-c[0])*dy)/det,w=1-u-v;
        if(Math.min(u,v,w)<0)continue;
        const z=1/(u/a[2]+v/b[2]+w/c[2]), i=y*width+x;
        if(z<cells[i])cells[i]=z;
      }
    }
    return cells;
  });
  const stats={extensionPixels:0,overlap:0,extensionNearer:0,parentNearer:0};
  const gaps=[];
  for(let i=0;i<extension.length;i++){
    if(!Number.isFinite(extension[i]))continue;
    stats.extensionPixels++;
    if(!Number.isFinite(parent[i]))continue;
    stats.overlap++;
    if(extension[i]<parent[i])stats.extensionNearer++;else stats.parentNearer++;
    gaps.push(Math.abs(parent[i]-extension[i]));
  }
  gaps.sort((a,b)=>a-b);
  return {parent,extension,stats:{...stats,overlapFraction:stats.overlap/Math.max(1,stats.extensionPixels),
    medianDepthGap:gaps[Math.floor(gaps.length/2)]??null}};
}
