# Beyond the Pixel · Revised Phase 3

The same density and velocity fields guide persistent translucent squares, connective squares, and short-lived filament particles. Phase 3 uses the existing WebGL2 square renderer, cyan palette, and tone curve. See [Phase 1](../pixel-prototype/README.md) and [Phase 2](../pixel-prototype-phase-2/README.md) for their original proofs.

## Review

1. [Phase 3 contact sheet](proofs/contact-sheet.png) and [phases 1–3 at full composition](proofs/comparison-full.png).
2. [Matched medium zooms](proofs/comparison-medium.png). Each seed uses the same 650 × 890 window in all three phases.
3. [Matched close-ups](proofs/comparison-close.png). Each seed uses the same 228 × 228 region across phases, expanded 2× without smoothing before arranging the sheet.

The crop is chosen near a Phase 3 density transition, with a preference for sites where the older phases also contain visible material. The geometry moves between phases, so the same coordinates can contain strong structure in one version and open paper-like space in another.

| Seed | Phase 3, 1440 × 2400 | Native-size triptych | Phase 3 detail |
| --- | --- | --- | --- |
| 216 | [PNG](proofs/seed-216.png) | [Phases 1–3](proofs/seed-216-comparison.png) | [Crop](proofs/seed-216-detail.png) |
| 337 | [PNG](proofs/seed-337.png) | [Phases 1–3](proofs/seed-337-comparison.png) | [Crop](proofs/seed-337-detail.png) |
| 482 | [PNG](proofs/seed-482.png) | [Phases 1–3](proofs/seed-482-comparison.png) | [Crop](proofs/seed-482-detail.png) |
| 597 | [PNG](proofs/seed-597.png) | [Phases 1–3](proofs/seed-597-comparison.png) | [Crop](proofs/seed-597-detail.png) |
| 718 | [PNG](proofs/seed-718.png) | [Phases 1–3](proofs/seed-718-comparison.png) | [Crop](proofs/seed-718-detail.png) |
| 863 | [PNG](proofs/seed-863.png) | [Phases 1–3](proofs/seed-863-comparison.png) | [Crop](proofs/seed-863-detail.png) |

## Construction

- **Mechanism of the field.** The seed samples four to six separated concentrations from a noise field. Some budding concentrations grow toward neighbours and some move outward along local currents. A curved, warped density field and capped reinforcement where sources overlap give those groups irregular shoulders and channels. Openings are chosen alongside the concentrations. The field also supplies a narrower core signal and weights for particle release. There is no seed-to-layout table.
- **Four scales.** Structural particles move slowly through dense regions and leave persistent translucent squares. Medium squares support the connections with shorter deposits. Small squares mark transitions. Tiny particles are emitted around selected shoulders, move with the same currents, and can be swept around nearby openings. They carry a fading memory of the last dense region, which also affects how readily they leave marks in sparse space.
- **Selective highlights and coverage.** Only the upper tail of the core field can create enhanced highlights, and individual opacity and energy still vary there. Large and medium marks consume an area-weighted budget across every cell their square overlaps. Crowded marks are reduced or rejected, and large marks sample their corner clearance near openings. These tests never snap the marks to the budget grid. Size, energy, and opacity go to the original WebGL2 renderer, which draws hard-edged square instances without spatial blur.

## Run and reproduce

```sh
node beyond-the-pixel/pixel-prototype-phase-3/serve.mjs
```

Open [Phase 3](http://127.0.0.1:8013/beyond-the-pixel/pixel-prototype-phase-3/). Choose a seed and generate, or inspect the density and flow views. PNG export re-renders the particle instances at 1440 × 2400.

For batch proofs, start with `--proofs` and open the printed review URL. **Generate review set** writes the six images and comparisons. **Verify PNG repeats** regenerates them to compare SHA-256 digests and writes [metrics.json](proofs/metrics.json). The supplied set uses 24,000 agents, a 192 × 320 field, and 126 ticks. Exact reproduction was tested on the recorded browser and GPU.
