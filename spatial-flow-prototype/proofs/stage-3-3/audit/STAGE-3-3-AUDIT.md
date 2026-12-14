# Stage 3.3 audit and proposed first experiment

## Seed 863

The folded mass remains the main subject. The front and three-quarter show the direction of approach. The rear makes disappearance and return easier to locate. The side compresses the approach and hides the aperture. Through the orbit the shoulder alternates between a clear sweep and a compact cap, and its connection to the underlying shoulder is often difficult to place.

[Full views](863-full-views.png) · [Six paired close-ups](863-close-ups.png) · [Aperture map](863-aperture.png) · [Orbit contact sheet](863-orbit.png) · [Orbit video](../../stage-3-2/orbit.mp4) · [Ordinary versus mesh-depth pixel difference](863-depth-difference.png)

### Opening

The 13 crossings span 0.347 world units at their widest, compared with 0.465 at 0.55 units before the opening and 0.233 at 0.75 after it. The median nearest-neighbour distances show where the majority of strands bunch in projection. Values below are in pixels at the original 900 × 1500 resolution. Visibility measures a triangle ray to the actual crossing position.

| View | 0.55 before | At crossing | 0.42 after | Visible crossings out of 13 |
| --- | ---: | ---: | ---: | ---: |
| Front | 2.6 | 5.8 | 2.8 | 0 |
| Side | 1.0 | 10.7 | 4.0 | 0 |
| Three-quarter | 1.8 | 6.2 | 1.7 | 12 |
| Rear | 2.2 | 4.8 | 1.5 | 1 |

Side has the largest median gap at the throat, but no direct sightline to the crossing stations. In three-quarter, most crossings are visible and spacing contracts quickly downstream. In rear, nine of 13 stations are visible a short distance after the crossing, making emergence a stronger clue than the crossing itself. The four downstream branches have 41 dots between them and read mainly as faint fragments.

### Shoulder

All 41 secondary shoulder paths leave the same Upper release guide. Their origins span roughly 5–59% of its arc length, with overlapping launch windows across behaviours. Median starting distance from the nearest mesh is 0.176 world units for near returns and 0.351 for deeper sweeps. Both the fan and fragment medians reach the clearance query cap of 0.4. That separation is visible when the wake appears to hover over the shoulder.

Median route lengths for deeper sweeps, near returns and fragments are 2.69, 1.54 and 0.89 world units respectively. Their midpoint world-Z ranges overlap. The roles have different lengths, but they tend to pass through the same visible part of the fan. Three-quarter and the upper orbit angles show this as a stack of similar arcs.

### Combined composition

In the three-quarter 20-pixel occupancy grid, the folded mass occupies 702 tiles, the visible shoulder 156 and the visible opening 65. The opening shares 42 of its 65 tiles with the fold. The shoulder shares only 16 of 156, and the two families share just two tiles with each other. Side and rear share one and two tiles respectively. The counts measure projected point centres as an occupancy proxy. Across the four views, 73–79% of tiles contain no recorded point centre. A shared focal region can use a small portion of this space while retaining broad dark gaps.

[Underlying measurements](baseline-measurements.json)

## Two additional seeds

[Stage 2 comparison of 597 and 337](597-337-stage-2-views.png) shows Seed 597 on top and Seed 337 below. Columns are front, side and three-quarter.

- **597** has a long returning fold, with an opening apparent in front and three-quarter. From the side the near and far sheets overlap into a dense face. Its likely approach and exit axes differ substantially from 863's. The refined mesh has 12 patches and 7,620 triangles.
- **337** has a wider, fragmented arrangement with several apparent gaps between surfaces. A gap seen from one camera still needs to be verified as a traversable aperture. The refined mesh has 23 patches and 21,132 triangles. Its strongest shoulder candidate may be across the form from its dominant opening.

These are Stage 2 inspections. Stage 3.2 only builds Seed 863 and depends on its specific weld metadata, aperture UV window and original guide paths. Neither 597 nor 337 has that weld metadata. The six-seed phase needs seed-local aperture and shoulder selection over the existing meshes. Candidate passages must pass the actual triangle tests before counting as crossings.

## Proposed Phase 2 checkpoint

Use Seed 863 and the same 6,000 flow dots, keeping 2,655 opening and 3,345 shoulder dots. Retain the current mesh and paths for the first experiment. Place a shared focal region where the folded shoulder meets the aperture. Redistribute dots along existing routes to make the gathering and emergence frame this region. Give selected shoulder launches and near-fold returns enough presence to lead the eye toward it. Thin the common entry line and outer arcs where they compete with the folded mass. Export matched front, side and three-quarter stills against Stage 3.2, then stop for review.

If the passage still collapses after redistribution, Phase 3 should reroute selected approaches and exits around the same verified crossing sites. Phase 4 should move selected shoulder roots from the release guide to safe trajectories derived from distinct points and tangents on the actual shoulder. For front, side and rear, judge the readable sequence through approach, concealment and emergence. Direct visibility of every throat station is subject to the unchanged mesh.

Add an independent Stage 3.3 page, composition and sampling module, and export entry point. Reuse the approved scene generator, baseline flow, Stage 3.2 integration and mesh-depth renderer, arc-length lookup, point packing, cameras and PNG helpers as read-only dependencies. Run the proposed opening, shoulder, combined integration, six-seed validation and final proof phases as separate checkpoints. A mesh without a verified passage stays outside the accepted six until the passage can be validated.

## Protection and pipeline

The Stage 3.2 preview builds the 863 interwoven scene and original Stage 3 guides plus a triangle index. The aperture and corridor code selects and tests routes. The arc-length sampler prepares the 6,000 dots, which are isolated by family or appended to the Stage 2 buffer. The mesh-depth mode rasterizes the approved faces into a separate texture and tests trajectory centres in the point pass. The existing camera helpers set the matched still and orbit views and the exporter compares depth classification with CPU rays.

[SHA-256 manifest](protected.sha256) covers 1,469 pre-existing files across Beyond the Pixel, the press, source and configuration, Gesture Lab and earlier prototypes. All 1,469 matched after the audit. The only project additions are this report, measurements and evidence in the audit directory. Source implementation awaits approval.
