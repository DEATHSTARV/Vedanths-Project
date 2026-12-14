# Beyond the Pixel · Pixel-Constructed Formations

[Latest visual refinement](REFINEMENT.md). This page indexes the previous proof set.

This is the revised Phase 4 review. The [first Phase 4 proofs](proofs/contact-sheet.png) are kept beside it. Phases 1–3, the shared seed fields, and the existing WebGL2 square renderer are preserved.

## Review

[Six-seed contact sheet](proofs/pixel-constructed/contact-sheet.png) · [Full compositions from Phases 2–4](proofs/pixel-constructed/comparison-full.png) · [Matched medium zoom](proofs/pixel-constructed/comparison-medium.png) · [Matched close-ups](proofs/pixel-constructed/comparison-close.png) · [Diagnostic overview](proofs/pixel-constructed/diagnostics.png)

| Seed | 1440 × 2400 PNG | Full-size comparison | Close-up | Scale, field, and trajectories |
| --- | --- | --- | --- | --- |
| 216 | [PNG](proofs/pixel-constructed/seed-216.png) | [Phases 2–4](proofs/pixel-constructed/seed-216-comparison.png) | [Crop](proofs/pixel-constructed/seed-216-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-216-diagnostics.png) |
| 337 | [PNG](proofs/pixel-constructed/seed-337.png) | [Phases 2–4](proofs/pixel-constructed/seed-337-comparison.png) | [Crop](proofs/pixel-constructed/seed-337-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-337-diagnostics.png) |
| 482 | [PNG](proofs/pixel-constructed/seed-482.png) | [Phases 2–4](proofs/pixel-constructed/seed-482-comparison.png) | [Crop](proofs/pixel-constructed/seed-482-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-482-diagnostics.png) |
| 597 | [PNG](proofs/pixel-constructed/seed-597.png) | [Phases 2–4](proofs/pixel-constructed/seed-597-comparison.png) | [Crop](proofs/pixel-constructed/seed-597-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-597-diagnostics.png) |
| 718 | [PNG](proofs/pixel-constructed/seed-718.png) | [Phases 2–4](proofs/pixel-constructed/seed-718-comparison.png) | [Crop](proofs/pixel-constructed/seed-718-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-718-diagnostics.png) |
| 863 | [PNG](proofs/pixel-constructed/seed-863.png) | [Phases 2–4](proofs/pixel-constructed/seed-863-comparison.png) | [Crop](proofs/pixel-constructed/seed-863-detail.png) | [Diagnostic](proofs/pixel-constructed/seed-863-diagnostics.png) |

Review the whole compositions before the zooms. The medium and close sheets use the same source coordinates across phases for each seed. **216** has densely tiled concentrations with dark channels. **482** makes the relationship between a filament and adjoining squares easy to see. **597** shows several different edge treatments, from a hard tiled shoulder to a sparse curl. Some bright filaments still look more continuous and evenly lit than the reference, particularly where groups bunch together.

## What changed

- Structural and connective deposits are seated in small patches with related square sizes and alignment. The patch spacing and offset drift across the page. A geometric face-coverage check limits how much of a medium square can sit over existing medium squares. Separate opacity and anchor budgets still allow some overlap and translucent depth.
- Tile energy and opacity vary within each patch. Short highlights use stronger marks in high-core regions. The original renderer still shades and draws each square instance directly.
- Shared filament leaders use irregular circulation, local curl, and the density field to move and split. Fine marks thin out in size and density toward the end of each filament. Sparse boundary particles have a fading memory of the last dense area they crossed. The diagnostics show the actual shared paths and split points; those lines appear only on the diagnostic images.

## Run or reproduce

```sh
node beyond-the-pixel/pixel-prototype-phase-4/serve.mjs
```

Open the [local preview](http://127.0.0.1:8015/beyond-the-pixel/pixel-prototype-phase-4/). For the review batch, start the server with `--proofs` and open the printed URL. **Generate review set** writes the PNGs and comparison sheets here. **Verify PNG repeats** compares each saved PNG with a fresh render from the same seed and writes the [timings and hashes](proofs/pixel-constructed/metrics.json). The review uses 24,000 agents, 126 ticks, and a 192 × 320 field. Exact repeatability applies to the tested browser and GPU.
