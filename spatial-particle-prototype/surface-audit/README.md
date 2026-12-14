# Stage 2 · Whole-surface audit

This is a read-only review of the existing Stage 2 geometry. The first five rows use their saved refined generator and compare its earlier and refined point proofs. For 863, the before/after pair is the previous welded panel and the latest folded panel. The nine-edge welded fold exists only in 863. The other seeds are comparison cases for the broader surface generator.

| Seed | Full mesh, normals and curvature from four views, plus close profiles | Archived before/after point rendering |
| --- | --- | --- |
| 216 | [Mesh review](proofs/seed-216-existing-refined.png) | [Point comparison](../refinement/seed-216-comparison.png) |
| 337 | [Mesh review](proofs/seed-337-existing-refined.png) | [Point comparison](../refinement/seed-337-comparison.png) |
| 482 | [Mesh review](proofs/seed-482-existing-refined.png) | [Point comparison](../refinement/seed-482-comparison.png) |
| 597 | [Mesh review](proofs/seed-597-existing-refined.png) | [Point comparison](../refinement/seed-597-comparison.png) |
| 718 | [Mesh review](proofs/seed-718-existing-refined.png) | [Point comparison](../refinement/seed-718-comparison.png) |
| 863 | [Mesh before](proofs/seed-863-before.png) · [Mesh after](proofs/seed-863-after.png) | [Point comparison](../fold-863/comparison.png) |

For 863 also see the [whole parent and extension normals and curvature atlas](proofs/seed-863-surface-atlas.png), [matched longitudinal profiles](proofs/seed-863-fold-profiles.png), and [full-resolution point views and isolation](../fold-863/README.md). [Full numerical report for all surfaces](proofs/mesh-report.json)

## Does the bend continue across 863?

Yes. The surface now curves through the middle and turns again at the free edge. It has two areas of concentrated curvature separated by a more gradual middle. The last quarter has a larger tight-crease area than the first. That is evidence that the change extends beyond the weld. The three longitudinal profiles still track broadly together through the middle, so the panel reads primarily as one returning surface with a pinched waist and curled lip. It has less varied twisting across its width than the intended structure.

| Extension region | Flat before → after | Broad bend before → after | Tight crease before → after | Adjacent-normal median before → after |
| --- | ---: | ---: | ---: | ---: |
| Root quarter | 3% → 3% | 56% → 64% | 41% → 33% | 6.1° → 5.9° |
| Second quarter | 18% → 9% | 70% → 73% | 12% → 19% | 3.5° → 5.2° |
| Third quarter | 46% → 14% | 54% → 85% | 0% → 0.4% | 2.2° → 3.5° |
| Free-edge quarter | 6% → 0% | 66% → 62% | 28% → 38% | 3.9° → 8.0° |

Percentages are based on surface area and rounded. The quarters follow the extension's material coordinates. The nine welded edges are excluded from within-surface normal statistics. Across the full extension the median/p90 adjacent normal change went from **3.5° / 16.2°** to **5.1° / 18.4°**. The unchanged parent measured **4.4° / 18.5°**. The whole-surface rate bins are below 0.8, 0.8–4.5, and at least 4.5 radians per model unit. They are diagnostic bands. The rate is an edge-length-weighted estimate based on angle and cross-edge centroid distance, so small or thin triangles can inflate extremes.

## Integrity and spatial relationship

The corrected 863 extension is still one connected component of 504 triangles, with nine shared edges and ten shared vertex objects. The audit found no extension self-crossings, intersections with other surfaces beyond the intended shared edge, duplicate faces, degenerate faces, winding errors, or inconsistent material orientation. It flagged two small adjoining free-edge faces along the same **103.9°** internal turn, compared with about **90.0°** at the strongest turn in the previous extension. This is a local sharpness candidate, distinct from the weld. The unchanged parent has nine self-crossing triangle pairs and seven isolated sharpness candidates in both versions.

| 863 view | Extension projection overlapping the parent, before → after | Which layer is nearer in the after overlap |
| --- | ---: | --- |
| Front | 1.6% → 2.2% | Extension |
| Side | 0.6% → 0.2% | Extension, with only four overlapping pixels at audit resolution |
| Three-quarter | 8.5% → 3.4% | Extension |
| Rear | 4.0% → 8.4% | Parent |

These are depth-tested projections of the two surfaces at 180 × 300, with unrelated patches excluded. The rear view supplies the strongest visual relationship in the corrected pair. The front and side are mainly a contour join, and the three-quarter view actually loses overlap. In the point rendering the shortened-looking, more rounded end is a modest improvement in the side and three-quarter silhouette. The darker attachment still reads weakly at full scale. At the rear the geometry overlaps more, but the sparse point picture gives little extra depth cue.

## Comparison group

| Seed | Parent and comparison surface | Adjacent normal change median / p90, parent then secondary | Within-patch crossing pairs, parent / secondary | Point-read observation |
| --- | --- | --- | ---: | --- |
| 216 | 1 / 5 | 7.0° / 40.7° · 9.5° / 60.0° | 271 / 109 | Strong central node and separated lobes. Finer returns read edge-on in several views. |
| 337 | 1 / 7 | 7.3° / 23.8° · 13.3° / 55.4° | 89 / 119 | Pronounced upper group. The lower body is faint and stays largely separate. |
| 482 | 1 / 6 | 5.9° / 26.0° · 10.8° / 61.1° | 161 / 72 | Larger upper sweep and lower concentration. A dark interval still divides them. |
| 597 | 1 / 3 | 6.5° / 29.2° · 7.6° / 47.8° | 178 / 166 | Strongest broad return and visible opening in the point views, despite underlying mesh crossings. |
| 718 | 1 / 4 | 8.8° / 31.6° · 8.8° / 32.4° | 27 / 8 | Lobes are separated by readable negative space. Their internal folds remain understated at full scale. |

The crossing counts are triangle pairs. A single crossing can span many triangles. Across the seven audited scenes there were no duplicate faces, winding mismatches, non-manifold edges, or UV orientation sign mismatches. Seed 482 has two numerically near-degenerate clipped triangles elsewhere in its scene, using an area cutoff of 1e-10. The JSON also records slender triangles, turns of 150° or more, and isolated sharpness candidates. These are screening flags, and consistent winding does not rule out geometric foldbacks or self-crossings.

The welded method has not been exercised on the five comparison seeds. Their existing folded geometry shows that plentiful crease curvature does not reliably create a readable spatial fold or a clean mesh. On 863 the current limitation is broad surfaces staying too separate in projection and curving in similar directions across their width. The next design question is whether one panel can turn back through the parent’s viewing envelope with enough clearance for distinct planes and openings. This audit leaves that question for review.

The audit scripts use the existing generator in a read-only path. From this folder, run `node generate.mjs` on macOS to rebuild the diagnostic sheets and measurements. The point comparison links refer to original PNGs.
