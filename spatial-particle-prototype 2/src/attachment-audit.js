import { classify } from "./intersections.js";
import { clamp, dot, length, sub } from "./math.js";

function bounds(face) {
  return [0, 1, 2].map(axis => {
    const values = face.vertices.map(vertex => vertex.p[axis]);
    return [Math.min(...values) - 1e-6, Math.max(...values) + 1e-6];
  });
}

export function checkExtensionIntersections(meshes, extensionId) {
  const extension = meshes[extensionId];
  const boxes = meshes.map(mesh => mesh.faces.map(bounds));
  const found = [];
  for (const [i,a] of extension.faces.entries()) {
    const box = boxes[extensionId][i];
    for (const mesh of meshes) for (const [j,b] of mesh.faces.entries()) {
      if (extension === mesh && j <= i) continue;
      if (!box.every(([lo,hi],axis) => {
        const [otherLo,otherHi] = boxes[mesh.patch.id][j][axis];
        return lo <= otherHi && hi >= otherLo;
      })) continue;
      const contact = classify(a,b);
      if (!contact || (contact.type !== "overlap" && contact.type !== "crossing")) continue;
      const common = a.vertices.filter(vertex => b.vertices.includes(vertex));
      const onSeam = common.length === 2 && contact.segment &&
        contact.segment.every(p => common.some(vertex => length(sub(p,vertex.p)) < 1e-5));
      if (!onSeam) found.push({ extension: i, patch: mesh.patch.id, face: j, kind: contact.type });
    }
  }
  return found;
}

export function auditAttachment(scene) {
  const {parentId,extensionId} = scene.joint;
  const parent = scene.meshes[parentId], extension = scene.meshes[extensionId];
  const ids = new Map(), edges = new Map(), faceKeys = new Set();
  let duplicateFaces = 0;
  for (const mesh of [parent,extension]) for (const face of mesh.faces) {
    for (const v of face.vertices) if (!ids.has(v)) ids.set(v,ids.size);
    const faceKey = face.vertices.map(v=>ids.get(v)).sort((a,b)=>a-b).join("/");
    if (faceKeys.has(faceKey)) duplicateFaces++;
    faceKeys.add(faceKey);
    for (let i = 0; i < 3; i++) {
      const a = face.vertices[i], b = face.vertices[(i+1)%3];
      const na = ids.get(a), nb = ids.get(b), key = Math.min(na,nb) + "/" + Math.max(na,nb);
      if (!edges.has(key)) edges.set(key,[]);
      edges.get(key).push({a,b,face,patch:mesh.patch.id});
    }
  }
  const seam = [...edges.values()].filter(uses => uses.some(e=>e.patch===parentId) &&
    uses.some(e=>e.patch===extensionId));
  const around = new Map();
  const adjacent = new Map(extension.faces.map(face=>[face,[]]));
  let windingIssues = 0, nonManifoldEdges = 0;
  for (const uses of edges.values()) {
    if (uses.length > 2) nonManifoldEdges++;
    if (uses.length !== 2) continue;
    const [a,b] = uses;
    if (a.a !== b.b || a.b !== b.a) windingIssues++;
    if (a.patch === extensionId && b.patch === extensionId) {
      adjacent.get(a.face).push(b.face);
      adjacent.get(b.face).push(a.face);
    }
  }
  for (const [a,b] of seam) {
    const uses = {a,b};
    for (const vertex of [a.a,a.b]) {
      if (!around.has(vertex)) around.set(vertex,[]);
      around.get(vertex).push(uses);
    }
  }
  const ends = [...around.entries()].filter(([,uses])=>uses.length === 1);
  const start = ends.sort(([a],[b]) => a.p[1] - b.p[1])[0]?.[0];
  const ordered = [], seen = new Set();
  for (let current = start; current; ) {
    const next = around.get(current).find(item=>!seen.has(item));
    if (!next) break;
    seen.add(next);
    const {a,b} = next;
    const end = a.a === current ? a.b : a.a;
    const degrees = Math.acos(clamp(dot(a.face.normal,b.face.normal),-1,1)) * 180 / Math.PI;
    ordered.push({start:current.p,end:end.p,degrees,parentNormal:a.face.normal,extensionNormal:b.face.normal});
    current = end;
  }
  const reached = new Set([extension.faces[0]]), queue = [extension.faces[0]];
  while (queue.length) for (const face of adjacent.get(queue.pop())) {
    if (!reached.has(face)) { reached.add(face); queue.push(face); }
  }
  return { sharedEdges: seam.length, sharedVertices: around.size,
    continuous: ends.length === 2 && ordered.length === seam.length &&
      [...around.values()].every(uses=>uses.length < 3),
    extensionFaces: extension.faces.length, connectedExtensionFaces: reached.size,
    area: extension.faces.reduce((sum,face)=>sum+face.area,0), windingIssues, duplicateFaces,
    nonManifoldEdges, seam:ordered, intersections:checkExtensionIntersections(scene.meshes,extensionId) };
}
