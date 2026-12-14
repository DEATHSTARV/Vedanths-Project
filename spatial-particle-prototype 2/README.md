# Beyond the Pixel · Spatial formations
## Stage 2 · Static geometry and points

Start with the [six full compositions](proofs/contact-sheet.png). For the strongest read on depth, look at seed 863 from the front and side, then compare it with the more separated bodies of seed 718. All artwork views show points alone. The geometry diagnostics use surfaces, lines, and colour to make the construction inspectable.

| Seed | Full composition | Front | Side | Three-quarter | Close-up | Surface layers | Geometry diagnostics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 216 | [PNG](proofs/seed-216.png) | [Front](proofs/seed-216-front.png) | [Side](proofs/seed-216-side.png) | [Three-quarter](proofs/seed-216-three-quarter.png) | [Detail](proofs/seed-216-detail.png) | [Layers](proofs/seed-216-layers.png) | [Diagnostics](proofs/seed-216-diagnostics.png) |
| 337 | [PNG](proofs/seed-337.png) | [Front](proofs/seed-337-front.png) | [Side](proofs/seed-337-side.png) | [Three-quarter](proofs/seed-337-three-quarter.png) | [Detail](proofs/seed-337-detail.png) | [Layers](proofs/seed-337-layers.png) | [Diagnostics](proofs/seed-337-diagnostics.png) |
| 482 | [PNG](proofs/seed-482.png) | [Front](proofs/seed-482-front.png) | [Side](proofs/seed-482-side.png) | [Three-quarter](proofs/seed-482-three-quarter.png) | [Detail](proofs/seed-482-detail.png) | [Layers](proofs/seed-482-layers.png) | [Diagnostics](proofs/seed-482-diagnostics.png) |
| 597 | [PNG](proofs/seed-597.png) | [Front](proofs/seed-597-front.png) | [Side](proofs/seed-597-side.png) | [Three-quarter](proofs/seed-597-three-quarter.png) | [Detail](proofs/seed-597-detail.png) | [Layers](proofs/seed-597-layers.png) | [Diagnostics](proofs/seed-597-diagnostics.png) |
| 718 | [PNG](proofs/seed-718.png) | [Front](proofs/seed-718-front.png) | [Side](proofs/seed-718-side.png) | [Three-quarter](proofs/seed-718-three-quarter.png) | [Detail](proofs/seed-718-detail.png) | [Layers](proofs/seed-718-layers.png) | [Diagnostics](proofs/seed-718-diagnostics.png) |
| 863 | [PNG](proofs/seed-863.png) | [Front](proofs/seed-863-front.png) | [Side](proofs/seed-863-side.png) | [Three-quarter](proofs/seed-863-three-quarter.png) | [Detail](proofs/seed-863-detail.png) | [Layers](proofs/seed-863-layers.png) | [Diagnostics](proofs/seed-863-diagnostics.png) |

The first 216 test revealed depth across views, but some forms read as flat fins and the upper structures were too faint. The final set adds localized bulges and counter-curves alongside the tighter folds, and increases the visibility of quieter surfaces. The side view of 597 shows how large overlapping folds wrap around a central opening. Seed 863 has a tight luminous region surrounded by thinner surfaces at different depths. Seed 718 distributes its weight across clearly separated bodies. Some outer folds still look pointed or papery, especially in 482. The first reference carries more depth through its dimmer middle layers. Existing variation in the silhouettes is clearer than that variation in material depth.

## How the static forms are made

- [Composition](src/composition.js) seeds the number, placement, orientation, and weight of primary patches, including depth separation and volumes where openings should remain.
- [Surface formation](src/formations.js) builds each patch in its own frame. Local broad bending, finite-width hinges, narrowing, asymmetric widening, and compound bulges create the folds. Some hinges turn past a right angle, bringing part of a patch back over its earlier material. Secondary patches take their start from local positions and normals on primary ones. Smaller detached patches inherit traits from a parent.
- [Meshing](src/mesh.js) clips triangles to irregular patch domains, including clipped edges, interior holes, and protected openings. It measures changes in adjacent triangle normals for the curvature view and captures actual boundaries.
- [Intersections](src/intersections.js) use 3D buckets to choose candidate pairs. A transverse crossing has a shared segment from the two triangle-plane slices. Near-parallel pairs use tolerances, projected overlap, and contact tests for tangent, coplanar overlap, and close pass. These tags do not automatically brighten a contact. Selected crossings gain a local concentration based on proximity to the focus, ridge strength, and crossing angle.
- [Sampling](src/particles.js) weights surface area separately for coverage, ridges, selected crossings, broken edges, and detached fragments. Structured changes in material and opacity make sparse layers visible through gaps. The renderer uses perspective and depth testing on the sampled XYZ points.
- [Diagnostics](src/diagnostics.js) show normals as RGB, face-to-face curvature, the local ridge score, open boundaries, crossing segments and nearby contacts, and the sampled density. Use **Surface** in the preview to isolate a patch. Its orbit and preset views use one immutable scene for the loaded seed.

## Run and reproduce

From the project root:

```sh
node beyond-the-pixel/spatial-particle-prototype/serve.mjs
```

Open the [local preview](http://127.0.0.1:8019/beyond-the-pixel/spatial-particle-prototype/). Drag to orbit or use the arrow keys with the canvas focused. The **Camera**, **View**, and **Surface** controls change how the current scene is displayed. Generating a seed is the only control that rebuilds the scene. **Export PNG** uses the current camera at 1440 × 2400.

Start with `--proofs` and open the [review preview](http://127.0.0.1:8019/beyond-the-pixel/spatial-particle-prototype/?review=1) to save the first proof or the whole set. Each six-seed review compares the artwork after the alternate views and then regenerates each seed to compare the mesh, point data, and full PNG. All six matched in the review environment. [Hashes and counts](proofs/metrics.json)

## Stage 2 structural refinement

The [matched three-quarter contact sheet](refinement/contact-sheet.png) compares the same camera framing within each seed. The detailed sheets add the front, side, rear, a close-up around the same point in the surface's material coordinates, and one isolated primary patch. The [original Stage 2 proofs](proofs/contact-sheet.png) are still in `proofs/`.

| Seed | Before / after at all six views | Before · three-quarter | After · three-quarter | After · geometry of the isolated surface |
| --- | --- | --- | --- | --- |
| 597 | [Comparison](refinement/seed-597-comparison.png) | [Before](refinement/before/seed-597-three-quarter.png) | [After](refinement/after/seed-597-three-quarter.png) | [Diagnostics](refinement/after/seed-597-diagnostics.png) |
| 863 | [Comparison](refinement/seed-863-comparison.png) | [Before](refinement/before/seed-863-three-quarter.png) | [After](refinement/after/seed-863-three-quarter.png) | [Diagnostics](refinement/after/seed-863-diagnostics.png) |
| 216 | [Comparison](refinement/seed-216-comparison.png) | [Before](refinement/before/seed-216-three-quarter.png) | [After](refinement/after/seed-216-three-quarter.png) | [Diagnostics](refinement/after/seed-216-diagnostics.png) |
| 337 | [Comparison](refinement/seed-337-comparison.png) | [Before](refinement/before/seed-337-three-quarter.png) | [After](refinement/after/seed-337-three-quarter.png) | [Diagnostics](refinement/after/seed-337-diagnostics.png) |
| 482 | [Comparison](refinement/seed-482-comparison.png) | [Before](refinement/before/seed-482-three-quarter.png) | [After](refinement/after/seed-482-three-quarter.png) | [Diagnostics](refinement/after/seed-482-diagnostics.png) |
| 718 | [Comparison](refinement/seed-718-comparison.png) | [Before](refinement/before/seed-718-three-quarter.png) | [After](refinement/after/seed-718-three-quarter.png) | [Diagnostics](refinement/after/seed-718-diagnostics.png) |

The full-size individual views are in `refinement/before/` and `refinement/after/`. The file suffixes are `front`, `side`, `three-quarter`, `rear`, `detail`, `isolation`, and `diagnostics`.

- **597 was reviewed first.** Its large return now reads as a broader surface in the side view and remains recognisable in the front and rear views. The isolated surface shows that the opening belongs to the mesh. Its principal return still carries much of the visual weight.
- **863 received a narrower adjustment.** All four primary meshes are identical to the originals. The high offshoot was moved toward the retained edge of its own parent, with a small gap left open. Two outer secondary surfaces shifted in depth. Sampling was recomputed with the shared curvature rule.
- **Surface geometry.** A hinge first turns the material through a curved band, then carries the broad return along the outgoing tangent. The next hinge uses axes measured on the already-folded surface. Pinched sections open into wider shoulders. Apertures are clipped from the triangle mesh in material coordinates. Secondary roots start from retained surface and use its local axes. Detached fragments start near retained edges.
- **Sampling and rendering.** Measured changes across neighbouring mesh normals drive ridge selection. A crease score can modulate that selection only where curvature supports it. The review keeps the point budget at 62,000 per seed and uses the original renderer, palette, and brightness controls. It uses a fixed mesh and point buffer for all camera views within each version. [Reproduction and camera checks](refinement/metrics.json)

Choose **Original** or **Refined** before pressing **Generate seed** in the orbitable preview. With `--proofs`, use **Compare seed 597**, **Compare seed 863**, or **Compare all six** to export into the separate refinement folder.

The [focused seed 863 correction](correction-863/README.md) includes the welded upper extension, matched close-ups and surface isolations, and the updated six-seed contact sheet.
