import { add, dot, mul, sub } from "../../spatial-particle-prototype/src/math.js";
import { cameraFor, pose, project } from "../../spatial-particle-prototype/src/camera.js";
import { locate } from "./trajectories.js";

export const views = ["front", "side", "three-quarter", "rear"];
export const stillDistance = 10.933;
export function reviewCamera(scene, view) {
  return reframe(pose(scene, view), scene.target, stillDistance);
}
export function reframe(camera, target, distance) {
  return { ...camera, target, distance, eye: add(target, mul(camera.direction, distance)) };
}
export function orbitCamera(scene, turn) {
  return reframe(cameraFor(scene, turn * Math.PI * 2, .15), scene.target, stillDistance);
}

export function routeEvidence(flow, scene) {
  const hero = flow.paths[0], opening = flow.audits[0].openings[0];
  const result = {};
  for (const view of views) {
    const camera = reviewCamera(scene, view), samples = [];
    for (let s = opening.distance + .015; s <= hero.total; s += .015) {
      const p = locate(hero, s), depth = project(p, camera, 900, 1500)[2];
      const hit = flow.index.hits(camera.eye, p)[0];
      const sample = { distance: s, p, depth, occluder: hit?.patch ?? null, depthBehind: hit ? depth * (1 - hit.t) : 0 };
      samples.push(sample);
    }
    const behind = samples.find((sample, i) => sample.occluder !== null && sample.occluder !== 6 &&
      sample.distance > opening.distance + .18 && sample.depthBehind > .18 && samples.slice(i + 12).some(s => s.occluder === null && Math.abs(s.depth - sample.depth) > .20));
    if (behind) {
      const reappeared = samples.find(sample => sample.distance > behind.distance + .18 &&
        sample.occluder === null && Math.abs(sample.depth - behind.depth) > .20);
      result[view] = { behind, reappeared, depthChange: reappeared.depth - behind.depth };
    }
  }
  return result;
}

export function tightCamera(camera, points, margin = 1.35) {
  const target = mul(points.reduce((sum, p) => add(sum, p), [0, 0, 0]), 1 / points.length);
  const distance = points.reduce((max, p) => {
    const d = sub(p, target);
    const viewSize = Math.max(Math.abs(dot(d, camera.side)) / .6, Math.abs(dot(d, camera.up)));
    return Math.max(max, dot(d, camera.direction) + camera.lens * viewSize * margin);
  }, .7);
  return reframe(camera, target, distance);
}

