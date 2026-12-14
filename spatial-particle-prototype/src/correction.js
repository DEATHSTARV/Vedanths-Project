import { add, clamp, cross, dot, length, mix, mul, smooth, sub, unit } from "./math.js";
import { triangulate } from "./mesh.js";
import { foldExtension } from "./attachment-fold.js";
import { weaveExtension } from "./attachment-weave.js";

const parentId = 0;
const extensionId = 6;
const opposingPanels = [2, 3, 4];

function hinge(point, center, angle, lift) {
  const [x, y, z] = sub(point, center);
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(center, [x * c + z * s + lift[0], y + lift[1], z * c - x * s + lift[2]]);
}

function separateLayers(meshes, plan) {
  return meshes.map(mesh => {
    const patch = mesh.patch;
    if (patch.id === parentId) {
      return triangulate({ ...patch,
        domain(u, v, p) {
          const y = v - .295;
          const x = u - .436 + y * .40;
          const aperture = Math.hypot(x / .238, y / .228);
          const edge = .96 + .11 * plan.fault(u * 11 + 68, v * 13 + 57) +
            .055 * Math.sin(v * 22 + u * 11);
          return Math.min(patch.domain(u, v, p), (aperture - edge) * .145);
        }
      });
    }
    if (!opposingPanels.includes(patch.id)) return mesh;
    const center = patch.point(0, 0).p;
    const movement = {
      2: { angle: -.23, lift: [-.28, .02, .13] },
      3: { angle: .23, lift: [.15, .18, -.35] },
      4: { angle: .16, lift: [.24, -.08, .07] }
    }[patch.id];
    return triangulate({ ...patch,
      point(u, v) {
        const point = patch.point(u, v);
        return { ...point, p: hinge(point.p, center, movement.angle, movement.lift) };
      }
    });
  });
}

function boundaryGraph(mesh) {
  const edges = new Map();
  for (const face of mesh.faces) for (let i = 0; i < 3; i++) {
    const a = face.vertices[i], b = face.vertices[(i + 1) % 3];
    const key = a.key < b.key ? a.key + "/" + b.key : b.key + "/" + a.key;
    if (edges.has(key)) edges.delete(key);
    else edges.set(key, { a, b, face, inside: face.vertices[(i + 2) % 3] });
  }
  const around = new Map();
  for (const edge of edges.values()) for (const vertex of [edge.a, edge.b]) {
    if (!around.has(vertex)) around.set(vertex, []);
    around.get(vertex).push(edge);
  }
  return { edges: [...edges.values()], around };
}

function outward(edge) {
  const [u, v] = edge.a.uv, [x, y] = edge.b.uv;
  const offset = edge.inside.uv.map((value, i) => value - edge.a.uv[i]);
  const delta = [x - u, y - v], size = Math.hypot(...delta);
  if (size < 1e-7) return [0, 0];
  const sign = delta[0] * offset[1] - delta[1] * offset[0] > 0 ? 1 : -1;
  return [delta[1] / size * sign, -delta[0] / size * sign];
}

function findSeam(mesh, target) {
  const { edges, around } = boundaryGraph(mesh);
  let best, bestRank = -Infinity;
  for (const edge of edges) {
    const middle = mix(edge.a.p, edge.b.p, .5);
    if (middle[1] < .13 || length(sub(middle, target)) > 1.02) continue;
    // Follow one retained outer rim. An aperture lip has a lower reach toward
    // the upper formation and is excluded by the location and tangent score.
    const track = (start, excluded) => {
      const chain = [], used = new Set([excluded]);
      let point = start, span = 0;
      while (span < .24 && chain.length < 13) {
        const next = around.get(point)?.filter(candidate => !used.has(candidate));
        if (next?.length !== 1) break;
        const nextEdge = next[0], end = nextEdge.a === point ? nextEdge.b : nextEdge.a;
        used.add(nextEdge);
        span += length(sub(end.p, point.p));
        chain.push({ end, edge: nextEdge });
        point = end;
      }
      return chain;
    };
    const left = track(edge.a, edge), right = track(edge.b, edge);
    const root = [...left.map(step => step.end).reverse(), edge.a, edge.b, ...right.map(step => step.end)];
    if (new Set(root).size !== root.length || root.length < 5) continue;
    const span = length(sub(root.at(-1).p, root[0].p));
    if (span < .34 || span > .72) continue;
    const [u, v] = edge.a.uv.map((n, i) => (n + edge.b.uv[i]) * .5);
    const [du, dv] = outward(edge);
    const tangent = unit(sub(mesh.patch.point(u + du * .025, v + dv * .025).p, middle));
    const toward = dot(tangent, unit(sub(target,middle)));
    const rank = -length(sub(middle,target)) + toward * .25 + middle[1] * .10
      - Math.abs(span - .48) * .38;
    if (rank <= bestRank) continue;
    best = { root, edges: [...left.map(step => step.edge).reverse(), edge, ...right.map(step => step.edge)],
      target, middle, span };
    bestRank = rank;
  }
  if (!best) throw new Error("Seed 863 parent rim has no suitable weld.");
  return best;
}

function buildExtension(parent, previous, seam, folded, interwoven) {
  const rows = 28;
  const crest = unit(sub(seam.target, seam.middle));
  const forks = seam.root.map((vertex, i) => {
    const adjacent = [seam.edges[i - 1], seam.edges[i]].filter(Boolean);
    const summed = adjacent.map(outward).reduce(([x, y], [u, v]) => [x + u, y + v], [0, 0]);
    const size = Math.hypot(...summed);
    const direction = size > 1e-6 ? summed.map(value => value / size) : outward(adjacent[0]);
    const [u, v] = vertex.uv;
    const analytic = parent.patch.point(u,v).p;
    const correction = sub(vertex.p,analytic);
    const evaluate = distance => add(parent.patch.point(u + distance * direction[0],
      v + distance * direction[1]).p, correction);
    const base = unit(sub(evaluate(.016), evaluate(-.016)));
    const normal = unit(adjacent.map(edge => edge.face.normal).reduce(add));
    const angle = dot(normal, crest) < 0 ? -1 : 1;
    const worldSpeed = Math.max(.42, length(sub(evaluate(.016), evaluate(-.016))) / .032);
    return { vertex, evaluate, base, normal: mul(normal,angle), worldSpeed };
  });
  const mid = forks[Math.floor(forks.length / 2)];
  const flow = unit(add(mul(mid.base, .46), mul(crest, .70)));
  const side = unit(sub(seam.root.at(-1).p, seam.root[0].p));
  const normal = unit(add(mid.normal, unit(cross(side, flow))));
  let grid = [seam.root];
  for (let row = 1; row <= rows; row++) {
    const t = row / rows;
    grid.push(forks.map((fork, index) => {
      const u = index / (forks.length - 1) * 2 - 1;
      const arm = t * (.85 + .085 * Math.sin(u * 2.5 + .45) - Math.abs(u) ** 2 * .17);
      const join = smooth(.055, .33, t);
      const curl = smooth(.23, 1, t);
      const angle = curl * (2.09 + .24 * Math.sin(u * 2));
      const roll = Math.max(0, arm - .25);
      const radius = .34;
      const tangent = Math.min(.25, arm) + radius * Math.sin(angle);
      const rising = radius * (1 - Math.cos(angle));
      const breadth = u * (.21 * Math.sin(t * Math.PI * .76) + .067 * join) * join;
      const p = add(add(fork.vertex.p, mul(flow, tangent)), add(
        mul(normal, rising), add(mul(side, breadth), mul([0, 1, 0], roll * .29 + join * .14))));
      // Begin with the actual parent continuation. Its first and second
      // derivatives carry the tangent and curvature through the welded rim.
      const continued = fork.evaluate(Math.min(arm, .32) / fork.worldSpeed);
      return { p: mix(continued, p, join), key: "extension:" + row + ":" + index,
        uv: [u, t], ridge: curl * .23, grain: fork.vertex.grain };
    }));
  }

  if (folded) grid = foldExtension(grid,seam,forks);
  if (interwoven) grid = weaveExtension(grid);
  const patch = { ...previous.patch, parent: parentId, center: grid[Math.round((grid.length - 1) * .58)][Math.floor(forks.length / 2)].p };
  const faces = [], edges = new Map();
  const keyOf = (a, b) => a.key < b.key ? a.key + "/" + b.key : b.key + "/" + a.key;
  function face(a, b, c) {
    const vertices = [a, b, c];
    const vector = cross(sub(b.p,a.p), sub(c.p,a.p));
    const area = length(vector) * .5;
    if (area < 1e-10) return;
    const item = { vertices, area, patch, normal: unit(vector), center: mul(add(add(a.p,b.p),c.p),1/3),
      curvature: 0, edge: false, contacts: {}, ridge: (a.ridge + b.ridge + c.ridge) / 3,
      grain: (a.grain + b.grain + c.grain) / 3 };
    faces.push(item);
    for (let i = 0; i < 3; i++) {
      const a = vertices[i], b = vertices[(i + 1) % 3], key = keyOf(a,b);
      const adjacent = edges.get(key);
      if (adjacent) {
        adjacent.interior = true;
        const bend = Math.acos(clamp(dot(item.normal,adjacent.item.normal),-1,1));
        item.curvature = Math.max(item.curvature,bend);
        adjacent.item.curvature = Math.max(adjacent.item.curvature,bend);
      } else edges.set(key,{ a,b,item });
    }
  }
  const flip = seam.edges[0].a === seam.root[0];
  const push = (a,b,c) => flip ? face(a,c,b) : face(a,b,c);
  for (let y = 0; y < grid.length - 1; y++) for (let x = 0; x < forks.length - 1; x++) {
    const a = grid[y][x], b = grid[y][x+1], c = grid[y+1][x], d = grid[y+1][x+1];
    push(a,b,d); push(a,d,c);
  }
  const weld = new Set(seam.edges.map(({a,b})=>keyOf(a,b)));
  const boundaries = [];
  for (const [key, entry] of edges) {
    if (entry.interior || weld.has(key)) continue;
    entry.item.edge = true;
    boundaries.push([entry.a.p,entry.b.p]);
  }
  const shared = seam.edges.every(({a,b}) => edges.has(keyOf(a,b)));
  if (!shared) throw new Error("Seed 863 extension failed to share its parent edges.");
  const bends = seam.edges.map(({a,b,face}) =>
    Math.acos(clamp(dot(face.normal, edges.get(keyOf(a,b)).item.normal),-1,1)) * 180 / Math.PI);
  const tangentMedian = bends.sort((a,b)=>a-b)[Math.floor(bends.length / 2)];
  const parentBounds = parent.boundaries.filter(([a,b]) => !seam.edges.some(edge =>
    (edge.a.p === a && edge.b.p === b) || (edge.a.p === b && edge.b.p === a)));
  return { extension: { patch, faces, boundaries }, parent: { ...parent, boundaries: parentBounds },
    joint: { parentId, extensionId, center: seam.middle, tip: patch.center,
      edges: seam.edges.length, width: seam.span, tangentMedian, area: faces.reduce((sum,face)=>sum + face.area,0) }};
}

export function correct863(meshes, plan, folded = false, interwoven = false) {
  const corrected = separateLayers(meshes, plan);
  const parent = corrected[parentId];
  const previous = corrected[extensionId];
  const seam = findSeam(parent, previous.patch.point(0,0).p);
  const weld = buildExtension(parent, previous, seam, folded, interwoven);
  corrected[parentId] = weld.parent;
  corrected[extensionId] = weld.extension;
  return { meshes: corrected, joint: weld.joint };
}
