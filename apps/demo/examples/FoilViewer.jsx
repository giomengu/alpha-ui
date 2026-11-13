import React from "react";
import { FoilViewer } from "@alpha/ui";

const naca0012 = (n = 80) => {
  const half = (x) => 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4);
  const xs = Array.from({ length: n + 1 }, (_, i) => 0.5 * (1 - Math.cos((Math.PI * i) / n)));
  return [...xs.slice().reverse().map((x) => ({ x, y: half(x) })), ...xs.slice(1).map((x) => ({ x, y: -half(x) }))];
};

export default function FoilViewerExample() {
  return <FoilViewer points={naca0012()} aoa={4} height={240} />;
}
