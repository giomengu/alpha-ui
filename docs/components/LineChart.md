# LineChart

Interactive XY line chart drawn in plain SVG (no chart library), themed with the Alpha UI CSS variables.

```jsx
import { LineChart } from "@alpha/ui";
<LineChart title="Speed" xLabel="time" xUnit="s" yUnit="m/s"
  series={[{ id: "u", label: "Speed", data: [[0, 0], [1, 1.2]] }]} />
```

| Prop | Default | |
| --- | --- | --- |
| `series` | `[]` | `[{ id, label, color, dashed, data }]`; `data` is `[[x, y]]` or `[{ x, y }]`. Non-finite samples are dropped. |
| `title`, `xLabel`, `xUnit`, `yLabel`, `yUnit` | | Axis captions. |
| `height`, `chartWidth` | `160`, `400` | SVG coordinate size; the chart stretches to its container's width. |
| `yDomain` | auto | `[min, max]` to fix the y-range (either end may be `undefined`). |
| `cursor` / `onCursorChange` | | Controlled marker position, and the x-value the user clicked. |
| `showLegend` | `true` | |

**Interaction.** Drag horizontally to zoom into an interval ("Reset zoom" returns); click to read the nearest
sample of every series. Ticks use 1/2/2.5/5 × 10ᵏ steps.

**Accessibility.** The SVG is `role="img"` named by `title`; the sample readout below it is plain text.

**When to use.** Time histories and parameter sweeps inside panels. With no finite data it renders
`"<title>: No data"`.
