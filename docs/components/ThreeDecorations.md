# ThreeDecorations

Annotated helpers for react-three-fiber scenes: `LabeledBox`, `LabeledCylinder`, `LabeledPoint`, `FaceLabel`,
`AxisTriad`. Use inside `ThreeViewport`/`ThreeViewer`.

| Component | Props |
| --- | --- |
| `LabeledBox` | `center`, `size` [x,y,z], `color`, `opacity`, `edgeColor`, `edgeWidth`, `label` |
| `LabeledCylinder` | `center`, `quaternion`, `radius`, `length` (along local y), colour props, `label` |
| `LabeledPoint` | `position`, `sceneScale` (sizes the marker), `color`, `label` |
| `FaceLabel` | `position`, `text`, `color`, `fontSize`, `background` (billboarded) |
| `AxisTriad` | `size`, `coordinateSystem` (`"yUp"` or `"zUp"`) |

Volumes are drawn as a translucent body plus crisp edge lines (12 box edges; cylinder rims and seams), so
they read clearly over meshes. Typical uses: refinement regions, rotating zones, probes and patch names.
