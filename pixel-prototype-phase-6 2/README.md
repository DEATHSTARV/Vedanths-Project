# Beyond the Pixel · Phase 6

Phase 6 grows interacting structures from settled square particles. It runs beside Phase 5 and uses the same WebGL2 square renderer, cyan palette, compositor, and PNG export.

## Review the artwork

Start with the [native-size seed 216 comparison](proofs/seed-216-comparison.png) and the [six full Phase 5 / Phase 6 pairs](proofs/comparison-full.png). The [standalone contact sheet](proofs/contact-sheet.png) shows the six Phase 6 prints without the earlier images.

| Seed | Full PNG | Medium zoom | Close-up | Growth, density and scale | Native-size Phase 5 / 6 |
| --- | --- | --- | --- | --- | --- |
| 216 | [PNG](proofs/seed-216.png) | [Medium](proofs/seed-216-medium.png) | [Close](proofs/seed-216-detail.png) | [Diagnostics](proofs/seed-216-diagnostics.png) | [Pair](proofs/seed-216-comparison.png) |
| 337 | [PNG](proofs/seed-337.png) | [Medium](proofs/seed-337-medium.png) | [Close](proofs/seed-337-detail.png) | [Diagnostics](proofs/seed-337-diagnostics.png) | [Pair](proofs/seed-337-comparison.png) |
| 482 | [PNG](proofs/seed-482.png) | [Medium](proofs/seed-482-medium.png) | [Close](proofs/seed-482-detail.png) | [Diagnostics](proofs/seed-482-diagnostics.png) | [Pair](proofs/seed-482-comparison.png) |
| 597 | [PNG](proofs/seed-597.png) | [Medium](proofs/seed-597-medium.png) | [Close](proofs/seed-597-detail.png) | [Diagnostics](proofs/seed-597-diagnostics.png) | [Pair](proofs/seed-597-comparison.png) |
| 718 | [PNG](proofs/seed-718.png) | [Medium](proofs/seed-718-medium.png) | [Close](proofs/seed-718-detail.png) | [Diagnostics](proofs/seed-718-diagnostics.png) | [Pair](proofs/seed-718-comparison.png) |
| 863 | [PNG](proofs/seed-863.png) | [Medium](proofs/seed-863-medium.png) | [Close](proofs/seed-863-detail.png) | [Diagnostics](proofs/seed-863-diagnostics.png) | [Pair](proofs/seed-863-comparison.png) |

[Matched medium crops](proofs/comparison-medium.png) · [Matched close-up crops](proofs/comparison-close.png) · [Combined diagnostics](proofs/diagnostics.png). Both phases are cropped at the same coordinates for each seed.

The first 216 pass fused too much of its lower half. The revised proof separates the tall left formation, upper-middle lobe, and lower-right body with dark channels and narrower contacts. I reviewed that image at full scale before running the remaining seeds. Seed 482 collects most of its weight in the upper half and leaves a broad lower opening. Seed 597 distributes the weight in staggered bodies across the frame. Seed 863 leaves a group of broad lobes separated by winding gaps.

At medium scale, the wider gaps and uneven clustering make the relationships between bodies easier to read. At close range, hard-edged medium squares carry those bodies and a few larger translucent squares sit behind them. Phase 6 still reads as a heavier mosaic than the cyan reference. The finest extensions sometimes disappear at full scale, and 337 and 718 crowd several bodies into a compact block. The reference has a broader transition from bright concentrations into translucent folds and longer, more legible peripheral tendrils.

## How the squares grow

1. [The composition plan](composition.js) chooses a set of starting squares with different headings, budgets, and pairwise affinity. It keeps enough distance between starts for each to have room to develop.
2. [The growth engine](growth.js) tests new squares beside already settled squares. It mixes the local inherited direction with bending and sideways exploration. The placement score reads actual neighbours and the pressure of the terrain. An accepted square may support more growth later. Secondary fronts launch from settled parents with open space to grow in.
3. [Neighbour interactions](interactions.js) check the positions of nearby squares. Compatible fronts can close the gap at particular sites. Elsewhere clearance between fronts leaves a channel, and local resistance can split one advance into two shoulders. There is no rendered field or silhouette mask.
4. [Scale and placement](placement.js) use settled neighbours, local grain, growth stage, and contacts to vary size, transparency, and brightness. [The population](population.js) applies the existing area-based overlap budget when making the WebGL2 instance list. [Peripheral particles](periphery.js) inherit direction from exposed squares, with enough local variation to curl, disperse, or reach another occupied edge.

The growth diagnostics show settled squares by family at three ticks. Outlined markers are the origins of primary and secondary fronts. White marks show where a new square is near compatible growth from another family. The density diagnostic counts settled squares in each bin, and the scale diagnostic uses the visible square instances.

## Run and reproduce

From the project root:

```sh
node beyond-the-pixel/pixel-prototype-phase-6/serve.mjs
```

Open [the local preview](http://127.0.0.1:8018/beyond-the-pixel/pixel-prototype-phase-6/). Change **Seed** and press **Generate**. **Ticks** shows the growth at different stages, and **View** switches to density or growth families. **Export PNG** writes a 1440 × 2400 image. The review settings use a 24,000-agent budget and 126 ticks. The budget includes both structural and peripheral particles, and fewer appear in the print after overlap and visibility checks.

Starting the server with `--proofs` enables the [review controls](http://127.0.0.1:8018/beyond-the-pixel/pixel-prototype-phase-6/?review=1). Save the 216 proof and inspect it before generating the batch. **Verify PNG repeats** rerenders each seed and checks the resulting file against the saved PNG. All six matched byte-for-byte in the recorded browser and GPU environment. [Timings and hashes](proofs/metrics.json)
