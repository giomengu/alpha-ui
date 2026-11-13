import React from "react";
import { LineChart } from "@alpha/ui";

const times = Array.from({ length: 121 }, (_, i) => i * 0.25);

export default function LineChartExample() {
  return (
    <LineChart
      title="Heave and pitch response"
      xLabel="time"
      xUnit="s"
      yUnit="°"
      height={200}
      series={[
        { id: "pitch", label: "Pitch", data: times.map((t) => [t, 2 * Math.exp(-0.08 * t) * Math.sin(1.4 * t)]) },
        { id: "heel", label: "Heel", dashed: true, data: times.map((t) => [t, 1.2 * Math.exp(-0.05 * t) * Math.cos(0.9 * t)]) },
      ]}
    />
  );
}
