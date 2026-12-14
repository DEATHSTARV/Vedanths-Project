import { rng } from "../../../press/pen.js";
import { add, cross, dot, mix, mul, smooth, sub, unit } from "../../spatial-particle-prototype/src/math.js";
import { project } from "../../spatial-particle-prototype/src/camera.js";
import { auditPath, locate, route, spline } from "./trajectories.js";
import { openingCap } from "./spatial.js";
import { reviewCamera } from "./review.js";

const names = ["Opening transit", "Upper shoulder"];

function tangent(path, at) {
  return unit(sub(locate(path, Math.min(at + .006, path.total)), locate(path, Math.max(0, at - .006))));
}

function sampleBranch(guide, span, offset) {
  const [first,last] = span;
  const steps = Math.ceil((last - first) / .0027);
  return Array.from({length: steps + 1}, (_, i) => {
    const u = i / steps, at = first + (last - first) * u, p = locate(guide, at);
    if (i < 2) return p;
    return add(p, offset(u, at, tangent(guide, at)));
  });
}

function initialArc(guide, p) {
  let nearest = Infinity, arc = 0;
  for (let i=0;i<guide.points.length;i++) {
    const d = sub(guide.points[i],p), squared = dot(d,d);
    if (squared<nearest) { nearest = squared; arc = guide.distances[i]; }
  }
  return arc;
}

function openingBranch(guide, opening, chance, copy, scale) {
  const begin = chance.range(.044,.39), end = guide.total - chance.range(.005,.115);
  const sign = copy % 2 === 0 ? -1 : 1;
  const amplitudes = [chance.range(.027,.12),chance.range(.04,.13),chance.range(.05,.23)].map(n=>n*scale);
  const phase = chance.range(-.75,.75);
  return sampleBranch(guide, [begin,end], (u, at, direction) => {
    const across = unit(cross(direction, [.11,.32,.94])), deep = cross(direction, across);
    const bottleneck = 1 - .91 * Math.exp(-((at - opening) ** 2) / .019);
    const split = smooth(0,.22,u) * bottleneck;
    const curl = Math.sin(u * 8.1 + phase), later = smooth(.58,.93,u);
    const side = sign * amplitudes[0] * (.70 + .34 * curl) + Math.sin(u*9.5+phase) * amplitudes[1] * later;
    const depth = amplitudes[1] * Math.sin(u*7.25+phase+copy*.31) +
      sign * amplitudes[2] * later * (.70 + .3 * curl);
    return add(mul(across, split * side), mul(deep, split * depth));
  });
}

function shoulderBranch(guide, chance, copy, scale) {
  const begin = chance.range(.02,.40), end = guide.total - chance.range(.03,.35);
  const phase = chance.range(-1.2,1.2), sign = copy % 3 === 0 ? -1 : 1;
  const breadth = chance.range(.15,.49) * scale, depth = chance.range(.07,.45) * scale;
  return sampleBranch(guide, [begin,end], (u, at, direction) => {
    const across = unit(cross(direction,[.30,.12,.95])), down = cross(across,direction);
    const spread = smooth(.02,.64,u) * (1 - .65 * smooth(.69,.98,u));
    const focus = 1 - .64 * Math.exp(-((at -.73) ** 2) / .025);
    const a = u * chanceFrequency(copy) + phase;
    return add(mul(across, sign * breadth * spread * focus * (.36+.64*Math.sin(a))),
      mul(down, depth * spread * Math.sin(a*.70 + copy*.71)));
  });
}

const chanceFrequency = index => 3.8 + (index % 7) * .73;

// Releases and returns share the guide tangent at departure, then take
// different routes in world space. Smaller branches leave the detached wake.
function freeBranch(guide, chance, kind, scale) {
  const at = kind === "fragment" ? chance.range(.054,.36) : chance.range(.49,.91);
  const d = tangent(guide, at), origin = locate(guide, at);
  const side = unit(cross(d,[.06,.13,1])), back = cross(side,d);
  const azimuth = chance.range(-Math.PI,Math.PI);
  const sideways = add(mul(side, Math.cos(azimuth)), mul(back,Math.sin(azimuth)));
  const points = [origin, locate(guide, at + .014), add(origin, mul(d,.07))];
  if (kind === "return") {
    const peak = add(origin, mul(d,.31 + chance.range(0,.27)));
    const bend = add(peak,mul(sideways,chance.range(.24,.66)*scale));
    const turn = add(add(bend,mul(d,-chance.range(.32,.74))),mul(sideways,.15*scale));
    const home = locate(guide, chance.range(.11,.38));
    points.push(peak,bend,turn,mix(turn,home,.59),mix(turn,home,.89));
  } else {
    const spray = kind === "fragment" ? .63 : 1;
    const spin = mul(sideways, spray * scale * chance.range(.18,.54));
    const coast = add(add(origin,mul(d,.28*spray)),spin);
    points.push(add(add(origin,mul(d,.17)),mul(spin,.22)),coast,
      add(add(coast,mul(d,spray*chance.range(.13,.45))),mul(back,chance.range(-.24,.36)*scale)));
  }
  const curved = spline(points.slice(1));
  return [origin, ...curved];
}

function longBranch(guide, chance, index, kind, scale) {
  const tail = kind === "after-opening";
  const at = guide.total * (tail ? chance.range(.82,.91) : chance.range(.22,.57));
  const origin = locate(guide,at), direction = tangent(guide,at);
  const from = locate(guide,at+.004), lead = add(origin,mul(direction,.11));
  const shade = arcSpread(chance,index) * scale;
  const knots = tail ? [
    add(lead,[-.12,.04+shade*.19,.07]),
    [-1.04+shade*.33,-.64+shade*.49,1.41+shade*.26],
    [-1.23+shade*.25,-.85+shade*.67,1.51+shade*.2],
    [-1.09+shade*.29,-1.14+shade*.69,1.50+shade*.2]
  ] : [
    add(lead,[-.14,.16+shade*.21,.12]),
    [.98+shade*.38,1.12+shade*.39,1.66+shade*.30],
    [.59+shade*.44,.84+shade*.25,1.91+shade*.43],
    [.26+shade*.35,.42+shade*.32,1.93+shade*.33],
    [.43+shade*.31,.20+shade*.15,1.69+shade*.36]
  ];
  return [origin,...spline([from,lead,...knots])];
}

function arcSpread(chance, index) {
  return (index % 2 ? 1 : -1) * chance.range(.16,.99);
}

function depthPass(path, opening, index, camera, parentId) {
  let behind;
  for (let s = opening + .035; s < path.total; s += .026) {
    const p = locate(path,s), depth = project(p,camera,900,1500)?.[2];
    const hits = index.hits(camera.eye,p).filter(hit=>hit.t<.998);
    if (!behind && hits.some(hit=>hit.patch===parentId && (1-hit.t)*depth>.12)) {
      behind = { p, s, depth, separation: (1-hits.find(hit=>hit.patch===parentId).t)*depth };
    }
    if (behind && !hits.length && s > behind.s + .16 && Math.abs(depth-behind.depth)>.16) {
      return { behind, visible:{p,s,depth}, depthChange:depth-behind.depth };
    }
  }
  return null;
}

export function developFlow(scene, baseline) {
  const guide = name => baseline.paths.find(path=>path.id===name);
  const main = guide(names[0]), shoulder = guide("Upper release"), wake = guide("Fold wake");
  const opening = baseline.audits[0].openings[0].distance;
  const index = baseline.index, cap = openingCap(scene);
  const rear = reviewCamera(scene, "rear");
  const families = names.map((name, id)=>({name,id,paths:[],rejections:0}));
  families[0].paths.push({ ...main, kind:"guide", stream:0, audit:baseline.audits[0], importance:1.22,
    depth:depthPass(main,opening,index,rear,scene.joint.parentId) });
  families[1].paths.push({ ...shoulder, kind:"guide", stream:1,
    audit:baseline.audits.find(a=>a.id===shoulder.id), importance:1.26 });
  const bundles = [
    {count:18, stream:0, kind:"transit", guide:main, points:(chance,i,scale)=>openingBranch(main,opening,chance,i,scale)},
    {count:16, stream:1, kind:"shoulder", guide:shoulder, points:(chance,i,scale)=>shoulderBranch(shoulder,chance,i,scale)},
    ...[[3,"return",shoulder],[6,"release",shoulder],[6,"fragment",wake]].map(([count,kind,base])=>
      ({count,kind,stream:1,guide:base,points:(chance,i,scale)=>freeBranch(base,chance,kind,scale)})),
    {count:9,stream:1,kind:"return-sweep",guide:shoulder,points:(chance,i,scale)=>longBranch(shoulder,chance,i,"return-sweep",scale)},
    {count:8,stream:0,kind:"after-opening",guide:main,points:(chance,i,scale)=>longBranch(main,chance,i,"after-opening",scale)}
  ];
  for (const bundle of bundles) for (let i=0; i<bundle.count; i++) {
    const group = families[bundle.stream], id = bundle.kind + "-" + (i+1);
    for (const scale of [1,.78,.56,.38,.24,.13,.07]) {
      const chance = rng("flow-family:"+scene.plan.seed+":"+id);
      const points = bundle.points(chance,i,scale);
      const path = route(id, bundle.stream, points, 0, 1, chance.range(.30,.70));
      const transit = bundle.kind === "transit";
      const audit = auditPath(path,index,transit ? cap : null);
      const depth = transit && audit.openings.length === 1 ?
        depthPass(path,audit.openings[0].distance,index,rear,scene.joint.parentId) : null;
      if (audit.collisions.length || audit.lowerClearance < .003 || (transit && !depth)) {
        group.rejections++;
        continue;
      }
      group.paths.push({ ...path, audit, depth, kind:bundle.kind, stream:bundle.stream,
        guide:bundle.guide.id, inheritedTangent:dot(unit(sub(points[1],points[0])),
          tangent(bundle.guide, initialArc(bundle.guide, points[0]))), importance:chance.range(.63,1.30) });
      break;
    }
  }
  return {families, paths:families.flatMap(group=>group.paths)};
}
