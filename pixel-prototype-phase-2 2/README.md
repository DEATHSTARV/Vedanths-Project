# Beyond the Pixel · Phase 2

This version tests structural density and the middle scale of square marks. It lives beside the original pixel prototype and uses the same WebGL2 renderer, square shader, compositing, flow shader, seeded composition planner, and PNG export. [Phase 1 source and artwork](../pixel-prototype/README.md)

## Review in order

1. Open the [Phase 2 contact sheet](proofs/contact-sheet.png) and the [six complete before/after compositions](proofs/comparison.png). Phase 1 is on the left in each pair. Each proof uses 24,000 agents, a 192 × 320 field, and 126 ticks.
2. Compare the bridge in **337**, the branches and lateral opening in **597**, and the arch around the dark centre in **482**. **718** has the broadest change and still has the most even-looking dense section. **863** keeps more of its separated island structure.
3. Open the [matched crops](proofs/comparison-details.png). Each pair samples the exact same 224 × 224 region in the original files and expands it 2× for inspection. The crop is chosen around a transition where Phase 2 reinforces an overlapping field. The individual files retain that 2× enlargement.
4. See [repeatability, mark hierarchy, and timings](proofs/metrics.json). The review utility regenerates both versions in the same browser session, alternates which version runs first for each seed, and compares the PNG digests to the saved artwork. It then regenerates Phase 2 once more. The timings are single runs per seed, with field readback, particle initialization, fixed-tick updates, preview upload and GPU completion, and PNG export measured separately.

| Seed | Arrangement | Phase 2 PNG | Full-size before/after | Phase 2 crop |
| --- | --- | --- | --- | --- |
| 216 | Shear | [PNG](proofs/seed-216.png) | [Pair](proofs/seed-216-comparison.png) | [Crop](proofs/seed-216-detail.png) |
| 337 | Estuary | [PNG](proofs/seed-337.png) | [Pair](proofs/seed-337-comparison.png) | [Crop](proofs/seed-337-detail.png) |
| 482 | Broken arch | [PNG](proofs/seed-482.png) | [Pair](proofs/seed-482-comparison.png) | [Crop](proofs/seed-482-detail.png) |
| 597 | Undertow | [PNG](proofs/seed-597.png) | [Pair](proofs/seed-597-comparison.png) | [Crop](proofs/seed-597-detail.png) |
| 718 | Collision | [PNG](proofs/seed-718.png) | [Pair](proofs/seed-718-comparison.png) | [Crop](proofs/seed-718-detail.png) |
| 863 | Archipelago | [PNG](proofs/seed-863.png) | [Pair](proofs/seed-863-comparison.png) | [Crop](proofs/seed-863-detail.png) |

## What changed

- **Density.** The strongest source still establishes the main shape. Where additional sources overlap with it, their contributions raise support by a capped amount. Warped noise and ridges vary that reinforcement. The existing clearance mask still reduces the entire field at protected openings. The shader also carries the original density separately, so particle energy and the renderer's density input continue to use the original lighting rule.
- **Particle hierarchy.** Current-followers are born more often where that support connects regions and slow down locally. The size of a visible square now depends on the conditions where it lands. Medium squares form the connecting material. Small squares stay mobile around the edges. Large live squares are selected from energetic settlers in strong cores and spaced by a coarser occupancy limit.
- **Accumulation.** Exposed fine trails expire sooner than supported deposits. A spatial budget admits at most two retained medium marks per bin, reduces the second mark's opacity, and limits medium live marks in the same bin. The budget leaves positions continuous. Deposition and live visibility taper at protected openings.

## Run or regenerate

```sh
node beyond-the-pixel/pixel-prototype-phase-2/serve.mjs
```

Open the [Phase 2 preview](http://127.0.0.1:8012/beyond-the-pixel/pixel-prototype-phase-2/). The Phase 1 preview can run separately on port 8011. Add `--proofs` to the Phase 2 server command to enable the two review actions. **Generate review set** writes the six PNGs and paired sheets. **Verify and time review set** checks reproducibility and records timings. Both actions write only to the Phase 2 proof directory. A repeated digest is evidence for the tested browser and GPU.
