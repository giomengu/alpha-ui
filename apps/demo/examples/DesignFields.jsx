import React, { useState } from "react";
import { NumberField, TextField, SelectField, ToggleField, SliderField, Vec3Field } from "@alpha/ui";

export default function DesignFieldsExample() {
  const [foil, setFoil] = useState({ name: "Daggerboard", span: 0.6, control: "none", finiteSpan: true, flap: 0, root: [1.2, 0, -0.1] });
  const set = (key) => (value) => setFoil((f) => ({ ...f, [key]: value }));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
      <TextField label="Name" value={foil.name} onChange={set("name")} />
      <NumberField label="Span" unit="m" min={0} step={0.01} value={foil.span} onChange={set("span")} />
      <SelectField label="Control" value={foil.control} options={["none", "helm", { value: "flap", label: "Trailing-edge flap" }]} onChange={set("control")} />
      <SliderField label="Flap" min={-10} max={10} step={0.5} unit="°" value={foil.flap} onChange={set("flap")} />
      <Vec3Field label="Root" unit="m" value={foil.root} onChange={set("root")} />
      <ToggleField label="Finite-span correction" value={foil.finiteSpan} onChange={set("finiteSpan")} />
    </div>
  );
}
