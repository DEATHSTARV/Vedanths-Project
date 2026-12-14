import { exportPNG, png } from "../../../pixel-prototype/export.js";
import { generateScene } from "../../spatial-particle-prototype/src/scene.js";
import { project } from "../../spatial-particle-prototype/src/camera.js";
import { pointBuffer, schedule } from "./particles.js";
import { buildFlow, locate } from "./trajectories.js";
import { orbitCamera, reviewCamera, routeEvidence, tightCamera, views } from "./review.js";

const portrait = [900, 1500];

function canvas(width, height) {
  return Object.assign(document.createElement("canvas"), { width, height });
}
function sheet(columns, rows, w, h, title, subtitle) {
  const gap = 12, top = 90;
  const image = canvas(columns * (w + gap) + gap, top + rows * (h + 35) + gap);
  const ctx = image.getContext("2d");
  ctx.fillStyle = "#0b101a";
  ctx.fillRect(0, 0, image.width, image.height);
  ctx.fillStyle = "#edf3ff";
  ctx.font = "600 22px system-ui";
  ctx.fillText(title, gap, 31);
  ctx.fillStyle = "#b2c2da";
  ctx.font = "13px system-ui";
  ctx.fillText(subtitle, gap, 55);
  return { image, place(panel, x, y, label) {
    const left = gap + x * (w + gap), upper = top + y * (h + 35);
    ctx.drawImage(panel, left, upper, w, h);
    ctx.fillText(label, left, upper - 8, w);
  }};
}
async function save(name, body) {
  const response = await fetch("/save-flow/" + name, { method: "POST", body });
  if (!response.ok) throw new Error("Start the local server with --proofs to export images.");
}

async function hash(bytes) {
  const hashBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hashBytes, byte => byte.toString(16).padStart(2, "0")).join("");
}
const coordinates = scene => new Float64Array(scene.faces.flatMap(face =>
  [face.patch.id, ...face.vertices.flatMap(vertex => vertex.p)]));
const pathCoordinates = flow => new Float64Array(flow.paths.flatMap(path => path.points.flat()));

function annotate(panel, camera, markers) {
  const ctx = panel.getContext("2d");
  for (const [i, marker] of markers.entries()) {
    const [x,y] = project(marker.p, camera, panel.width, panel.height);
    ctx.strokeStyle = "#f2ce92";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#ffe9c7";
    ctx.font = "600 14px system-ui";
    const labels = [[-20, -14], [13, -10], [13, -10], [-25, -12], [15, 13], [-25, 13]];
    ctx.fillText(String(i + 1), x + labels[i][0], y + labels[i][1]);
  }
}

export async function exportProofs({ gl, renderer, scene, flow, agents, population, status, quick }) {
  const capture = async (camera, mode, dimensions = portrait, time = 0, override) => {
    renderer.upload(override ?? population(mode, time));
    renderer.setCamera(camera, mode === "families" ? 1 : 0);
    return exportPNG(gl, renderer, ...dimensions);
  };
  const modes = ["stage-2", "trajectories", "combined"];
  const labels = ["Stage 2 only", "Trajectories only", "Combined"];
  const overview = sheet(3, views.length, 300, 500, "Seed 863 · Spatial flow",
    "Matched cameras and time · front, side, three-quarter, rear");
  const geometryHash = await hash(coordinates(scene)), stage2PointsHash = await hash(scene.points);
  const pathsHash = await hash(pathCoordinates(flow)), dotsHash = await hash(pointBuffer(agents, 0));
  const evidence = routeEvidence(flow, scene), front = evidence.front, hero = flow.paths[0];
  if (!front) throw new Error("The main route must be verified behind another surface and then visible in front view.");
  const opening = flow.audits[0].openings[0];
  const landmarks = [{ p: hero.points[0], distance: 0 }, hero.stations[1], hero.stations[2],
    opening, front.behind, front.reappeared];
  const mainCamera = reviewCamera(scene, "front");
  const transitCamera = tightCamera(mainCamera, hero.points.filter((_, i) => i % 48 === 0), 1.44);
  const focus = tightCamera(mainCamera, [locate(hero, opening.distance - .36),
    opening.p, locate(hero, opening.distance + .52)], 1.70);
  const route = sheet(3, 1, 430, 716, "Seed 863 · The opening transit",
    "1 Launch   2 Follow fold   3 Leave surface   4 Cross opening   5 Behind surface " + front.behind.occluder + "   6 Reappear");
  const routePanels = [
    await capture(mainCamera, "combined"),
    await capture(transitCamera, "hero"),
    await capture(transitCamera, "stage-2", portrait, 0, withHero(scene, agents))
  ];
  annotate(routePanels[2].canvas, transitCamera, landmarks);
  ["Combined · full front", "Continuous route isolated", "Mesh-verified stations"].forEach((label, i) =>
    route.place(routePanels[i].canvas, i, 0, label));
  await save("opening-transit.png", await png(route.image));
  for (let row = 0; row < views.length; row++) {
    const name = views[row], camera = reviewCamera(scene, name);
    status("Exporting " + name + " comparison");
    for (let col = 0; col < modes.length; col++) {
      const mode = modes[col], output = await capture(camera, mode);
      await save(name + "-" + mode + ".png", output.blob);
      overview.place(output.canvas, col, row, name.replace("-", " ") + " · " + labels[col]);
    }
  }
  await save("point-comparison.png", await png(overview.image));

  const family = await capture(transitCamera, "families");
  const familySheet = sheet(1, 1, 540, 900, "Seed 863 · Trajectory families", "Surface, through-space, detached and returning paths");
  familySheet.place(family.canvas, 0, 0, "Colour identifies each family");
  const key = familySheet.image.getContext("2d");
  ["Surface", "Through space", "Detached", "Returning"].forEach((label, i) => {
    const channels = [.02,.31,.62].map(n => Math.round(255 * ((.42 + .54 * Math.cos(6.283 * ((20 + i) * .174 + n))) * .82 + .18)));
    key.fillStyle = "rgb(" + channels.join(",") + ")";
    key.fillRect(18 + i * 133, 1015, 8, 8);
    key.fillText(label, 31 + i * 133, 1023);
  });
  await save("trajectory-families.png", await png(familySheet.image));
  const close = sheet(3, 1, 400, 667, "Seed 863 · Spatial details", "The same point population at three tighter framings");
  const loop = flow.paths.find(path => path.family === 3);
  const quarter = reviewCamera(scene, "three-quarter");
  const details = [
    ["opening", focus, "Opening and fold shoulder"],
    ["return", tightCamera(quarter, loop.points.filter((_, i) => i % 45 === 0)), "Loop and crossing in projection"],
    ["release", tightCamera(quarter, [hero.points[40], hero.points[230], [1.4,.72,1.2], [1.41,1.32,1.53]]), "Release and dispersal"]
  ];
  for (const [i, [name, camera, label]] of details.entries()) {
    const detail = await capture(camera, "combined");
    close.place(detail.canvas, i, 0, label);
    await save("detail-" + name + ".png", detail.blob);
  }
  await save("details.png", await png(close.image));

  const initial = await capture(quarter, "combined");
  const initialHash = await hash(await initial.blob.arrayBuffer());
  if (!quick) {
    const frames = 72;
    const orbit = sheet(6, 2, 200, 333, "Seed 863 · One complete orbit",
      "30° intervals · geometry and points frozen throughout the camera rotation");
    for (let i = 0; i < frames; i++) {
      if (i % 6 === 0) status("Exporting orbit " + (i + 1) + " / " + frames);
      const frame = await capture(orbitCamera(scene, i / frames), "combined", [360, 600]);
      if (i % 6 === 0) orbit.place(frame.canvas, (i / 6) % 6, Math.floor(i / 36), (i * 5) + "°");
      await save("orbit/" + String(i).padStart(3,"0") + ".png", frame.blob);
    }
    await save("orbit-sheet.png", await png(orbit.image));

    const transitFrames = 90;
    const base = withHero(scene, agents);
    const tracked = new Float32Array(base.length + 10);
    tracked.set(base);
    for (let i = 0; i < transitFrames; i++) {
      if (i % 10 === 0) status("Exporting tracked transit " + (i + 1) + " / " + transitFrames);
      const p = locate(hero, hero.total * i / (transitFrames - 1));
      const hit = flow.index.hits(transitCamera.eye, p).find(h => h.t < .997);
      tracked.set([...p,-.49,.68,.50,9,1,hit ? 0 : 1,21], base.length);
      const frame = await capture(transitCamera, "combined", [480,800], 0, tracked);
      await save("transit/" + String(i).padStart(3,"0") + ".png", frame.blob);
    }
  }
  const repeated = await capture(quarter, "combined");
  const reloadScene = generateScene(863, "interwoven"), reloadFlow = buildFlow(reloadScene);
  const reference = {
    stage2Geometry: "953eafb53859066c84d4bc52d42bcdc8e8cdd006225e77bb26be4fad3ac51d9f",
    stage2Points: "bfb827846e12ea503d26cd5428412024da7afe3ba961055f706adcb3d249821d"
  };
  await save("metrics.json", JSON.stringify({
    seed: 863, stage2Points: scene.points.length / 10, trajectoryPoints: agents.length,
    auditedPaths: flow.audits, rejectedCandidates: flow.rejected, launchAndFold: hero.stations,
    visibilityByView: evidence, hashes: { geometryHash, stage2PointsHash, pathsHash, dotsHash },
    stage2MatchesArchivedProof: geometryHash === reference.stage2Geometry && stage2PointsHash === reference.stage2Points,
    repeatGeneration: geometryHash === await hash(coordinates(reloadScene)) &&
      stage2PointsHash === await hash(reloadScene.points) && pathsHash === await hash(pathCoordinates(reloadFlow)) &&
      dotsHash === await hash(pointBuffer(schedule(reloadFlow.paths, 863), 0)),
    cameraRepeatSamePNG: initialHash === await hash(await repeated.blob.arrayBuffer()),
    fixedTimeForOrbit: 0, parentPreexistingSelfIntersectionTraces: 2, parentSharedWeldEdges: scene.joint.edges
  }, null, 2));
  status("Seed 863 proofs saved");
}

function withHero(scene, agents) {
  const fixed = pointBuffer(agents, 0, { hero: true });
  const buffer = new Float32Array(scene.points.length + fixed.length);
  buffer.set(scene.points);
  buffer.set(fixed, scene.points.length);
  return buffer;
}
