# FoilCanvas

Compact, non-interactive SVG thumbnail of an aerofoil outline, optionally over a dashed reference outline.
Geometry is centred and scaled by its larger dimension so any chord length fits.

```jsx
<FoilCanvas points={[{ x, y }, …]} referencePoints={baseline} height={140} showGrid />
```

Props: `points`, `referencePoints` (`[{ x, y }]`, closed automatically), `color`, `referenceColor`, `height`
(default 160), `showGrid`, `style`. Without points it shows "No geometry".

**When to use.** Lists and cards (section pickers, optimiser candidates). Use `FoilViewer` when the user needs
to inspect or edit the shape.
