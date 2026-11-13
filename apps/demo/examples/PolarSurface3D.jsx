import React from "react";
import { PolarSurface3D } from "@alpha/ui";

const slice = (re) => ({
  re,
  results: Array.from({ length: 17 }, (_, i) => {
    const alpha = -4 + i;
    const cl = 0.11 * alpha * (1 - Math.max(0, alpha - 9) * 0.12);
    return { alpha, cl, cd: 0.006 + 1e5 / re * 0.002 + 0.0009 * alpha * alpha };
  }),
});

export default function PolarSurface3DExample() {
  return <PolarSurface3D height={320} series={[{ id: "a", label: "Section A", color: "#60a5fa", resultsByRe: [2e5, 5e5, 1e6].map(slice) }]} />;
}
