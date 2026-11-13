import React from "react";
import styled from "styled-components";

// Labelled form fields for engineering design editors (boat, foil, mesh parameters).
//
// Every field renders its control inside a <label>, so the caption (and unit) is the control's
// accessible name: getByLabelText("Length") and screen readers both find it without ids.
// Values are controlled; onChange receives the parsed value, never the DOM event.

const FieldLabel = styled.label`
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: 12px;
  color: var(--color-text-muted);
`;

const Caption = styled.span`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
`;

const Unit = styled.span`
  font-family: var(--font-mono, monospace);
  font-size: 11px;
  opacity: 0.8;
`;

const controlStyles = `
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 6px 8px;
  border-radius: var(--radius-sm-scaled, 6px);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 13px;
  outline: none;

  &:focus-visible {
    border-color: var(--color-accent);
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const Input = styled.input`
  ${controlStyles}
`;

const Select = styled.select`
  ${controlStyles}
  cursor: pointer;

  option {
    background: var(--color-surface);
    color: var(--color-text);
  }
`;

const CheckLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--color-text);
  cursor: pointer;

  input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--color-accent);
  }
`;

const Range = styled.input`
  width: 100%;
  accent-color: var(--color-accent);
`;

const VectorSet = styled.fieldset`
  margin: 0;
  padding: 6px 8px 8px;
  min-width: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm-scaled, 6px);

  legend {
    padding: 0 4px;
    font-size: 12px;
    color: var(--color-text-muted);
  }
`;

const VectorRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
`;

const AXES = ["x", "y", "z"];

// Empty input means "no value" (null) rather than 0, so an optional numeric field can be cleared.
export function NumberField({ label, value, onChange, unit, ...inputProps }) {
  return (
    <FieldLabel>
      <Caption>
        <span>{label}</span>
        {unit && <Unit>{unit}</Unit>}
      </Caption>
      <Input
        type="number"
        step="any"
        value={value ?? ""}
        {...inputProps}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      />
    </FieldLabel>
  );
}

export function TextField({ label, value, onChange, ...inputProps }) {
  return (
    <FieldLabel>
      <Caption>
        <span>{label}</span>
      </Caption>
      <Input value={value ?? ""} {...inputProps} onChange={(e) => onChange(e.target.value)} />
    </FieldLabel>
  );
}

// options: plain values, or { value, label } objects.
export function SelectField({ label, value, options = [], onChange, ...selectProps }) {
  return (
    <FieldLabel>
      <Caption>
        <span>{label}</span>
      </Caption>
      <Select value={value ?? ""} {...selectProps} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => {
          const entry = typeof option === "object" && option !== null ? option : { value: option, label: option };
          return (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          );
        })}
      </Select>
    </FieldLabel>
  );
}

export function ToggleField({ label, value, onChange, ...inputProps }) {
  return (
    <CheckLabel>
      <input type="checkbox" checked={!!value} {...inputProps} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </CheckLabel>
  );
}

// format(value) replaces the default "value unit" readout.
export function SliderField({ label, value, onChange, unit, format, ...inputProps }) {
  const readout = format ? format(value) : `${value ?? 0} ${unit ?? ""}`.trim();
  return (
    <FieldLabel>
      <Caption>
        <span>{label}</span>
        <Unit>{readout}</Unit>
      </Caption>
      <Range type="range" value={value ?? 0} {...inputProps} onChange={(e) => onChange(Number(e.target.value))} />
    </FieldLabel>
  );
}

// A 3-vector [x, y, z]; each component is its own spinbutton named "<label> x|y|z".
export function Vec3Field({ label, value, onChange, unit }) {
  const vector = value || [0, 0, 0];
  const setComponent = (index, component) => {
    const next = [...vector];
    next[index] = component;
    onChange(next);
  };
  return (
    <VectorSet>
      <legend>
        {label}
        {unit ? ` (${unit})` : ""}
      </legend>
      <VectorRow>
        {AXES.map((axis, index) => (
          <Input
            key={axis}
            aria-label={`${label} ${axis}`}
            type="number"
            step="any"
            value={vector[index] ?? 0}
            onChange={(e) => setComponent(index, Number(e.target.value))}
          />
        ))}
      </VectorRow>
    </VectorSet>
  );
}
