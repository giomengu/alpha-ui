# PolarDiagram

Polar plot in plain SVG: angle clockwise from straight up, radius outward. Built for boat speed polars but
domain-free: the app supplies angles, radii, units and which points are marked or invalid.

```jsx
import { PolarDiagram } from "@alpha/ui";
<PolarDiagram title="Speed polar" radialUnit="kn" onPick={(point, series) => …}
  series={[{ id: "10", label: "10 kn wind", points: [{ angleDeg: 90, radius: 6.2, marked: true }] }]} />
```

| Prop | Default | |
| --- | --- | --- |
| `series` | `[]` | `[{ id, label, color, points: [{ angleDeg, radius, valid, marked, color, title }] }]` |
| `half` | `true` | `true`: 0–180° on the right half (one tack); `false`: full circle. |
| `radialUnit` | `""` | Ring labels. Rings use nice steps up to the largest valid radius (or `maxRadius`). |
| `angleTicks` | 30° spokes | Spoke angles. |
| `onPick` | | Called with `(point, series)` when a point is clicked. |
| `size`, `maxHeight` | `360`, `520` | SVG height in coordinates; scroll height when zoomed. |

Points with `valid: false` are drawn as open circles and excluded from the curve; `marked: true` adds a square
(e.g. best VMG); a point's `color` overrides its fill (e.g. the sail set sailed there). `title` overrides the hover tooltip. The exported `polarToXY(cx, cy, angleDeg, r)` is the
mapping used.

**Accessibility.** The SVG is `role="img"` named by `title`; each point has a `<title>` tooltip.
