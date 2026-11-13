import React, { useState } from "react";
import { PolarDiagram } from "@alpha/ui";

// A synthetic boat: speed rises with wind, peaks on a reach and has no steady state too close to the wind.
const curve = (tws) =>
  [30, 40, 50, 60, 75, 90, 110, 135, 150, 165, 180].map((twa) => {
    const valid = twa >= 40;
    const speed = valid ? tws * 0.62 * Math.sin((Math.PI * Math.min(twa, 120)) / 240) ** 0.6 * (twa > 120 ? 1 - (twa - 120) / 300 : 1) : 0;
    return { angleDeg: twa, radius: speed, valid, title: valid ? undefined : `${tws} kn, ${twa}°: no steady state` };
  });

export default function PolarDiagramExample() {
  const [picked, setPicked] = useState(null);
  const series = [6, 10, 14].map((tws) => ({ id: String(tws), label: `${tws} kn wind`, points: curve(tws) }));
  return (
    <div>
      <PolarDiagram title="Speed polar" radialUnit="kn" series={series} onPick={(p, s) => setPicked(`${s.label} at ${p.angleDeg}°: ${p.radius.toFixed(2)} kn`)} size={320} />
      <div>{picked || "Pick a point"}</div>
    </div>
  );
}
