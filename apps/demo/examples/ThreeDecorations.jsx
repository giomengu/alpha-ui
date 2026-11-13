import React from "react";
import { ThreeViewport, LabeledBox, LabeledCylinder, LabeledPoint, FaceLabel, AxisTriad } from "@alpha/ui";

export default function ThreeDecorationsExample() {
  return (
    <div style={{ height: 300 }}>
      <ThreeViewport>
        <AxisTriad size={1} />
        <LabeledBox center={[0, 0.5, 0]} size={[2, 1, 1]} label="refinement box" />
        <LabeledCylinder center={[2, 0.5, 0]} radius={0.4} length={1.2} label="rotor zone" color="#f59e0b" />
        <LabeledPoint position={[-1.5, 0.2, 0.5]} label="probe" />
        <FaceLabel position={[0, 1.4, 0]} text="outlet" />
      </ThreeViewport>
    </div>
  );
}
