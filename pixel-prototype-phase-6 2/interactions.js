// Index only actual settled particles. One query looks at their physical
// spacing, accumulated neighbours, and the closest front from another root.
export function createNeighborhood(plan) {
  const unit = 16;
  const columns = Math.ceil(plan.width / unit);
  const rows = Math.ceil(plan.height / unit);
  const bins = Array.from({ length: columns * rows }, () => []);

  function add(particle) {
    bins[Math.floor(particle.y / unit) * columns + Math.floor(particle.x / unit)].push(particle);
  }

  function inspect(x, y, family, radius = 24) {
    let nearest = null, foreign = null, close = radius * radius, other = close;
    let crowd = 0, dx = 0, dy = 0;
    for (let row = Math.max(0, Math.floor((y - radius) / unit));
      row < Math.min(rows, Math.floor((y + radius) / unit) + 1); row++) {
      for (let col = Math.max(0, Math.floor((x - radius) / unit));
        col < Math.min(columns, Math.floor((x + radius) / unit) + 1); col++) {
        for (const mark of bins[row * columns + col]) {
          const ox = x - mark.x, oy = y - mark.y, length = ox * ox + oy * oy;
          if (length < close) { nearest = mark; close = length; }
          if (length < other && mark.family !== family) { foreign = mark; other = length; }
          if (length < 196) {
            crowd++;
            dx += ox;
            dy += oy;
          }
        }
      }
    }
    return { nearest, foreign, distance: Math.sqrt(close), foreignDistance: Math.sqrt(other), crowd, dx, dy };
  }

  return { add, inspect };
}

export function encounter(plan, local, front, pressure) {
  if (!local.foreign) return { allowed: true, join: false, score: 0 };
  const affinity = plan.joins[front.family][local.foreign.family];
  // Fronts may skim past one another. Even compatible fronts only attach
  // across openings where the local resistance lets both of them grow.
  const meeting = plan.pressure(local.foreign.x + 190, local.foreign.y + 280);
  const receptive = affinity > .29 && meeting > .56 && pressure + affinity * .27 > .62;
  const gap = receptive ? 4.1 : 21 + (1 - affinity) * 22;
  return {
    allowed: local.foreignDistance >= gap,
    join: receptive && local.foreignDistance < 10.8,
    score: receptive ? Math.max(0, 1 - local.foreignDistance / 42) * .45 : -.08
  };
}
