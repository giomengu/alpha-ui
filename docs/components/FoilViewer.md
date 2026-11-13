# FoilViewer

Interactive aerofoil viewer/editor in SVG: outline, DAT points, spline control points and bounds, reference and
candidate overlays, pressure (Cp) and boundary-layer (δ*, θ) plots, curvature combs and a heatmap grid, at an
angle of attack. A toolbar toggles each layer (disabled when it has no data) and zooms.

Key props: `points`, `datPoints`, `datSeries`, `upper`/`lower` (control points with bounds), `references`,
`candidates`, `cpData`, `blData`, `heatmapGrid`, `aoa`, `height` (260), `showToolbar`, layer state
(`layerState` + `onLayerChange` controlled, or `initialLayerState`), `svgChildren` for app overlays.

**When to use.** Section design, comparison and analysis panels. Domain computations (Cp, BL, curvature
targets) belong to the app; this component only draws what it is given.
