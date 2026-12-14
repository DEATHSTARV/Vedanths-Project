# Seed 863 · Interwoven extension experiment

[Matched point-only comparison](point-comparison.png) · [360° camera orbit](orbit-comparison.mp4) · [Orbit contact sheet](orbit-sheet.png)

The orbit shows the previous fold on the left and the interwoven extension on the right. Both cameras take the same 60 steps around static geometry and return to the opening pose. The stills use the same camera framing and scale between versions. Each version uses one mesh and one 62,000-point population throughout.

| Point-only view | Previous fold | Interwoven extension |
| --- | --- | --- |
| Front | [PNG](before/front.png) | [PNG](after/front.png) |
| Side | [PNG](before/side.png) | [PNG](after/side.png) |
| Three-quarter | [PNG](before/three-quarter.png) | [PNG](after/three-quarter.png) |
| Rear | [PNG](before/rear.png) | [PNG](after/rear.png) |
| Top | [PNG](before/top.png) | [PNG](after/top.png) |
| Bottom | [PNG](before/bottom.png) | [PNG](after/bottom.png) |
| Overturn close-up | [PNG](before/fold-detail.png) | [PNG](after/fold-detail.png) |
| Parent alone | [PNG](before/parent-only.png) | [PNG](after/parent-only.png) |
| Extension alone | [PNG](before/extension-only.png) | [PNG](after/extension-only.png) |

[Isolation sheet](isolation.png) · [Matched profiles across the width](profiles.png) · [Surface normals and curvature](normals-curvature.png) · [Depth and parent intersection map](depth.png) · [Numerical integrity report](metrics.json)

## What changed

The existing weld, its ten shared vertices, and the first six mesh bands were preserved exactly. After that fixed transition, the extension opens into a broad shoulder, then narrows to pass through the existing opening. Different strips lead through the turn at different times and fan away in different planes. The returning portion crosses a virtual cap sampled inside the original aperture in the diagnostic, with no crossing of the actual parent triangles. The opening itself was not filled or recut.

The transverse profiles show the left shoulder, middle, and right shoulder taking visibly different paths. Around the middle of the approach, the two shoulder tangents diverge by about 90°. The passage itself has a narrow waist. Beyond it the other shoulder opens out and overlaps the parent at a different depth.

## Depth and integrity

The points show a rounder, more compact return in the front view and a more layered upper form in the side and three-quarter views. At full scale the path through the opening is still subtle. The isolation, profiles, and depth map are the clearest evidence of how it threads through the parent. This is one routed seed-specific experiment. It does not establish a general fold grammar.

| View | Prior fold · percentage of extension overlapping parent | Interwoven extension |
| --- | ---: | ---: |
| Front | 2.7% | 16.7% |
| Side | 0.2% | 11.1% |
| Three-quarter | 3.7% | 51.3% |
| Rear | 7.6% | 10.5% |
| Top | 6.8% | 20.5% |
| Bottom | 46.2% | 50.2% |

The map measures this surface pair at 180 × 300 with the same cameras used for the point proofs. The extension is on both sides of the parent in the front, rear, top and bottom projections. The three-quarter overlap is substantially larger, and most of it is extension-in-front from that camera. The side overlap is extension-in-front at this resolution.

All 1,188 extension triangles are connected. The audit found no self-crossings, unintended intersection pairs with other surfaces, duplicate or degenerate faces, winding mismatches or non-manifold edges in the weld. Beyond the fixed transition, the nearest pair of tested triangles was about 0.016 model units apart across all other surfaces, and about 0.133 from the parent. This check uses vertex-to-face and edge-to-edge distances on fully new extension triangles. The separate intersection check includes the transition. The parent's two pre-existing self-crossing traces, comprising nine triangle pairs, remain at their original locations and are marked in the depth figure. The other five seeds, prior versions, point sampler and renderer are unchanged.

To reproduce, run the prototype server with `--proofs` and choose **Export 863 interwoven fold**. The runner saves matched stills and 60 PNGs per orbit. The MP4 encodes those two fixed-geometry sequences side by side at 10 frames per second, including the opening frame again to close the turn. The camera orbits the static surfaces. No particle motion is used.
