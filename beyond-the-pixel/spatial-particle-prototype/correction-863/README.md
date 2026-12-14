# Seed 863 · Stage 2 correction

- [Before and after comparison](comparison.png)
- [Parent, extension and rear surface isolations](isolation.png)
- [Updated six-seed contact sheet](contact-sheet.png)
- [Seam and repeatability measurements](metrics.json)

| View | Previous refinement | Corrected |
| --- | --- | --- |
| Front | [PNG](before/front.png) | [PNG](after/front.png) |
| Side | [PNG](before/side.png) | [PNG](after/side.png) |
| Three-quarter | [PNG](before/three-quarter.png) | [PNG](after/three-quarter.png) |
| Rear | [PNG](before/rear.png) | [PNG](after/rear.png) |
| Attachment close-up | [PNG](before/attachment.png) | [PNG](after/attachment.png) |
| Attachment close-up from the side | [PNG](before/attachment-side.png) | [PNG](after/attachment-side.png) |
| Parent and central opening isolated | [PNG](before/parent-only.png) | [PNG](after/parent-only.png) |
| Upper extension isolated | [PNG](before/extension-only.png) | [PNG](after/extension-only.png) |
| Rear primary isolated | [PNG](before/rear-only.png) | [PNG](after/rear-only.png) |

The old upper offshoot belonged to the main primary patch in the composition plan but was a separate mesh. The replacement shares nine edges of the retained parent's rim. Its first rows extend the parent surface's local tangent and curvature before widening and turning back. The new opening removes triangles from the front parent. Three panels change angle and depth around that opening while the other surfaces retain their original geometry. The centre is still luminous in some views, particularly from the side. The front, rear, and isolated panels show the extra separation most clearly.

Both versions use fixed point buffers across camera views, at 62,000 points each. They use the same renderer, palette, and brightness settings. The other five contact-sheet entries use their saved refined PNGs, including seed 597. All previous images remain in `proofs/` and `refinement/`.

In the preview, select seed **863** and **Refined · 863 corrected**, then choose **Generate seed**. With `--proofs`, **Export 863 correction** saves the focused comparison set.
