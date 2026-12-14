# Seed 863 · Folded continuation

- [Point-only before and after](comparison.png)
- [Parent and extension meshes with seam close-up and all nine edge angles](mesh-comparison.png)
- [Individual surface isolations](isolation.png)
- [Validation and measurements](metrics.json)

| Point-only view | Previous welded surface | Folded continuation |
| --- | --- | --- |
| Front | [PNG](before/front.png) | [PNG](after/front.png) |
| Side | [PNG](before/side.png) | [PNG](after/side.png) |
| Three-quarter | [PNG](before/three-quarter.png) | [PNG](after/three-quarter.png) |
| Rear | [PNG](before/rear.png) | [PNG](after/rear.png) |
| Attachment close-up | [PNG](before/attachment.png) | [PNG](after/attachment.png) |
| Attachment from the side | [PNG](before/attachment-side.png) | [PNG](after/attachment-side.png) |
| Upper extension alone | [PNG](before/extension-only.png) | [PNG](after/extension-only.png) |

The seam keeps its original nine welded edges. Near the root, an uneven shoulder rises through a short rounded transition. The panel narrows beyond that shoulder, then widens and curls back toward the root on one side. The parent geometry and its openings are identical to the previous correction. The point sampler, 62,000-point budget, renderer, and palette are the original ones, with no extra seam points or light.

The fold changes the upper silhouette in the side and three-quarter point views. The pinch and broad return are easier to pick out in the isolated point render. The seam itself remains subtle in the full frame. The mesh comparison makes the cause of those changes visible.

The topology audit follows shared vertex objects, checks opposing edge winding and connected faces, and tests the extension against itself and all other scene surfaces for unintended triangle intersections. All 504 extension triangles remain connected. The repeated three-quarter PNGs and regenerated geometry and point buffers matched within the review environment.

In the preview, enter seed **863**, choose **Refined · 863 folded seam**, and generate. The server's `--proofs` mode enables **Export 863 folded seam**. Earlier versions and proofs remain available.
