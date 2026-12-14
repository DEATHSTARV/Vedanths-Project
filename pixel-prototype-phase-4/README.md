# Beyond the Pixel · Phase 4

[Latest visual refinement and reference comparison](REFINEMENT.md).

[Pixel-Constructed Formations revision](PIXEL-CONSTRUCTED.md) · the proofs below are the first Phase 4 review.

Phase 4 uses the procedural compositions and density and velocity fields from [Phase 3](../pixel-prototype-phase-3/README.md) and the original WebGL2 square renderer. Its changes are in the way the square marks accumulate and in how the particles travel together. All proofs use 24,000 agents, 126 ticks, a 192 × 320 field, and a 1440 × 2400 PNG.

## Review

1. [Phase 4 contact sheet](proofs/contact-sheet.png) and [full compositions from Phases 2, 3, and 4](proofs/comparison-full.png).
2. [Matched medium zoom](proofs/comparison-medium.png). Each seed uses the same 650 × 890 source rectangle across phases.
3. [Matched close-ups](proofs/comparison-close.png). Each seed uses the same 228 × 228 source rectangle across phases, expanded 2× with nearest-neighbour sampling before assembly.

| Seed | Phase 4 PNG | Phases 2–4 at native size | Phase 4 close-up |
| --- | --- | --- | --- |
| 216 | [PNG](proofs/seed-216.png) | [Triptych](proofs/seed-216-comparison.png) | [Crop](proofs/seed-216-detail.png) |
| 337 | [PNG](proofs/seed-337.png) | [Triptych](proofs/seed-337-comparison.png) | [Crop](proofs/seed-337-detail.png) |
| 482 | [PNG](proofs/seed-482.png) | [Triptych](proofs/seed-482-comparison.png) | [Crop](proofs/seed-482-detail.png) |
| 597 | [PNG](proofs/seed-597.png) | [Triptych](proofs/seed-597-comparison.png) | [Crop](proofs/seed-597-detail.png) |
| 718 | [PNG](proofs/seed-718.png) | [Triptych](proofs/seed-718-comparison.png) | [Crop](proofs/seed-718-detail.png) |
| 863 | [PNG](proofs/seed-863.png) | [Triptych](proofs/seed-863-comparison.png) | [Crop](proofs/seed-863-detail.png) |

Seed 216 has thin curls that extend out of the masses and across openings. Seed 482 has one of the clearest separations between the dark channels, the drifting strands, and the larger square deposits. Seed 718 shows more crowded groups of curls at the lower right. Some of those turns still have similar radii.

## Construction

- **Masses.** Large squares concentrate in stronger cores with a separate area allowance. Each square consumes coverage in proportion to the part of every budget cell it overlaps. This reserves space for medium marks, which deposit more often along supported shoulders and joins. Opacity and core energy vary by particle, with the highest values clustered in a narrow part of the field. Medium squares carry 53–60% of emitted opacity-weighted square area across the six proofs. Large squares carry 14–22%. This is an instance measurement before blending.
- **Filaments.** Outlets are sampled from the same density field at sloped shoulders. A small set of moving leaders follows the shared velocity plus local noise curl, opening boundaries, and density attraction. Some leaders split from the live state of a parent. Others settle where they meet dense material again. Fine particles follow the leaders with different delays, offsets and speeds, then deposit squares according to distance travelled. The leader traces are simulated state and are not drawn as curves.
- **Atmosphere.** A subset of small drifting agents leaves dimmer and smaller marks based on recent contact with a formation. As that contact fades, isolated squares appear more sparsely. Protected openings continue to limit opacity and deposition. Cyan colour, square rasterisation, and compositing still use the earlier renderer.

## Run and verify

```sh
node beyond-the-pixel/pixel-prototype-phase-4/serve.mjs
```

Open the [local preview](http://127.0.0.1:8014/beyond-the-pixel/pixel-prototype-phase-4/). To rebuild the proofs, start with `--proofs`, open the printed review URL, and choose **Generate review set**. After generation, **Verify PNG repeats** writes the [measurement and hash report](proofs/metrics.json).

The six PNGs repeated byte for byte on the test browser and GPU. Median measurements were 4.4 ms for field preparation, 475.2 ms for particle updates, 17.6 ms for building and drawing the preview marks, and 60.1 ms for full-resolution PNG export. Performance measurements come from the verification run and will vary by environment.
