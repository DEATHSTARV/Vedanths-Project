# Beyond the Pixel · Phase 5

Phase 5 grows material from shared inlets before the square population settles into it. The existing WebGL2 renderer, palette, and PNG export are reused. This version lives beside the [Phase 4 refinement](../pixel-prototype-phase-4/REFINEMENT.md).

## Review

[Reference beside seeds 216, 482, and 597](proofs/reference-comparison.png), in that order from left to right. [Phase 5 contact sheet](proofs/contact-sheet.png)

1. [Full compositions · Phase 4 and Phase 5](proofs/comparison-full.png)
2. [Matched medium zooms](proofs/comparison-medium.png)
3. [Matched close-ups](proofs/comparison-close.png)
4. [Density, shared velocity, square scale, and filament diagnostics](proofs/diagnostics.png)

| Seed | Full composition | Medium zoom | Close-up | Density and flow | Native-size Phase 4 / 5 |
| --- | --- | --- | --- | --- | --- |
| 216 | [PNG](proofs/seed-216.png) | [Medium](proofs/seed-216-medium.png) | [Close](proofs/seed-216-detail.png) | [Diagnostics](proofs/seed-216-diagnostics.png) | [Pair](proofs/seed-216-comparison.png) |
| 337 | [PNG](proofs/seed-337.png) | [Medium](proofs/seed-337-medium.png) | [Close](proofs/seed-337-detail.png) | [Diagnostics](proofs/seed-337-diagnostics.png) | [Pair](proofs/seed-337-comparison.png) |
| 482 | [PNG](proofs/seed-482.png) | [Medium](proofs/seed-482-medium.png) | [Close](proofs/seed-482-detail.png) | [Diagnostics](proofs/seed-482-diagnostics.png) | [Pair](proofs/seed-482-comparison.png) |
| 597 | [PNG](proofs/seed-597.png) | [Medium](proofs/seed-597-medium.png) | [Close](proofs/seed-597-detail.png) | [Diagnostics](proofs/seed-597-diagnostics.png) | [Pair](proofs/seed-597-comparison.png) |
| 718 | [PNG](proofs/seed-718.png) | [Medium](proofs/seed-718-medium.png) | [Close](proofs/seed-718-detail.png) | [Diagnostics](proofs/seed-718-diagnostics.png) | [Pair](proofs/seed-718-comparison.png) |
| 863 | [PNG](proofs/seed-863.png) | [Medium](proofs/seed-863-medium.png) | [Close](proofs/seed-863-detail.png) | [Diagnostics](proofs/seed-863-diagnostics.png) | [Pair](proofs/seed-863-comparison.png) |

The comparison uses matching crop coordinates within each seed. **216** splits around a dark pocket and comes back together in a substantial body. **482** fans into several streams toward one edge. **597** takes a broad cross-page turn, and **718** divides around a taller opening. Compared with the reference, the current forms have clearer continuity than Phase 4. They are still more orderly in the narrow sections. Several produce parallel lanes, with fewer richly layered secondary concentrations and satellite trails than the reference. The full images are the basis for that assessment.

## Technical findings

All six source trees were inspected at the revisions linked below. Phase 5 uses the listed ideas through original implementation, alongside the existing Beyond the Pixel renderer and seeded utilities.

| Source | Files and findings | Licence and decision |
| --- | --- | --- |
| **river-animation** | `sim-core.js` `_updateRiver` deposits wetness and erosion and scans neighbouring cells for attraction or source-aware repulsion. `updateRiverGrid` groups wet, populated cells and identifies opportunities for capillary outlets. `_updateCapillary` has its own deposits and inherits an outlet direction. | No project licence found in the inspected tree or package metadata. Independently implemented bounded material memory and shoulder release. [Source](https://github.com/amzoo/river-animation/blob/bb53997b176d2068766b8fca14e73b20af8b96d1/sim-core.js#L639) |
| **fluid-particles** | `modes/fluid.ts` runs curl, vorticity confinement, divergence, a Jacobi pressure solve, gradient subtraction and advection over framebuffer textures. `shaders/particles.ts` supplies scalar-potential curl and passive velocity tracers. `particles/system.ts` holds particle state in swapped float textures. `sim/grid.ts` buckets CPU boids for neighbouring-cell queries. | MIT. The separation of velocity, state, and rendering applies here. The pressure solver, GPU particle store and new neighbour index would add dependencies or replace working machinery, so no source was copied. [Solver](https://github.com/PSCactux/fluid-particles/blob/c1098b8102ea75318446bc4a2124927643524eb2/src/modes/fluid.ts#L269), [particle shaders](https://github.com/PSCactux/fluid-particles/blob/c1098b8102ea75318446bc4a2124927643524eb2/src/shaders/particles.ts), [particle state](https://github.com/PSCactux/fluid-particles/blob/c1098b8102ea75318446bc4a2124927643524eb2/src/particles/system.ts), [grid](https://github.com/PSCactux/fluid-particles/blob/c1098b8102ea75318446bc4a2124927643524eb2/src/sim/grid.ts), [licence](https://github.com/PSCactux/fluid-particles/blob/c1098b8102ea75318446bc4a2124927643524eb2/LICENSE) |
| **curious-contours** | In `main.js`, `Metaball.fieldValueAt` contributes a scalar, and `calculateFieldValue` sums nearby contributions before marching-squares contouring. | The README declares MIT and the inspected tree has no root licence file. Overlapping scalar contributions informed the invisible deposition field. The contour code is unused. [Field sum](https://github.com/collidingScopes/curious-contours/blob/8d513cfa30f538120c8ca72a8cd92b77b7640cfb/main.js#L238), [licence declaration](https://github.com/collidingScopes/curious-contours/blob/8d513cfa30f538120c8ca72a8cd92b77b7640cfb/README.md#L53) |
| **dli/flow** | `flow.js` adds a steady transport direction to the curl of a 3D vector potential and advances positions in swapped state textures. | MIT. Informed the separation of sustained drift and smaller irregular motion. The 3D simulation and renderer are unused. [Velocity shader](https://github.com/dli/flow/blob/02884f0231fd2d9b2218be963788e3bd67e500c8/flow.js#L138), [licence](https://github.com/dli/flow/blob/02884f0231fd2d9b2218be963788e3bd67e500c8/LICENSE) |
| **reaction_diffusion** | `shaders/gray-scott-sim.frag` combines the weighted neighbourhood Laplacian with a two-species reaction. The WebGPU pipeline runs grid iterations as compute passes. | MIT. Useful for later local texture studies. A reaction-diffusion field would add a second formation mechanism, so it is outside this experiment. [Shader](https://github.com/merrypranxter/reaction_diffusion/blob/16eadc1c8bc484a621d9a0d2a3a78ffcd37b2d33/shaders/gray-scott-sim.frag), [licence](https://github.com/merrypranxter/reaction_diffusion/blob/16eadc1c8bc484a621d9a0d2a3a78ffcd37b2d33/LICENSE) |
| **curl-noise-fluid** | `src/shaders/update_vs.glsl` modifies a vector potential near a sphere before taking its curl. `src/index.ts` advances tracers through transform feedback. | Package metadata declares ISC and there is no root licence file. Its obstacle-aware steering was a reference. Phase 5 uses its own 2D repulsion and masks, with no copied shader. [Update shader](https://github.com/ukabuer/curl-noise-fluid/blob/3c45e97945ebb043c423e98ec8b2815f2c36de39/src/shaders/update_vs.glsl), [package licence declaration](https://github.com/ukabuer/curl-noise-fluid/blob/3c45e97945ebb043c423e98ec8b2815f2c36de39/package.json) |

## Implementation and reproduction

- **Transport.** `current.js` advances material downstream with a forward weighted split and a bounded density memory. Seeded inlets, changes of width, local release, and protected pockets shape that transport. Its grid is a simulation field. Every visible mark is still a square instance.
- **Particle feedback.** Structural and connective deposits leave a slower-decaying local signal. Medium squares stay longer near a supported body. The local gradient nudges nearby particles toward accumulated material, with a bound to avoid pulling the whole body into a line.
- **Taper.** Fine particles launch from shoulders and inherit the local flow direction. A small curl term and individual travel variation provide dispersal. Phase 5 removes the independently orbiting centres from Phase 4's filament steering.

Run `node beyond-the-pixel/pixel-prototype-phase-5/serve.mjs` and open the [local preview](http://127.0.0.1:8017/beyond-the-pixel/pixel-prototype-phase-5/). Start with `--proofs` to enable **Generate review set** and **Verify PNG repeats**. Each proof uses 24,000 agents, 126 ticks and the existing 1440 × 2400 export. PNG repeatability is verified on the recorded browser and GPU. [Measurements and hashes](proofs/metrics.json)
