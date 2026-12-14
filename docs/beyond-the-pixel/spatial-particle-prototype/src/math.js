export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, n) => [a[0] * n, a[1] * n, a[2] * n];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = a => Math.hypot(...a);
export const unit = a => mul(a, 1 / (length(a) || 1));
export const mix = (a, b, t) => add(a, mul(sub(b, a), t));
export const clamp = (t, low = 0, high = 1) => Math.min(high, Math.max(low, t));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function frame(normal, roll) {
  const z = unit(normal);
  const u = unit(cross(Math.abs(z[1]) > .89 ? [1, 0, 0] : [0, 1, 0], z));
  const v = cross(z, u);
  return [add(mul(u, Math.cos(roll)), mul(v, Math.sin(roll))),
    add(mul(v, Math.cos(roll)), mul(u, -Math.sin(roll))), z];
}
