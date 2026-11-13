# PolarSurface3D

3D surface of a section polar over Reynolds number and angle of attack (react-three-fiber), for one or more
series. Quantities: CL, CD, CL/CD and −CD. Opens on demand ("Show 3D") so the WebGL context is only created
when wanted.

```jsx
<PolarSurface3D series={[{ id, label, color, resultsByRe: [{ re, results: [{ alpha, cl, cd }] }] }]} height={400} />
```

Cells are only triangulated where all four corners have data at the same α (matched within 0.6°), so gaps in a
polar show as holes, not invented surface. Renders nothing when no series has data.
