import { add, dot, mul, smooth, sub, unit } from "./math.js";

export function foldExtension(grid, seam, forks) {
  const center = forks[Math.floor(forks.length / 2)];
  const lateral = unit(sub(seam.root.at(-1).p,seam.root[0].p));
  const outward = unit(sub(center.base,mul(lateral,dot(center.base,lateral))));
  const normal = center.normal;
  return grid.map((row,index) => {
    if (index === 0) return row;
    const t = index / (grid.length - 1);
    return row.map((vertex,i) => {
      const u = i / (row.length - 1) * 2 - 1;
      const shoulder = .27 + .058 * Math.sin(u * 3.1 + .2);
      const rise = (.105 + .040 * Math.cos(u * 2.5 - .57) + .013 * Math.sin(u * 5.1)) *
        (1 - Math.exp(-t / (.24 - .055 * u))) * (1 - smooth(shoulder,shoulder + .37,t));
      const pinch = .19 * Math.exp(-(((t - .39 - u * .05) / .17) ** 2));
      const open = .24 * smooth(.46,.87,t);
      const lateralOffset = dot(sub(vertex.p,grid[index][Math.floor(row.length / 2)].p),lateral);
      const taper = lateralOffset * (open - pinch) * smooth(.08,.23,t);
      const curl = smooth(.49 + .08 * u,.98,t);
      const returnAlong = -.34 * curl * (.77 + .23 * Math.cos(u * 2.9));
      const returnAcross = curl * (.16 + .047 * Math.sin(u * 2.8 + .35));
      const p = add(vertex.p,add(mul(normal,rise + returnAcross),
        add(mul(lateral,taper + .047 * curl * Math.sin(u * 3.6 + .21)),mul(outward,returnAlong))));
      return { ...vertex,p };
    });
  });
}
