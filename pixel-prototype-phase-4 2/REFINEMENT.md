# Beyond the Pixel · Phase 4 Refinement

[Reference beside seeds 216, 718, and 863](proofs/refinement/reference-comparison.png), in that order from left to right. The reference is the image supplied for the brief. [Six-seed contact sheet](proofs/refinement/contact-sheet.png)

## Compare the work

1. [Full compositions · Phases 2, 3, and refined Phase 4](proofs/refinement/comparison-full.png)
2. [Matched medium zoom](proofs/refinement/comparison-medium.png)
3. [Matched close-ups](proofs/refinement/comparison-close.png)
4. [Square scale, density, and rendered filament deposits](proofs/refinement/diagnostics.png)

The medium and close sheets use the same pixel coordinates for each seed across the three phases. The diagnostic filament panels show actual rendered square positions over a dim field preview. The field is invisible in the artwork.

| Seed | Refined PNG · 1440 × 2400 | Full-size comparison | Close-up | Diagnostic |
| --- | --- | --- | --- | --- |
| 216 | [PNG](proofs/refinement/seed-216.png) | [Phases 2–4](proofs/refinement/seed-216-comparison.png) | [Crop](proofs/refinement/seed-216-detail.png) | [Panels](proofs/refinement/seed-216-diagnostics.png) |
| 337 | [PNG](proofs/refinement/seed-337.png) | [Phases 2–4](proofs/refinement/seed-337-comparison.png) | [Crop](proofs/refinement/seed-337-detail.png) | [Panels](proofs/refinement/seed-337-diagnostics.png) |
| 482 | [PNG](proofs/refinement/seed-482.png) | [Phases 2–4](proofs/refinement/seed-482-comparison.png) | [Crop](proofs/refinement/seed-482-detail.png) | [Panels](proofs/refinement/seed-482-diagnostics.png) |
| 597 | [PNG](proofs/refinement/seed-597.png) | [Phases 2–4](proofs/refinement/seed-597-comparison.png) | [Crop](proofs/refinement/seed-597-detail.png) | [Panels](proofs/refinement/seed-597-diagnostics.png) |
| 718 | [PNG](proofs/refinement/seed-718.png) | [Phases 2–4](proofs/refinement/seed-718-comparison.png) | [Crop](proofs/refinement/seed-718-detail.png) | [Panels](proofs/refinement/seed-718-diagnostics.png) |
| 863 | [PNG](proofs/refinement/seed-863.png) | [Phases 2–4](proofs/refinement/seed-863-comparison.png) | [Crop](proofs/refinement/seed-863-detail.png) | [Panels](proofs/refinement/seed-863-diagnostics.png) |

## Visual reading

**718** is the clearest example of a more continuous pixel body bending around a dark pocket. **216** has the easiest transition to follow from a dense shoulder, into a curling stream, then back into scattered squares. The side-by-side also makes the remaining distance visible. The reference concentrates more of its visual weight into one through-going current, with brighter local knots and finer tapering strands. **863** still reads as several bands with open water between them, and some turns in the set retain an outlined appearance.

## Code and reproduction

- `formation.js` supplies a few seed-specific concentrations where larger existing concentrations can reinforce each other. Candidate sites within protected openings are excluded. The original field baker, seed source, and procedural plan still supply the underlying system.
- `population.js` gives coherent releases a shared velocity impulse. Each particle integrates from its own position through the field. On returning to denser material, some particles slow and deposit slightly larger squares. The final image contains only square instances.
- `placement.js` and `coverage.js` control local square spacing and overlap. A few accepted medium facets are drawn at the surface of stronger concentrations so their edges remain visible. The existing renderer, colour palette, and compositor are shared unchanged.

Run `node beyond-the-pixel/pixel-prototype-phase-4/serve.mjs` and open the [refined Phase 4 preview](http://127.0.0.1:8016/beyond-the-pixel/pixel-prototype-phase-4/). To repeat the six-seed run, start with `--proofs` and open the printed review URL. Generate the review set, then run **Verify PNG repeats**. The batch uses 24,000 agents, a 192 × 320 density grid, and 126 ticks. The supplied reference strip was assembled separately for visual review. [Technical verification](proofs/refinement/metrics.json)
