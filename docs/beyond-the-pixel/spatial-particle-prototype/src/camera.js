import { add, sub, mul, dot, cross, unit, clamp, length } from "./math.js";

export const aspect = 9 / 16;
const lens = 1 / Math.tan(Math.PI / 9);

export function cameraFor(scene, azimuth, elevation, mode = "whole") {
  const direction = [Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation)];
  const target = mode === "detail" ? scene.plan.focus : scene.target;
  const side = unit(cross([0, 1, 0], direction)), up = cross(direction, side);
  const half = length(sub(scene.high, scene.low)) * .5;
  const need = scene.framing.map(point => {
    const delta = sub(point, target);
    const projected = Math.max(Math.abs(dot(delta, side)) / aspect, Math.abs(dot(delta, up)));
    return dot(delta, direction) + projected * lens / .90;
  }).sort((a, b) => a - b);
  // Crop into the composition slightly: the reference lets a few filaments
  // approach the frame edge instead of shrinking the organism into a small island.
  const fit = need[Math.floor(need.length * .986)] ?? 5;
  const distance = mode === "detail"
    ? Math.max(1.9, half * .82)
    : Math.max(fit * .84, half * 1.20);
  const eye = add(target, mul(direction, distance));
  return { eye, side, up, direction, distance, lens, target };
}

export function pose(scene, view) {
  if (view === "front") return cameraFor(scene, 0, 0);
  if (view === "side") return cameraFor(scene, Math.PI / 2, 0);
  if (view === "rear") return cameraFor(scene, Math.PI, 0);
  return cameraFor(scene, scene.plan.azimuth + .56, scene.plan.elevation + .11, view);
}

export function project(p, camera, width, height) {
  const relative = sub(p, camera.eye);
  const depth = -dot(relative, camera.direction);
  if (depth <= .10) return null;
  return [width / 2 + dot(relative, camera.side) * camera.lens * height / depth / 2,
    height / 2 - dot(relative, camera.up) * camera.lens * height / depth / 2, depth];
}

export const pitch = angle => clamp(angle, -1.38, 1.38);
