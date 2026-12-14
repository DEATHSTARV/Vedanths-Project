# Beyond the Pixel · Phase 1

[Open the contact sheet](../outputs/digital/btp-phase-1-contact-sheet.svg). Each proof links to its individual SVG. Open the sheet or any individual file directly in a browser. The review set includes 12 seeds, each on an A4 portrait and landscape page.

## Generate proofs

From the project folder, run the Node script. It uses the repository's existing JavaScript modules.

```sh
node beyond-the-pixel/render.mjs
node beyond-the-pixel/render.mjs 41 portrait
node beyond-the-pixel/render.mjs 8,14,44 both
```

Use any non-negative safe integer for the seed. The second argument accepts `portrait`, `landscape`, or `both` (the default). Multiple proofs produce their own contact sheet. The renderer writes to `outputs/digital/`. The number at the start of a filename is the proof's position in that batch. The seed and orientation determine the artwork.

For a local browser URL, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory outputs/digital` and open the [local sheet](http://127.0.0.1:8000/btp-phase-1-contact-sheet.svg).

## How the drawing grows

1. **Compose the page.** The seed chooses one of five broad spatial arrangements and varies tilt, spacing, directions, relative cluster strength, and how the main routes meet. The plan marks out both smaller regions where growth can gather and areas where the paper should stay open.
2. **Build the main bodies.** The Gesture Lab's measured splines give the main paths a continuous curve. The growth pass bends these guides and varies their width along the way. Around some clusters, the body grows a second curve alongside the first. It can return to the body and enclose a narrow opening, or end freely.
3. **Grow branches locally.** Each new tip inherits a heading and gets its own turn, curl, and travel distance. It compares density on either side of its next step for a small steering adjustment. Density has a greater effect on how thick a path gets and how likely it is to spawn extensions. Tips turn away from reserved space. Near another path, an eligible tip can join it if the directions are compatible. Other tips taper or stop.
4. **Draw the final shape.** Each path is sampled along its centre. Its two edges swell and contract independently, and the press pen joins those edges into a black SVG silhouette. Thin extensions emerge in bursts around denser areas.

The planner and growth pass use separate random streams derived from the same seed. Changing a growth rule does not change which plan the seed makes.

## Data for later work

- `planOrganismComposition(chance, page)` returns plain JSON-compatible data. Dimensions and points are in millimetres. `routes` carry guide points, dominant directions, relative weights, and branching tendencies. `clusters` and `secondaryRegions` describe the locations and strengths of dense areas. `voids` describe reserved openings. `sampleOrganismDensity(plan, point)` reads the scalar density from those records without building any geometry.
- `growOrganismGeometry(plan, chance, makeCurve)` returns `paths` and a count of grown tip joins. Each path records its role, parent, optional join target, and ordered centreline samples with normals and left and right widths. The runner supplies the Gesture Lab curve adapter and turns the result into SVG.

## Individual proofs

| Seed | Arrangement | Portrait | Landscape |
| --- | --- | --- | --- |
| 1 | Delta | [SVG](../outputs/digital/001_seed-1_btp-portrait.svg) | [SVG](../outputs/digital/001_seed-1_btp-landscape.svg) |
| 2 | Current | [SVG](../outputs/digital/002_seed-2_btp-portrait.svg) | [SVG](../outputs/digital/002_seed-2_btp-landscape.svg) |
| 3 | Eddy | [SVG](../outputs/digital/003_seed-3_btp-portrait.svg) | [SVG](../outputs/digital/003_seed-3_btp-landscape.svg) |
| 4 | Rift | [SVG](../outputs/digital/004_seed-4_btp-portrait.svg) | [SVG](../outputs/digital/004_seed-4_btp-landscape.svg) |
| 5 | Delta | [SVG](../outputs/digital/005_seed-5_btp-portrait.svg) | [SVG](../outputs/digital/005_seed-5_btp-landscape.svg) |
| 7 | Current | [SVG](../outputs/digital/006_seed-7_btp-portrait.svg) | [SVG](../outputs/digital/006_seed-7_btp-landscape.svg) |
| 8 | Eddy | [SVG](../outputs/digital/007_seed-8_btp-portrait.svg) | [SVG](../outputs/digital/007_seed-8_btp-landscape.svg) |
| 13 | Confluence | [SVG](../outputs/digital/008_seed-13_btp-portrait.svg) | [SVG](../outputs/digital/008_seed-13_btp-landscape.svg) |
| 14 | Confluence | [SVG](../outputs/digital/009_seed-14_btp-portrait.svg) | [SVG](../outputs/digital/009_seed-14_btp-landscape.svg) |
| 31 | Current | [SVG](../outputs/digital/010_seed-31_btp-portrait.svg) | [SVG](../outputs/digital/010_seed-31_btp-landscape.svg) |
| 41 | Rift | [SVG](../outputs/digital/011_seed-41_btp-portrait.svg) | [SVG](../outputs/digital/011_seed-41_btp-landscape.svg) |
| 44 | Delta | [SVG](../outputs/digital/012_seed-44_btp-portrait.svg) | [SVG](../outputs/digital/012_seed-44_btp-landscape.svg) |

## Artistic review

Seed 8 shows a broad mass wrapping an open bay. Seed 14 in portrait shows how thin crossings can connect unequal masses across open paper. Compare these with seed 44, where the triangular opening reads strongly but the sharper junctions can look constructed. The current family can still fall into a zigzag, especially seed 2. Some small return loops bunch at the heavier junctions and some fine tips virtually disappear at contact-sheet scale. These are geometry decisions to evaluate at full size.
