import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { generateScene } from "../src/scene.js";
import { auditAttachment } from "../src/attachment-audit.js";
import { add, mul } from "../src/math.js";
import { drawProfiles, drawScene, drawSurfaceAtlas } from "./draw.mjs";
import { measureMesh,selectPair,viewDepth } from "./measure.mjs";

const out = fileURLToPath(new URL("./proofs/",import.meta.url));
mkdirSync(out,{recursive:true});

function png(name) {
  const result = spawnSync("sips",["-s","format","png",out+name+".pdf","--out",out+name+".png"],
    { encoding:"utf8" });
  if(result.status!==0) throw new Error(result.stderr);
}

function audit(scene,version,common=scene) {
  const pair=selectPair(scene);
  const records=scene.meshes.map(mesh=>measureMesh(mesh,Boolean(scene.joint&&mesh.patch.id===pair[1])));
  const depth=viewDepth(scene,pair,common);
  const name="seed-"+scene.plan.seed+"-"+version;
  drawScene(scene,records,pair,depth,version,out+name+".pdf",common);
  png(name);
  console.log("Audited",scene.plan.seed,version,"pair",pair.map(id=>id+1));
  return { records,report:{ seed:scene.plan.seed, version, pair:pair.map(id=>id+1),
    crossSurfacePairWelded:Boolean(scene.joint), views:depth, surfaces:records.map(item=>item.report) } };
}

const first = [216,337,482,597,718].map(seed=>audit(generateScene(seed,"after"),"existing-refined").report);
const before=generateScene(863,"corrected"),after=generateScene(863,"folded");
const low=before.low.map((n,i)=>Math.min(n,after.low[i]));
const high=before.high.map((n,i)=>Math.max(n,after.high[i]));
const common={...before,low,high,target:mul(add(low,high),.5),framing:[...before.framing,...after.framing]};
const original=audit(before,"before",common), newest=audit(after,"after",common);
drawProfiles(before,after,original.records[before.joint.extensionId],newest.records[after.joint.extensionId],out+"seed-863-fold-profiles.pdf");
png("seed-863-fold-profiles");
drawSurfaceAtlas(newest.records[after.joint.parentId],newest.records[after.joint.extensionId],out+"seed-863-surface-atlas.pdf");
png("seed-863-surface-atlas");
writeFileSync(out+"mesh-report.json",JSON.stringify({ method:{
  curvature:"Per-face edge-length-weighted angle in radians divided by perpendicular centroid distances across each edge, measured within a patch",
  curvatureBinsRadPerModelUnit:[.8,4.5],
  materialOrientation:"Relative UV sign within each patch; on the welded extension the strip with inherited parent UVs is omitted from this check",
  thinHeightToLongestEdge:.025,degenerateArea:1e-10,
  nearReversalDegrees:150, spikeCandidate:"An edge of at least 65 degrees on a face with at most one neighbouring face having an edge of at least 40 degrees",
  intersections:"Triangle pair counts, not distinct folds; crossings and coplanar overlap tested separately within each patch",
  projection:"Independent parent and child triangle depth maps, 180 x 300; unrelated scene patches omitted from pair metric"
},scenes:[...first,original.report,newest.report],weld863:{
  before:auditAttachment(before),after:auditAttachment(after)
}},null,2)+"\n");
