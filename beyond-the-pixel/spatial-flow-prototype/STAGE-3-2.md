# Stage 3.2 · Spatial integration · Seed 863

## Proofs

Start with the [matched four-view comparison](proofs/stage-3-2/comparison.png) and the [mesh-depth orbit](proofs/stage-3-2/orbit.mp4). Each still uses the same scale and camera pose across its four panels. The orbit uses a slightly wider fixed distance to accommodate the farthest sweeps.

| View | Opening family | Shoulder family | Combined ordinary | Combined mesh depth |
| --- | --- | --- | --- | --- |
| Front | [PNG](proofs/stage-3-2/front-opening.png) | [PNG](proofs/stage-3-2/front-shoulder.png) | [PNG](proofs/stage-3-2/front-combined.png) | [PNG](proofs/stage-3-2/front-mesh-depth.png) |
| Side | [PNG](proofs/stage-3-2/side-opening.png) | [PNG](proofs/stage-3-2/side-shoulder.png) | [PNG](proofs/stage-3-2/side-combined.png) | [PNG](proofs/stage-3-2/side-mesh-depth.png) |
| Three-quarter | [PNG](proofs/stage-3-2/three-quarter-opening.png) | [PNG](proofs/stage-3-2/three-quarter-shoulder.png) | [PNG](proofs/stage-3-2/three-quarter-combined.png) | [PNG](proofs/stage-3-2/three-quarter-mesh-depth.png) |
| Rear | [PNG](proofs/stage-3-2/rear-opening.png) | [PNG](proofs/stage-3-2/rear-shoulder.png) | [PNG](proofs/stage-3-2/rear-combined.png) | [PNG](proofs/stage-3-2/rear-mesh-depth.png) |

The [aperture map](proofs/stage-3-2/aperture-map.png) shows approved crossing locations in two local projections. The [six paired close-ups](proofs/stage-3-2/close-ups.png) show gathering, passage, separation, reappearance, shoulder branching and release. The [orbit sheet](proofs/stage-3-2/orbit-sheet.png) shows 30° intervals from the same frozen 72-frame population.

## Aperture and flow

The aperture map samples the removed parent-patch region in 3D. For each eligible cell it tests a 0.26-world-unit passage through the opening in up to seven directions against the actual triangles. Of 681 candidate cells, 379 passed a local probe with at least 0.010 world units of certified clearance. Those cells represent approximately 0.085 square world units of the curved patch. This is a sampled estimate for the tested directions and distance. A clear local probe alone cannot certify the approach and exit.

The generator selected wider-spaced cells first, then admitted a smaller group beside the original guide. A local 3D route search links the approach and exit when the direct construction cannot clear the fold. A strand is accepted after it crosses the diagnostic opening once, its full route clears the actual triangle mesh, and at least one review camera detects a parent-hidden station followed by a visible station at a different depth. Downstream branches share a short section of their parent path before peeling away.

The 13 crossing positions span 0.270 × 0.218 world units in the transverse aperture frame. The median nearest-neighbour distance is 0.057 world units, with a minimum of 0.011. The widest pair is 0.347 world units apart, up from 0.0134 in Stage 3.1. Across the complete routes, the widest separation contracts from 0.465 at 0.55 arc units before the crossing to 0.347 at the crossing. It opens to 0.353 shortly after, then narrows again farther downstream. The four peel-off branches leave that returning stream. The report records position and depth ranges at all six measured arc distances.

| Family | Paths | Dots | Behaviour | Minimum certified clearance |
| --- | ---: | ---: | --- | ---: |
| Opening | 17 | 2,655 | 13 complete crossings, 4 downstream branches | 0.0079 world units |
| Shoulder | 42 | 3,345 | 1 guide, 10 fan branches, 7 near returns, 12 deeper sweeps, 12 fragment routes | 0.0130 world units |

All 59 paths have zero unintended triangle intersections. The original launch contact remains intentional. The shoulder starts branches at differing arc positions and uses separate guide-following, near-return, long-sweep and fragmented-release paths. The existing arc-length sampler weights turns and gathering zones and thins the releases.

## Visibility and reproduction

Both combined renders use the same Stage 2 and trajectory point buffers and the same camera. The mesh-depth mode rasterizes the approved Stage 2 triangles into an invisible depth texture. It compares each trajectory centre against the sampled depth, with a 0.0012-world-unit tolerance toward the far side of the surface. The diagnostic aperture cap is excluded from the depth pass.

The GPU classification was compared with CPU triangle rays both at the exact point centre and at the sampled depth pixel centre. The second test accounts for ordinary raster sampling at silhouettes. All four still views matched CPU classification at pixel centres. Four sets of near-surface probes at ±0.0004 and ±0.006 covered 2,792 samples with zero classification disagreements. All 6,000 dots were in the frame at the six audited orbit checkpoints. Across those 36,000 classifications there was one GPU versus pixel-aligned CPU disagreement, at 120°. The report records per-view depth evidence and the downstream branch that reappears in side view.

The 62,000-point Stage 2 buffer, Stage 2 geometry, eight original Stage 3 paths and 959 dots all match the archived hashes. Stage 3.1 paths and the 6,000-dot buffer independently reproduce the archived results. All 302 earlier proof files passed a before-and-after SHA-256 check. Rebuilding Stage 3.2 reproduced both paths and dots, and returning to the same camera reproduced the mesh-depth PNG byte for byte.

The aperture groups are easiest to separate in the aperture map and the opening-family view. In the combined rear and side views, the actual fold hides much of the aperture and tends to dominate the image. The shoulder wake is clearest at three-quarter. The side reappearance is carried by one downstream branch and is subtler than the rear depth change.

[Full numerical report](proofs/stage-3-2/metrics.json)

## Run locally

From the project root, run `BTP_FLOW_PORT=8026 node beyond-the-pixel/spatial-flow-prototype/serve.mjs`, then open [the Stage 3.2 preview](http://127.0.0.1:8026/beyond-the-pixel/spatial-flow-prototype/integration.html). The first load checks the routes against the mesh before displaying the fixed population. Drag to orbit or use the named views. **Play** advances along the precomputed paths.

Start the server with `--proofs` and open [the export view](http://127.0.0.1:8026/beyond-the-pixel/spatial-flow-prototype/integration.html?review=1) to reproduce the PNGs and orbit frames. The MP4 was encoded at 15 fps from `proofs/stage-3-2/orbit/`.
