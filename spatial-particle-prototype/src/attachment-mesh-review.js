import { project } from "./camera.js";
import { dot } from "./math.js";

function meshPanel(scene, camera, diagnostic, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  const toPage = p => project(p,camera,width,height);
  const meshes = [scene.meshes[scene.joint.parentId],scene.meshes[scene.joint.extensionId]];
  const items = meshes.flatMap((mesh,i) => mesh.faces.map(face => ({
    face, i, center:toPage(face.center), vertices:face.vertices.map(v=>toPage(v.p))
  }))).filter(row=>row.center && row.vertices.every(Boolean)).sort((a,b)=>b.center[2]-a.center[2]);
  ctx.fillStyle = "#080f17"; ctx.fillRect(0,0,width,height);
  for (const {face,i,vertices} of items) {
    const tone = .43 + .58 * Math.abs(dot(face.normal,camera.direction));
    const color = (i ? [222,143,84] : [91,166,220]).map(channel=>Math.round(channel*tone));
    ctx.fillStyle = "rgb(" + color.join(",") + ")";
    ctx.strokeStyle = i ? "#593721" : "#27495e";
    ctx.lineWidth = .45;
    ctx.beginPath(); ctx.moveTo(vertices[0][0],vertices[0][1]);
    ctx.lineTo(vertices[1][0],vertices[1][1]); ctx.lineTo(vertices[2][0],vertices[2][1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const {start,end} of diagnostic.seam) {
    const a = toPage(start), b = toPage(end);
    if (!a || !b) continue;
    ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]);
    ctx.strokeStyle = "#c6f988"; ctx.lineWidth = 2.7; ctx.stroke();
  }
  return canvas;
}

export function makeMeshComparison(versions,cameras) {
  const canvas = document.createElement("canvas");
  const w=358,h=478,gap=12,top=104,step=h+34;
  canvas.width=w*3+gap*4; canvas.height=top+step*2+100;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#101e2b"; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#e8f1fc"; ctx.font="bold 24px system-ui";
  ctx.fillText("Seed 863 · Welded fold geometry",gap,32);
  ctx.font="15px system-ui";
  for (const [i,[label,color]] of [
    ["Blue · parent", "#94d3ff"], ["Copper · extension", "#ffb375"], ["Green · shared seam", "#c6f988"]
  ].entries()) { ctx.fillStyle=color; ctx.fillText(label,gap+190*i,59); }
  const views = [["Side","meshSide"],["Three-quarter","meshQuarter"],["Seam close-up","attachment"]];
  for (const [row,{scene,audit}] of versions.entries()) for (const [col,[label,view]] of views.entries()) {
    const x=gap+col*(gap+w), y=top+row*step;
    ctx.fillStyle="#d0e1f1"; ctx.fillText((row ? "After" : "Before")+" · "+label,x,y-11);
    ctx.drawImage(meshPanel(scene,cameras[view],audit,w,h),x,y);
  }
  for (const [row,{audit}] of versions.entries()) {
    ctx.fillStyle="#d0e1f1"; ctx.font="16px system-ui";
    const angles = audit.seam.map(edge=>edge.degrees.toFixed(1)+"°").join("  ·  ");
    ctx.fillText((row ? "After" : "Before")+" · Normal change along edges 1–9 (lower endpoint first) · "+angles,
      gap,top+step*2+12+row*32);
  }
  return canvas;
}
