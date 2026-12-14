import { png } from "../../pixel-prototype/export.js";
import { cameraFor, pose } from "./camera.js";
import { add, mul } from "./math.js";
import { auditAttachment } from "./attachment-audit.js";
import { makeMeshComparison } from "./attachment-mesh-review.js";

const angles = ["front", "side", "three-quarter", "rear"];
const proofSeeds = [216, 337, 482, 597, 718, 863];

function sheet(title, columns, rows, w = 244, h = 407) {
  const canvas = document.createElement("canvas");
  const gap = 12, top = 67, step = h + 37;
  canvas.width = columns * (w + gap) + gap;
  canvas.height = top + step * rows;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0d1521"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e0ecfb"; ctx.font = "bold 22px system-ui"; ctx.fillText(title, gap, 30);
  return { canvas, insert(image, x, y, label) {
    const left = gap + x * (w + gap), upper = top + y * step;
    ctx.drawImage(image,left,upper,w,h);
    ctx.fillStyle = "#d0e0f5"; ctx.font = "13px system-ui"; ctx.fillText(label,left,upper - 10);
  }};
}

async function save(file, blob, folded) {
  const response = await fetch((folded ? "/save-fold/" : "/save-correction/") + file, { method: "POST", body: blob });
  if (!response.ok) throw new Error("Start the prototype server with --proofs to save the 863 correction.");
}

function sharedFraming(before, after) {
  const low = before.low.map((n, i) => Math.min(n, after.low[i]));
  const high = before.high.map((n, i) => Math.max(n, after.high[i]));
  return { plan: before.plan, low, high, target: mul(add(low,high),.5), framing: [...before.framing,...after.framing] };
}

function closeCamera(common, target, azimuth, distance, elevation = .10) {
  const camera = cameraFor({ ...common, plan: { ...common.plan, focus: target } }, azimuth, elevation, "detail");
  return { ...camera, distance, eye: add(target,mul(camera.direction,distance)) };
}

async function hash(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    value => value.toString(16).padStart(2,"0")).join("");
}

export async function review863(load, capture, progress, folded = false) {
  progress("Comparing the saved refinement with the attachment correction…");
  const beforeVersion = folded ? "corrected" : "after", afterVersion = folded ? "folded" : "corrected";
  const before = load(863,beforeVersion), after = load(863,afterVersion);
  const common = sharedFraming(before,after);
  const comparison = sheet(folded ? "Seed 863 · Folded continuation · Point rendering" : "Seed 863 · Fold attachment and depth correction",6,2,216,360);
  const isolation = sheet("Seed 863 · Individual surface isolation",3,2);
  const contact = sheet("Beyond the Pixel · Stage 2 · Seed 863 correction",3,2,290,483);
  const cameras = Object.fromEntries(angles.map(angle => [angle,pose(common,angle)]));
  const joint = after.joint;
  const attachment = add(mul(joint.center, .66),mul(joint.tip,.34));
  cameras.attachment = closeCamera(common,attachment,.96,2.15,.19);
  cameras["attachment-side"] = closeCamera(common,attachment,1.67,2.20,.22);
  cameras.parent = closeCamera(common,before.plan.focus,.78,3.65);
  cameras.rearPanel = closeCamera(common,before.plan.focus,2.63,3.85);
  cameras.extension = closeCamera(common,attachment,1.67,2.46,.22);
  if (folded) {
    cameras.attachment = closeCamera(common,attachment,-1.13,2.35,.46);
    cameras["attachment-side"] = closeCamera(common,attachment,2.19,2.27,-.23);
    cameras.extension = closeCamera(common,attachment,-1.12,2.38,.45);
  }
  const meshFocus = add(mul(joint.center,.77),mul(before.plan.focus,.23));
  cameras.meshSide = closeCamera(common,meshFocus,Math.PI/2,4.55,.09);
  cameras.meshQuarter = closeCamera(common,meshFocus,.72,4.55,.14);
  const checks = [];
  const audits = folded ? [before,after].map(scene => ({scene,audit:auditAttachment(scene)})) : [];
  if (audits.some(({audit}) => !audit.continuous || audit.windingIssues || audit.duplicateFaces ||
    audit.nonManifoldEdges || audit.intersections.length || audit.connectedExtensionFaces !== audit.extensionFaces)) {
    throw new Error("The folded attachment did not pass the geometry checks.");
  }

  for (const [row,version] of ["before","after"].entries()) {
    const scene = load(863,row ? afterVersion : beforeVersion);
    const title = row ? "After" : "Before";
    const reference = row ? after : before;
    const sampleHash = await hash(scene.points);
    const originalHash = await hash(reference.points);
    const serial = value => new Float64Array(value.faces.flatMap(face =>
      [face.patch.id, ...face.vertices.flatMap(vertex => vertex.p)]));
    const geometryHash = await hash(serial(scene));
    const geometryRepeat = geometryHash === await hash(serial(reference));
    let artworkHash;
    for (const [i,name] of [...angles,"attachment","attachment-side"].entries()) {
      const view = await capture(cameras[name]);
      comparison.insert(view.canvas,i,row,title + " · " + name.replace("-", " "));
      await save(version + "/" + name + ".png",view.blob,folded);
      if (name === "three-quarter") {
        artworkHash = await hash(await view.blob.arrayBuffer());
        if (row) contact.insert(view.canvas,2,1,"Seed 863 · Corrected");
      }
    }
    for (const [i,[name,id,label,camera]] of [
      ["parent-only", joint.parentId, "Parent opening", "parent"],
      ["extension-only", joint.extensionId, "Upper extension", "extension"],
      ["rear-only", 3, "Rear primary", "rearPanel"]
    ].entries()) {
      const view = await capture(cameras[camera],0,id);
      isolation.insert(view.canvas,i,row,title + " · " + label);
      await save(version + "/" + name + ".png",view.blob,folded);
    }
    const repeat = await capture(cameras["three-quarter"]);
    checks.push({ version, pointCount: scene.points.length / 10, geometryHash, pointsHash: sampleHash,
      pointsRepeat: sampleHash === originalHash, geometryRepeat, pngHash: artworkHash,
      cameraRepeat: artworkHash === await hash(await repeat.blob.arrayBuffer()) });
  }
  for (const [i,seed] of (folded ? [] : proofSeeds.slice(0,-1)).entries()) {
    const response = await fetch("refinement/after/seed-" + seed + "-three-quarter.png");
    if (!response.ok) throw new Error("An archived refinement image is missing for seed " + seed);
    const image = await createImageBitmap(await response.blob());
    contact.insert(image,i % 3,Math.floor(i/3),"Seed " + seed + " · Existing refined");
    image.close();
  }
  await save("comparison.png",await png(comparison.canvas),folded);
  await save("isolation.png",await png(isolation.canvas),folded);
  if (folded) {
    await save("mesh-comparison.png",await png(makeMeshComparison(audits,cameras)),true);
    await save("metrics.json",JSON.stringify({ joint, checks, attachment:audits.map(entry=>entry.audit) },null,2),true);
  } else {
    await save("contact-sheet.png",await png(contact.canvas));
    await save("metrics.json",JSON.stringify({ joint, checks, reusedContactSheetSeeds: proofSeeds.slice(0,-1) },null,2));
  }
  progress(folded ? "Seed 863 folded seam comparison saved" : "Seed 863 correction and six-seed contact sheet saved");
}
