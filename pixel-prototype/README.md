# Beyond the Pixel

Thousands of independent square marks form dense cyan currents and smaller satellites. This prototype uses its own source regions and density fields and reads the press's seeded random utility.

## Run locally

From the project folder, start the dependency-free preview server with Node.js.

```sh
node beyond-the-pixel/pixel-prototype/serve.mjs
```

Open the [local prototype](http://127.0.0.1:8011/beyond-the-pixel/pixel-prototype/). The browser needs WebGL2 with float render-target support. Change the seed, particle count, field height, or tick count and choose **Generate**. **Play** advances in fixed ticks. **Density** and **Flow** show the fields used by the same simulation. **Export PNG** renders the current state at 1440 × 2400.

## Review set

[Six-seed contact sheet](proofs/contact-sheet.png) · [Square details](proofs/detail-sheet.png) · [Density and flow diagnostics](proofs/field-sheet.png) · [Timing and repeatability data](proofs/metrics.json)

| Seed | Spatial arrangement | Image | Close-up | Fields |
| --- | --- | --- | --- | --- |
| 216 | Shear | [PNG](proofs/seed-216.png) | [Crop](proofs/seed-216-detail.png) | [Diagnostic](proofs/seed-216-fields.png) |
| 337 | Estuary | [PNG](proofs/seed-337.png) | [Crop](proofs/seed-337-detail.png) | [Diagnostic](proofs/seed-337-fields.png) |
| 482 | Broken arch | [PNG](proofs/seed-482.png) | [Crop](proofs/seed-482-detail.png) | [Diagnostic](proofs/seed-482-fields.png) |
| 597 | Undertow | [PNG](proofs/seed-597.png) | [Crop](proofs/seed-597-detail.png) | [Diagnostic](proofs/seed-597-fields.png) |
| 718 | Collision | [PNG](proofs/seed-718.png) | [Crop](proofs/seed-718-detail.png) | [Diagnostic](proofs/seed-718-fields.png) |
| 863 | Archipelago | [PNG](proofs/seed-863.png) | [Crop](proofs/seed-863-detail.png) | [Diagnostic](proofs/seed-863-fields.png) |

To regenerate the set, start the server with `--proofs`, open the printed URL, and choose **Generate review set**. The server listens on loopback and accepts the named proof files in that mode. Each seed generates twice at 24,000 agents, 126 ticks, and a 192 × 320 field. The review routine compares SHA-256 hashes of the resulting PNGs. The timing file records the first render of each seed. Field timing includes GPU readback. Update timing excludes browser yields. Render timing includes instance upload and GPU completion at 720 × 1200. Export timing includes rendering at 1440 × 2400, readback, and PNG encoding. These measurements apply to the recorded browser and machine.

## How a seed becomes a drawing

1. **Composition.** `composition.js` chooses a spatial arrangement, then jitters overlapping source regions, dominant headings, circulation, and protected openings with the seed. The regions can meet or leave a gap, and the field shapes their margins.
2. **Density and flow.** `fields.js` evaluates warped and ridged FBM on a small float texture. Broad density and tighter cores serve different roles in birth, brightness, and particle size. The velocity starts with directional forces, vortices, and a perpendicular gradient of density. Seven fixed passes of curl-driven confinement and velocity advection reshape it. The resulting field is read back once and bilinearly sampled by the agents.
3. **Population and interactions.** `population.js` uses a separate seeded stream for births and lifetimes. Settlers move slowly in dense regions, current-followers carry most of the deposits, and scouts move more independently. A short-lived population renews fine strands in narrow concentrations and around satellite arcs. A spatial grid selects nearby particles. Actual separation determines attraction, short-range repulsion, and alignment. The grid stores a bounded rotating subset, which keeps the work per agent bounded even at dense junctions. Deposits are square samples left by moving particles, and the oldest deposits leave the buffer as it fills.
4. **Rendering and export.** `renderer.js` uploads a batch containing the living particles and accumulated deposits. A WebGL2 instanced draw constructs one axis-aligned quad per mark, with its own size, energy, and opacity. Quad edges snap to device pixels. Compositing changes the tonal response of the accumulated marks. Export re-renders the same marks at a larger resolution and encodes the resulting framebuffer. There is no spatial blur or post-process pixelation in this proof set.

## Source credits

The noise functions from [Galaxy Generator](https://github.com/zeitport/galaxy-generator/blob/c6ed14ca34fa7b21422b2ae07e48c5d04b30a3a4/src/shaders/galaxy.frag.glsl#L68) carry its MIT notice in `shaders/density.glsl`. The advection, curl, and confinement passes adapted from [Flow](https://github.com/yulcat/flow/blob/c81a6be06ea1aa4ff90d931a0cc8e4b685015c8d/js/shaders.js#L41) retain the upstream credit and MIT terms in `shaders/flow.glsl`. The project uses manual bilinear velocity sampling in the advection pass, so the float textures can use nearest filtering.

The independent particle implementation takes behavioural and storage cues from [Vector Field Simulation](https://github.com/kananb/Vector-Field-Simulation/blob/8fa23b1425257fa0b738010fb50b4ef2148077ad/vector_field.js#L109) and [Generative Art Gallery](https://github.com/aljazfrancic/generative-art-gallery/blob/1683d480befc59e72237eddb5b31b95bdfa4aa8b/src/algorithms/flow-field.js). [Bitmap](https://github.com/oxolegit/bitmap/blob/d6fb2b4973fd575df2e0712ec0f6be52b96ccf00/gen/fields.js#L272) informed the perpendicular-gradient treatment and the hard-edged review crops.
