# Stage 3.4A · Fixed-route sampling experiment

## Implementation note

Stage 3.2's sampler integrates a path-length-weighted density over 120 arc bins. It emphasises turns and approximate gather centres, then thins tails. That makes the short downstream branches lose out twice, through their shorter length and their release weighting. It also allocates substantial weight to longer shoulder sweeps. The Stage 3.3 audit shows why increasing all of those contributions would leave the central composition unresolved.

Stage 3.4A reuses `generateScene` from `spatial-particle-prototype/src/scene.js`, `buildFlow` and `locate` from `src/trajectories.js`, `integrateFlow` from `src/spatial-integration.js`, and `makeSampler` and `streamPoints` from `src/flow-density.js`. Those functions supply the frozen routes, baseline dot materials, arc-length lookup and unchanged point packing. The experiment independently assigns existing dots to different positions on those routes. It reuses `reviewCamera` and `tightCamera` from `src/review.js`, `createMeshDepthRenderer` from `src/mesh-depth-renderer.js`, and `exportPNG` from the pixel prototype. The original Stage 3.2 exporter and Stage 3.3 audit remain intact. The new export computes the audit's 20-pixel centre occupancy and CPU triangle checks alongside the full and close comparisons.

## Review the whole composition first

[Matched front, side and three-quarter proof](proofs/stage-3-4a/full-comparison.png) · [Baseline versus revised trajectory-only distributions](proofs/stage-3-4a/point-distributions.png) · [Three matched close-ups](proofs/stage-3-4a/close-comparison.png)

| View | Stage 3.2 | Opening only | Shoulder only | Revised ordinary | Revised mesh depth |
| --- | --- | --- | --- | --- | --- |
| Front | [PNG](proofs/stage-3-4a/front-baseline.png) | [PNG](proofs/stage-3-4a/front-opening.png) | [PNG](proofs/stage-3-4a/front-shoulder.png) | [PNG](proofs/stage-3-4a/front-ordinary.png) | [PNG](proofs/stage-3-4a/front-mesh-depth.png) |
| Side | [PNG](proofs/stage-3-4a/side-baseline.png) | [PNG](proofs/stage-3-4a/side-opening.png) | [PNG](proofs/stage-3-4a/side-shoulder.png) | [PNG](proofs/stage-3-4a/side-ordinary.png) | [PNG](proofs/stage-3-4a/side-mesh-depth.png) |
| Three-quarter | [PNG](proofs/stage-3-4a/three-quarter-baseline.png) | [PNG](proofs/stage-3-4a/three-quarter-opening.png) | [PNG](proofs/stage-3-4a/three-quarter-shoulder.png) | [PNG](proofs/stage-3-4a/three-quarter-ordinary.png) | [PNG](proofs/stage-3-4a/three-quarter-mesh-depth.png) |

## Allocation and visibility

The new CDF gives each family a separate fixed budget. It allocates by path length, event-weighted density, and role, with integer capacities per path and a cap on bin weights. The opening uses measured crossing arc distances as anchors, with visibility sampled over the same three review cameras to weight emergence. One static set of locations is used for every view. For the shoulder, surface clearance influences launch and return weights. The dot size, intensity, base alpha, speed and glint values are carried over from the baseline. The original renderer still calculates any arc-position-dependent fade in the usual way.

| Path role | Stage 3.2 dots | Stage 3.4A dots |
| --- | ---: | ---: |
| Opening guide | 281 | 108 |
| Opening crossing strands | 2,333 | 2,221 |
| Opening downstream branches | 41 | 326 |
| Shoulder guide | 118 | 101 |
| Shoulder fan branches | 1,238 | 711 |
| Shoulder near returns | 488 | 1,135 |
| Shoulder deep sweeps | 1,322 | 1,133 |
| Shoulder fragments | 179 | 265 |

All 17 opening paths retain 2,655 dots in total. All 42 shoulder paths retain 3,345. The four downstream branches use 72–101 dots each. Their dot count is constrained by the path capacities, so changes in their weighting do not permit a local increase beyond those capacities.

| Camera | Visible dots, baseline → revised | Mesh-hidden dots | Visible downstream branch dots | Visible main emergence dots | Empty 20 px tiles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Front | 5,060 → 5,247 | 940 → 753 | 41 → 326 | 810 → 876 | 75.5% → 75.6% |
| Side | 4,294 → 3,916 | 1,706 → 2,084 | 2 → 13 | 0 → 0 | 73.4% → 73.3% |
| Three-quarter | 4,692 → 4,661 | 1,308 → 1,339 | 29 → 209 | 67 → 89 | 74.4% → 74.2% |

GPU versus pixel-aligned CPU classifications agree for every tested dot in all three views, in both samples. Exact subpixel CPU rays disagree with 5, 3 and 9 revised dots in front, side and three-quarter respectively. The metrics also count visible samples lying after an earlier hidden station on the same route. This yielded 909, 268 and 284 revised dots in front, side and three-quarter. This is a static route classification and includes local occlusion prior to the throat. The fixed projected path spacing from the original audit remains the same.

[Per-path allocation CSV](proofs/stage-3-4a/path-allocation.csv) · [Arc-bin density visualisation](proofs/stage-3-4a/dot-allocation.png) · [Opening sections, density, and visibility JSON](proofs/stage-3-4a/metrics.json) · [Shoulder projected separation](proofs/stage-3-4a/shoulder-separation.json)

## Assessment

The fold stays primary. From the front and three-quarter, the quieter common approach leaves room for the visible downstream branches to read as departures. The shoulder returns register more clearly within the fan. The side full view changes much less: the actual mesh still hides the throat and the main emergence. Some of the reallocated dots therefore go into occluded positions from that view. The shoulder overlap rises from 16 to 19 tiles in three-quarter, while the number of visible launch or return dots within 0.20 world units of the mesh stays at zero. The overlap indicates a small compositional shift and the clearance count indicates continued physical separation.

The fixed-route experiment is a selective improvement and falls short of the full three-view integration test. Sampling can clarify departures and differentiate the wake's internal density. The larger remaining limits are the projected reconvergence of the opening strands, side-view mesh occlusion, and the shoulder roots' distance from the fold. The next geometry test should steer a small subset of the exits into separate visible corridors after the same verified opening, then check them against the actual mesh. A separate shoulder test should start selected near returns from safe, tangent-aligned locations closer to the surface.

## Protection and reproduction

All 1,478 protected files match the [before](proofs/stage-3-4a/protected-before.sha256) and [after](proofs/stage-3-4a/protected-after.sha256) manifests. The mesh, Stage 2 points, exact route coordinates and Stage 3.2 trajectory buffer also matched their archived hashes. The six baseline images reproduced their Stage 3.2 PNGs byte for byte. A fresh scene and flow build reproduced the revised point buffer, and returning to the same camera reproduced the revised PNG exactly.

New implementation files are density-34a.html, serve-34a.mjs, src/density-34a.js and src/density-review-34a.js. This note and the proof directory were added alongside them. Start the [local static preview](http://127.0.0.1:8028/beyond-the-pixel/spatial-flow-prototype/density-34a.html) with:

```sh
node beyond-the-pixel/spatial-flow-prototype/serve-34a.mjs
```

Add `--proofs` and open [the export URL](http://127.0.0.1:8028/beyond-the-pixel/spatial-flow-prototype/density-34a.html?export=1) from a WebGL2 browser to recreate the images and JSON metrics.
