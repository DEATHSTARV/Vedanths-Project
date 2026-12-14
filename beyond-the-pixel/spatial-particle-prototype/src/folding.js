import { add, cross, dot, length, mix, mul, smooth, sub, unit } from "./math.js";

const curve = (fold, along) => fold.offset + fold.skew * along * along + .09 * Math.sin(along * 3.7 + fold.phase);

export function foldSurface(base, folds, size) {
  let evaluate = base;
  for (const [order, fold] of folds.entries()) {
    const previous = evaluate;
    const [nx, ny] = fold.axis;
    const nominal = Math.hypot(nx * size[0], ny * size[1]);
    const at = (across, along) => previous(nx * across - ny * along, ny * across + nx * along);
    const spacing = .04, start = -1.88, count = 95;
    const frames = Array.from({ length: count }, (_, i) => {
      const along = start + i * spacing, across = curve(fold, along);
      const tangent = sub(at(curve(fold, along + .01), along + .01), at(curve(fold, along - .01), along - .01));
      const derivative = sub(at(across + .01, along), at(across - .01, along));
      const side = unit(tangent);
      const planar = sub(derivative, mul(side, dot(derivative, side)));
      const acrossAxis = unit(planar);
      const measured = length(planar) / .02;
      const scale = Math.min(nominal * (order ? 1.16 : 1.34),
        Math.max(nominal * .62, measured));
      return { acrossAxis, normal: unit(cross(acrossAxis, side)), scale };
    });
    evaluate = (u, v) => {
      const point = previous(u, v);
      const along = -ny * u + nx * v;
      const across = nx * u + ny * v - curve(fold, along);
      const strength = 1 - smooth(fold.locality * .50, fold.locality, Math.abs(along - fold.center));
      if (across <= 0 || strength < .002) return point;

      const slot = Math.max(0, Math.min(count - 1.001, (along - start) / spacing));
      const index = Math.floor(slot), fraction = slot - index;
      const a = frames[index], b = frames[index + 1];
      const axis = unit(mix(a.acrossAxis, b.acrossAxis, fraction));
      const normal = unit(mix(a.normal, b.normal, fraction));
      const scale = a.scale + (b.scale - a.scale) * fraction;
      // The constant-curvature section has a finite radius. Beyond it,
      // the full width of the returning panel follows the outgoing tangent.
      const angle = fold.turn * strength * (.92 + .08 * Math.sin(along * 3 + fold.phase));
      const width = fold.spread * (.91 + .15 * Math.cos(along * 3 - fold.phase));
      const arc = Math.min(across, width), tail = across - arc;
      const turn = angle * arc / width, radius = width / angle;
      const flat = radius * Math.sin(turn) + tail * Math.cos(turn) - across;
      const rise = radius * (1 - Math.cos(turn)) + tail * Math.sin(turn);
      const influence = order === 0 ? 1 : .84;
      return add(point, add(mul(axis, flat * scale * influence), mul(normal, rise * scale * influence)));
    };
  }
  return evaluate;
}
