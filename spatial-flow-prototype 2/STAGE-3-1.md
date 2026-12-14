# Stage 3.1 · Two-family flow development · Seed 863

## Review

Start with the [matched composition sheet](proofs/stage-3-1/point-comparison.png) and the [4,000 / 6,000 / 8,000 dot comparison](proofs/stage-3-1/density-comparison.png). Every row uses a shared camera and time. The four modes are exported as individual 900 × 1500 PNGs.

| View | Stage 2 only | Original Stage 3 trajectories | Stage 3.1 trajectories | Stage 2 + Stage 3.1 |
| --- | --- | --- | --- | --- |
| Front | [PNG](proofs/stage-3-1/front-stage-2.png) | [PNG](proofs/stage-3-1/front-stage-3.png) | [PNG](proofs/stage-3-1/front-stage-3-1.png) | [PNG](proofs/stage-3-1/front-combined.png) |
| Side | [PNG](proofs/stage-3-1/side-stage-2.png) | [PNG](proofs/stage-3-1/side-stage-3.png) | [PNG](proofs/stage-3-1/side-stage-3-1.png) | [PNG](proofs/stage-3-1/side-combined.png) |
| Three-quarter | [PNG](proofs/stage-3-1/three-quarter-stage-2.png) | [PNG](proofs/stage-3-1/three-quarter-stage-3.png) | [PNG](proofs/stage-3-1/three-quarter-stage-3-1.png) | [PNG](proofs/stage-3-1/three-quarter-combined.png) |
| Rear | [PNG](proofs/stage-3-1/rear-stage-2.png) | [PNG](proofs/stage-3-1/rear-stage-3.png) | [PNG](proofs/stage-3-1/rear-stage-3-1.png) | [PNG](proofs/stage-3-1/rear-combined.png) |

The [360° orbit](proofs/stage-3-1/orbit.mp4) and [orbit sheet](proofs/stage-3-1/orbit-sheet.png) show the same 6,000-dot trajectory population frozen while the camera rotates. The [five close-ups](proofs/stage-3-1/close-ups.png) show branching, the opening, the behind-and-back pass, the release, and a dense turn. The [rear-view visibility diagnostic](proofs/stage-3-1/depth-occlusion.png) compares the standard image against the same dots masked by actual triangle visibility. The normal point rendering lets the far dots show through gaps in the sampled surface.

## Development

- **Opening transit.** The new paths start tangent to the verified route. They vary their sideways motion and depth independently, pinch at the aperture and fan out past it. Each complete transit must cross the opening once and pass behind a triangle of the parent surface before returning to an unobstructed line of sight at a different depth. A smaller set of branches starts downstream of the passage and peels away.
- **Upper shoulder.** Paths start along the shoulder or its downstream wake. The shoulder paths gather and fan out. Separate return paths sweep toward the fold. Release paths inherit the outgoing motion and carry sparse particles into the surrounding space.
- **Sampling.** A seeded distribution weights bends and gathering points along each path by arc length. Local troughs interrupt the spacing and the release ends progressively thin. Each density test uses the same precomputed XYZ paths, the same stage geometry and the same camera. The same renderer draws all four comparison modes.

The 6,000-dot version is the review default. At 4,000 the outer return is more intermittent at full scale. At 8,000 the opening band grows brighter and some gaps become harder to distinguish. The shoulder fan reads most clearly from three-quarter. In side and rear views the opening family compresses into a narrow stream, and the hidden passage is clearer in the triangle visibility diagnostic.

## Results

| Family | Accepted paths | 4,000 dots | 6,000 dots | 8,000 dots | Minimum post-launch clearance |
| --- | ---: | ---: | ---: | ---: | ---: |
| Opening transit, including downstream branches | 27 | 2,611 | 3,916 | 5,221 | 0.0052 world units |
| Upper shoulder, including returns and releases | 41 | 1,389 | 2,084 | 2,779 | 0.0409 world units |

All 68 accepted paths have zero triangle crossings after the verified guide's intentional launch. Of the 27 opening-family paths, 19 cross the opening and pass behind the parent before reappearing. The other eight depart downstream. The clearance and depth gates discarded 43 candidate variants. At 6,000 dots, the busiest decile of the opening family has 753 dots and the final decile has 86. For the shoulder those counts are 415 and 39. Deciles measure relative distance along each path.

The archived Stage 2 geometry and 62,000 points and all eight original Stage 3 paths and 959 dots match their original hashes. All eight baseline comparison PNGs match their older exports byte for byte. An independent rebuild reproduced the Stage 3.1 path geometry and the point buffers at all three densities. Returning to the same camera after the 72-frame orbit reproduced the same PNG.

## Reproduce

From the project root, run `BTP_FLOW_PORT=8025 node beyond-the-pixel/spatial-flow-prototype/serve.mjs` and open the Stage 3.1 preview linked below. Use **Dots** to switch densities, **Points** to switch layers, and **View** or drag to orbit. **Play** follows the precomputed paths.

[Direct preview](http://127.0.0.1:8025/beyond-the-pixel/spatial-flow-prototype/?development=1) · [Proof export view](http://127.0.0.1:8025/beyond-the-pixel/spatial-flow-prototype/?development=1&review=1)

To recreate PNGs and the orbit frames, add `--proofs` when starting the server and open the proof export view. To encode the orbit after export, run:

```sh
ffmpeg -framerate 15 -i beyond-the-pixel/spatial-flow-prototype/proofs/stage-3-1/orbit/%03d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart beyond-the-pixel/spatial-flow-prototype/proofs/stage-3-1/orbit.mp4
```

The [numerical report](proofs/stage-3-1/metrics.json) gives the before/after SHA-256 values, path-level clearance and depth evidence, and per-family particle counts by relative arc-length decile for each density.
