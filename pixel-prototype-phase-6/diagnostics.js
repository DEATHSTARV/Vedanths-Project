const families = ["#46dfe1", "#eb9a60", "#b99aeb", "#d4df81", "#6d99ef", "#f58caf"];
const scales = ["#96afda", "#4bb3f2", "#51d0b6", "#f5c782"];

function context(canvas, width, height) {
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d");
}

export function renderPanel(run, mode, width, height, time = Infinity) {
  const canvas = document.createElement("canvas");
  const ctx = context(canvas, width, height);
  const { plan, population } = run;
  ctx.fillStyle = "#081116";
  ctx.fillRect(0, 0, width, height);
  if (mode === "density") {
    const columns = 45, rows = 75;
    const counts = new Uint16Array(columns * rows);
    for (const mark of population.growth.marks) {
      counts[Math.floor(mark.x / plan.width * columns) + Math.floor((1 - mark.y / plan.height) * rows) * columns]++;
    }
    for (let i = 0; i < counts.length; i++) {
      if (!counts[i]) continue;
      const light = Math.min(1, counts[i] / 12);
      ctx.fillStyle = "rgb(" + Math.round(12 + light * 128) + "," + Math.round(36 + light * 169) + ",195)";
      ctx.fillRect(i % columns * width / columns, Math.floor(i / columns) * height / rows,
        width / columns + .3, height / rows + .3);
    }
  } else if (mode === "scale") {
    for (const { x, y, size, alpha } of population.placed) {
      ctx.fillStyle = scales[size < 1.7 ? 0 : size < 4 ? 1 : size < 10 ? 2 : 3];
      ctx.globalAlpha = Math.min(1, alpha + .19);
      const side = Math.max(.7, size * width / plan.width);
      ctx.fillRect(x * width - side / 2, (1 - y) * height - side / 2, side, side);
    }
  } else {
    const sx = width / plan.width, sy = height / plan.height;
    for (const mark of population.growth.marks) {
      if (mark.tick > time) continue;
      ctx.fillStyle = mark.join ? "#eff8ff" : families[mark.family % families.length];
      ctx.globalAlpha = mark.join ? .79 : mark.front === mark.family ? .72 : .42;
      ctx.fillRect(mark.x * sx - .7, height - mark.y * sy - .7, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
    for (const front of population.growth.fronts) {
      if (front.born > time) continue;
      const x = front.x * sx, y = height - front.y * sy;
      ctx.strokeStyle = families[front.family % families.length];
      ctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(front.angle) * 9, y - Math.sin(front.angle) * 9);
      ctx.stroke();
    }
  }
  return canvas;
}

export function renderDiagnostics(run) {
  const w = 178, h = 296, gap = 8, top = 37;
  const canvas = document.createElement("canvas");
  const ctx = context(canvas, w * 5 + gap * 6, h + top + gap);
  ctx.fillStyle = "#0c171e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "13px system-ui";
  const ticks = run.settings.ticks;
  const stages = [
    ["Growth · tick " + Math.round(ticks * .24), "structure", Math.round(ticks * .24)],
    ["Growth · tick " + Math.round(ticks * .56), "structure", Math.round(ticks * .56)],
    ["Families and contacts", "structure", ticks],
    ["Settled square density", "density"],
    ["Visible square sizes", "scale"]
  ];
  stages.forEach(([label, mode, time], index) => {
    const x = gap + index * (w + gap);
    ctx.fillStyle = "#e0eef1";
    ctx.fillText(label, x, 15);
    ctx.drawImage(renderPanel(run, mode, w, h, time), x, top);
  });
  ctx.font = "10px system-ui";
  ctx.fillStyle = "#b3cbd3";
  ctx.fillText("Squares mark starts · white shows contact", gap + 2 * (w + gap), 30);
  ["Micro", "Small", "Medium", "Anchor"].forEach((label, i) => {
    ctx.fillStyle = scales[i];
    ctx.fillText(label, gap + 4 * (w + gap) + i * 43, 30);
  });
  return canvas;
}
