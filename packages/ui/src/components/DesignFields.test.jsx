import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { NumberField, TextField, SelectField, ToggleField, SliderField, Vec3Field } from "./DesignFields";

describe("DesignFields", () => {
  it("NumberField parses numbers, maps an empty input to null, and is named by its label", () => {
    const onChange = vi.fn();
    render(<NumberField label="Length" unit="m" value={12} onChange={onChange} />);
    const input = screen.getByRole("spinbutton", { name: /Length/ });
    expect(input).toHaveValue(12);
    expect(screen.getByText("m")).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "3.5" } });
    expect(onChange).toHaveBeenLastCalledWith(3.5);
    fireEvent.change(input, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("NumberField renders null as an empty input and forwards input props", () => {
    render(<NumberField label="Draft" value={null} onChange={() => {}} min={0} aria-label="draft input" />);
    const input = screen.getByLabelText("draft input");
    expect(input).toHaveValue(null);
    expect(input).toHaveAttribute("min", "0");
  });

  it("TextField reports the string", () => {
    const onChange = vi.fn();
    render(<TextField label="Name" value="Boat" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Shell" } });
    expect(onChange).toHaveBeenCalledWith("Shell");
  });

  it("SelectField accepts plain and {value,label} options", () => {
    const onChange = vi.fn();
    render(<SelectField label="Kind" value="b" options={["a", { value: "b", label: "Bee" }]} onChange={onChange} />);
    const select = screen.getByRole("combobox", { name: "Kind" });
    expect(select).toHaveValue("b");
    expect(screen.getByRole("option", { name: "Bee" })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "a" } });
    expect(onChange).toHaveBeenCalledWith("a");
  });

  it("ToggleField reports checked state", () => {
    const onChange = vi.fn();
    render(<ToggleField label="Finite span" value={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Finite span" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("SliderField shows a formatted readout and reports numbers", () => {
    const onChange = vi.fn();
    render(<SliderField label="Throttle" value={0.5} min={0} max={1} step={0.1} format={(v) => `${v * 100}%`} onChange={onChange} />);
    expect(screen.getByText("50%")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "0.8" } });
    expect(onChange).toHaveBeenCalledWith(0.8);
  });

  it("Vec3Field edits one component and keeps the others", () => {
    const onChange = vi.fn();
    render(<Vec3Field label="Root" unit="m" value={[1, 2, 3]} onChange={onChange} />);
    expect(screen.getByRole("group", { name: "Root (m)" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Root y"), { target: { value: "-4" } });
    expect(onChange).toHaveBeenCalledWith([1, -4, 3]);
  });

  it("Vec3Field defaults a missing vector to the origin", () => {
    const onChange = vi.fn();
    render(<Vec3Field label="Pivot" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Pivot z"), { target: { value: "2" } });
    expect(onChange).toHaveBeenCalledWith([0, 0, 2]);
  });
});
