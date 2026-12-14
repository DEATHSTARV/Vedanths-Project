# Stage 3.4B · Geometry and attachment test · Seed 863

The geometry is closer to the folded object, and two exit tails now appear beyond the mesh in the side view. They remain too faint to establish a clear approach-to-emergence sequence at full scale. The front and three-quarter compositions retain the downstream branches added in Stage 3.4A.

## Proofs

[Matched full-composition sheet](proofs/stage-3-4b/full-comparison.png) · [Isolated exits and shoulder returns](proofs/stage-3-4b/isolated-comparison.png) · [Same-scale mesh-depth close-ups](proofs/stage-3-4b/close-comparison.png)

| View | Stage 3.2 | Stage 3.4A | Stage 3.4B | Stage 3.4B exits only | Stage 3.4B shoulder returns only |
| --- | --- | --- | --- | --- | --- |
| Front | [PNG](proofs/stage-3-4b/front-32-mesh-depth.png) | [PNG](proofs/stage-3-4b/front-34a-mesh-depth.png) | [PNG](proofs/stage-3-4b/front-34b-mesh-depth.png) | [PNG](proofs/stage-3-4b/front-exits-34b.png) | [PNG](proofs/stage-3-4b/front-shoulder-34b.png) |
| Side | [PNG](proofs/stage-3-4b/side-32-mesh-depth.png) | [PNG](proofs/stage-3-4b/side-34a-mesh-depth.png) | [PNG](proofs/stage-3-4b/side-34b-mesh-depth.png) | [PNG](proofs/stage-3-4b/side-exits-34b.png) | [PNG](proofs/stage-3-4b/side-shoulder-34b.png) |
| Three-quarter | [PNG](proofs/stage-3-4b/three-quarter-32-mesh-depth.png) | [PNG](proofs/stage-3-4b/three-quarter-34a-mesh-depth.png) | [PNG](proofs/stage-3-4b/three-quarter-34b-mesh-depth.png) | [PNG](proofs/stage-3-4b/three-quarter-exits-34b.png) | [PNG](proofs/stage-3-4b/three-quarter-shoulder-34b.png) |

## Test A · Side emergence

Only passage-3 and passage-6 were redirected. Each keeps its original path vertices through and beyond the aperture, and its new exit starts tangent to that retained section. The first exit curves upward around the lobe. The second leaves at a lower elevation. The initial visible locations are 0.315 world units apart and the end positions are 289 pixels apart in the 900 × 1500 side camera. Segment checks against the actual triangles found zero crossings. Certified minimum clearance is 0.0167 and 0.0198 world units respectively.

| View | Main emergence in 3.2 | Main emergence in 3.4A | Main emergence in 3.4B | Downstream branch dots in 3.4A and 3.4B |
| --- | ---: | ---: | ---: | ---: |
| Front | 810 | 876 | 876 | 326 |
| Side | 0 | 0 | 16 | 13 |
| Three-quarter | 67 | 89 | 103 | 209 |

The revised side counts are 12 and 4 on the two exits. The geometry is clearly separated in the route isolation, but those two visible portions do not yet carry enough visual weight in the full side composition. The front retains the opening emphasis and downstream branches. Three-quarter shows the new departures most clearly close to the fold, without displacing the Stage 3.4A branches.

## Test B · Shoulder attachment

Three existing returns now start and finish on offset tangents of the extension mesh. The initial and terminal tangents lie within 0.73° of their local tangent plane. The offsets preserve small physical gaps without forcing a surface contact. The figures below are nearest-triangle distances in world units.

| Return | Previous root | Revised root | Previous return | Revised return | Certified whole-route minimum |
| --- | ---: | ---: | ---: | ---: | ---: |
| return-1 | 0.152 | 0.040 | 0.023 | 0.039 | 0.038 |
| return-4 | ≥0.400 | 0.043 | 0.022 | 0.043 | 0.035 |
| return-6 | ≥0.400 | 0.033 | 0.052 | 0.032 | 0.031 |

The near-surface returns are clearest in the three-quarter close-up, where the selected arcs now tuck back toward the fold. The whole wake still overlaps other arcs near the shoulder in the full view. The test demonstrates a closer geometric relationship for the three selected paths.

The earlier Stage 3.4A near-surface counters accepted packed typed-array coordinates in an index helper that expects ordinary coordinate arrays. Rechecking the same Stage 3.4A positions gives 32 visible side launch dots and 71 visible return dots within 0.20 world units, compared with 115 and 103 in Stage 3.4B. These counts use the first 22% and last 24% of the shoulder return source allocation respectively. Both stages are measured by the same corrected routine. The archived Stage 3.4A report and images remain preserved.

## Controls and reproduction

All 13 verified aperture crossings are identical. Five of 59 paths were edited and the other 54 retain their exact coordinates. All 6,000 existing dot assignments stay on their original route IDs. Only XYZ changes in the packed buffer. The exit prefix retains the original arc placement before the splice. Beyond it the revised segment uses the same fractional progression as the original segment. Point size, intensity, alpha, camera and depth renderer are shared across before and after. GPU mesh visibility agrees with pixel-aligned CPU ray tests in all three views.

The [route report](proofs/stage-3-4b/route-report.json) contains the path-level checks, clearances, camera visibility counts and deterministic rebuild hashes. The six rerendered baseline images match the archives byte for byte. All 1,516 protected files match the [before](proofs/stage-3-4b/protected-before.sha256) and [after](proofs/stage-3-4b/protected-after.sha256) manifests. The initial exporter mistakenly wrote two comparison sheets into Stage 3.4A. Both originals were reproduced byte for byte, the new exporter was corrected, and the final proof run wrote to Stage 3.4B only.

New source files are src/geometry-34b.js, src/geometry-review-34b.js, density-34b.html and serve-34b.mjs. To view locally, run:

```sh
node beyond-the-pixel/spatial-flow-prototype/serve-34b.mjs
```

[Static preview](http://127.0.0.1:8029/beyond-the-pixel/spatial-flow-prototype/density-34b.html) · [Proof export URL](http://127.0.0.1:8029/beyond-the-pixel/spatial-flow-prototype/density-34b.html?export=1)

Add `--proofs` to the server command to reproduce the PNGs and route report. Review stops at this two-exit, three-return experiment.
