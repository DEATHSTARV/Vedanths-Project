import { mkdirSync, writeFileSync } from "node:fs";
import { createPen, noise2D, rng } from "../press/pen.js";
import { measure, spline } from "../gesture-lab/curves.mjs";
import { growOrganismGeometry, planOrganismComposition } from "../src/system.js";

const reviewSeeds = [1, 2, 3, 4, 5, 7, 8, 13, 14, 31, 41, 44];
const sizes = {
  portrait: { width: 210, height: 297 },
  landscape: { width: 297, height: 210 }
};
const output = new URL("../outputs/digital/", import.meta.url);
const [selection = "review", format = "both"] = process.argv.slice(2);
const seeds = selection === "review" ? reviewSeeds : [...new Set(selection.split(",").map(Number))];
const formats = format === "both" ? Object.keys(sizes) : [format];

if (!/^(review|[0-9]+(,[0-9]+)*)$/.test(selection) ||
    seeds.some(seed => !Number.isSafeInteger(seed)) ||
    !["both", ...Object.keys(sizes)].includes(format) || process.argv.length > 4) {
  console.error("Usage: node beyond-the-pixel/render.mjs [review|SEED[,SEED…]] [portrait|landscape|both]");
  process.exit(1);
}

function makeCurve(points, angle) {
  const tangent = angle == null ? undefined : [Math.cos(angle), Math.sin(angle)];
  return measure(spline(points, tangent, undefined, 0.82));
}

function render(seed, orientation, index) {
  const page = sizes[orientation];
  const key = "beyond-the-pixel";
  const plan = planOrganismComposition(rng(key + ":plan:" + seed), page);
  const growthKey = key + ":growth:" + seed;
  const geometry = growOrganismGeometry(plan, { ...rng(growthKey), noise: noise2D(growthKey) }, makeCurve);
  const pen = createPen(page.width, page.height);
  pen.stroke("none").fill("#000");
  for (const { role, samples } of geometry.paths) {
    const edge = (sample, side, sign) => sample.point.map(
      (value, axis) => value + sign * sample.normal[axis] * sample[side]
    );
    pen.layer(role).polyline([
      ...samples.map(sample => edge(sample, "left", 1)),
      ...samples.slice().reverse().map(sample => edge(sample, "right", -1))
    ], true);
  }
  const name = String(index + 1).padStart(3, "0") + "_seed-" + seed + "_btp-" + orientation + ".svg";
  const svg = pen.toSVG({ title: "Beyond the Pixel · seed " + seed + " · " + orientation, background: "#fff" });
  return { seed, name, orientation, svg, page, mode: plan.mode, paths: geometry.paths.length, joins: geometry.mergeCount };
}

function contactSheet(plates) {
  const paired = formats.length === 2;
  const perRow = paired ? 6 : 4;
  const cellWidth = 201, cellHeight = 208;
  const width = cellWidth * perRow, height = 52 + Math.ceil(plates.length / perRow) * cellHeight;
  const panels = plates.map(({ svg, name, page, seed, orientation, mode }, index) => {
    const frameWidth = page.width * 170 / 297;
    const frameHeight = page.height * 170 / 297;
    const x = (index % perRow) * cellWidth + (cellWidth - frameWidth) / 2;
    const y = 49 + Math.floor(index / perRow) * cellHeight + (170 - frameHeight) / 2;
    const labelY = 49 + Math.floor(index / perRow) * cellHeight + 185;
    const panel = svg.replace("<svg ", '<svg x="' + x + '" y="' + y + '" ')
      .replace('width="' + page.width + 'mm" height="' + page.height + 'mm"',
        'width="' + frameWidth + '" height="' + frameHeight + '"')
      .replace(/ id="[^"]+"/g, "");
    return '<a href="./' + name + '">' + panel +
      '<rect x="' + x + '" y="' + y + '" width="' + frameWidth + '" height="' + frameHeight +
      '" fill="none" stroke="#000" stroke-width=".65"/>' +
      '<text x="' + ((index % perRow) * cellWidth + cellWidth / 2) + '" y="' + labelY +
      '" text-anchor="middle" font-size="11">Seed ' + seed + " · " + mode + " · " + orientation + "</text></a>";
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + height +
    '" width="' + width + '" height="' + height + '" font-family="sans-serif">' +
    '<title>Beyond the Pixel · Phase 1 contact sheet</title><rect width="100%" height="100%" fill="#fff"/>' +
    '<text x="24" y="28" font-size="19">Beyond the Pixel · Phase 1</text>\n' +
    panels.join("\n") + "\n</svg>";
}

const plates = seeds.flatMap((seed, index) => formats.map(orientation => render(seed, orientation, index)));
mkdirSync(output, { recursive: true });
for (const plate of plates) {
  writeFileSync(new URL(plate.name, output), plate.svg + "\n");
  console.log(plate.name + " · " + plate.mode + " · " + plate.paths + " paths · " + plate.joins + " grown joins");
}
if (plates.length > 1) {
  const sheet = selection === "review" && format === "both"
    ? "btp-phase-1-contact-sheet.svg"
    : "btp-phase-1-contact-sheet-" + (selection === "review" ? "review" : seeds.join("-")) + "-" + format + ".svg";
  writeFileSync(new URL(sheet, output), contactSheet(plates) + "\n");
  console.log(sheet);
}
