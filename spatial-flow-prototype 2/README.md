# Beyond the Pixel · Stage 3 · Seed 863

This review uses the approved interwoven Stage 2 mesh and its original 62,000 points. Stage 3 adds 959 dots distributed across eight trajectories. The study is isolated here and uses the existing Stage 2 WebGL2 point renderer.

## Review

1. [Opening transit](proofs/opening-transit.png) shows the full front view, the isolated continuous route and six mesh-verified stations. The [tracked transit clip](proofs/opening-transit.mp4) follows one dot. It uses triangle visibility for the tracked dot so the passage behind the mesh is explicit.
2. [Matched point comparison](proofs/point-comparison.png) shows the Stage 2-only, trajectories-only and combined renders at the same time and framing. Individual PNGs are 900 × 1500.

   | View | Stage 2 only | Trajectories only | Combined |
   | --- | --- | --- | --- |
   | Front | [PNG](proofs/front-stage-2.png) | [PNG](proofs/front-trajectories.png) | [PNG](proofs/front-combined.png) |
   | Side | [PNG](proofs/side-stage-2.png) | [PNG](proofs/side-trajectories.png) | [PNG](proofs/side-combined.png) |
   | Three-quarter | [PNG](proofs/three-quarter-stage-2.png) | [PNG](proofs/three-quarter-trajectories.png) | [PNG](proofs/three-quarter-combined.png) |
   | Rear | [PNG](proofs/rear-stage-2.png) | [PNG](proofs/rear-trajectories.png) | [PNG](proofs/rear-combined.png) |

3. [360° orbit](proofs/orbit.mp4) and [orbit sheet](proofs/orbit-sheet.png) rotate the camera around one frozen point population. [Close-ups](proofs/details.png) show the opening, the return and the release. The [family diagnostic](proofs/trajectory-families.png) distinguishes surface-following, through-space, detached and returning paths.

## Run locally

From the project root, run `node beyond-the-pixel/spatial-flow-prototype/serve.mjs` and open [the local preview](http://127.0.0.1:8024/). Drag to orbit. Use **View** for matched poses, **Points** for the review layers and **Play** to advance the same dots along their paths.

To recreate the proof PNGs and raw frames, start the server with `--proofs`, then open [the export view](http://127.0.0.1:8024/beyond-the-pixel/spatial-flow-prototype/?review=1) and select **Export proofs**. The two MP4s are encoded from `proofs/orbit/` at 15 fps and `proofs/transit/` at 12 fps.

## How it works

The first trajectory starts on the upper extension mesh. It lifts away from the sampled fold along local normals, follows the returning shoulder, then makes a wider departure. Its subsequent guides steer it through the parent opening and out at a different depth. Other routes follow the outer ridge, break away, or curl back near the formation. For this seed the guide locations were chosen against the actual mesh. The press seed system sets differences in particle spacing, size, alpha, speed and fragmentation.

The trajectories are precomputed in XYZ and stored as polylines with arc-length tables. Playback advances distance along those same polylines. Orbit and view changes update only camera parameters. The stills and 360° orbit keep both the particle identities and their time fixed.

The opening check reconstructs a small virtual cap inside the removed parent surface. The hero route crosses that cap once at parent UV (0.2837, 0.3416) and XYZ (0.4006, −0.2212, 0.8600). The cap exists only for this check. Separate collision tests query the actual triangles on every flight segment. Excluding its intentional launch contact, the main route has certified clearance of at least 0.0215 world units after lift-off and zero triangle crossings. All eight accepted trajectories are clear. The existing two parent self-intersection traces and nine-edge weld are preserved.

In the front review camera, the dot passes 0.3001 world units behind surface 1 and later reappears 0.2095 units closer to the camera than at that hidden station. The three-quarter and rear cameras also verify a behind-to-visible sequence. The ordinary point renderer lets some of the route show through sparse surface points. The tracked clip uses ray tests so the tracer disappears behind a full triangle even where the sampled surface is porous. The two archived Stage 2 checksums match exactly. An independent reload reproduced the trajectory coordinates and the still point buffer, and returning to the same camera reproduced the PNG byte for byte. [Read the numerical report](proofs/metrics.json).

The upper release and outer turn are readable at full scale, while the central passage is easier to read in the isolated and tracked proofs. The seed-specific guide placement and the quietly drawn central transit are the main artistic limits of this pass.

## Stage 3.1

[Two-family flow development and density comparisons](STAGE-3-1.md).

## Stage 3.2

[Spatial integration, aperture measurements and mesh-depth proofs](STAGE-3-2.md).
