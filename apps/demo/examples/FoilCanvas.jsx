import React from "react";
import { FoilCanvas } from "@alpha/ui";

const naca = (t, n = 60) => {
  const half = (x) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4);
  const xs = Array.from({ length: n + 1 }, (_, i) => 0.5 * (1 - Math.cos((Math.PI * i) / n)));
  return [...xs.slice().reverse().map((x) => ({ x, y: half(x) })), ...xs.slice(1).map((x) => ({ x, y: -half(x) }))];
};

export default function FoilCanvasExample() {
  return <FoilCanvas points={naca(0.09)} referencePoints={naca(0.12)} height={140} showGrid />;
}
