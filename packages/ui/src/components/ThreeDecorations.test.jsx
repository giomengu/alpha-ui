import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";

// The decorations are react-three-fiber scene children. Without WebGL, render them into the DOM with drei's
// Line/Text/Billboard replaced by stand-ins that expose what they were given; three's intrinsic elements
// (<mesh>, <boxGeometry> ...) become unknown DOM tags, which is fine for asserting structure.
vi.mock("@react-three/drei", () => ({
  Line: ({ points }) => <div data-testid="line" data-count={points.length} data-points={JSON.stringify(points)} />,
  Text: ({ children }) => <span data-testid="text">{children}</span>,
  Billboard: ({ children }) => <div>{children}</div>,
}));

import { LabeledBox, LabeledCylinder, LabeledPoint, FaceLabel, AxisTriad } from "./ThreeDecorations";

let errorSpy;
beforeAll(() => {
  // React warns about the unknown three.js tags; that noise is expected here.
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterAll(() => errorSpy.mockRestore());

const linePoints = () => screen.getAllByTestId("line").map((el) => JSON.parse(el.dataset.points));

describe("ThreeDecorations", () => {
  it("LabeledBox outlines all 12 edges of the box at its half-size and shows the label", () => {
    render(<LabeledBox size={[2, 4, 6]} label="refinement box" />);
    const [edges] = linePoints();
    // segments: 12 edges, 2 endpoints each
    expect(edges).toHaveLength(24);
    const flat = edges.map((p) => (Array.isArray(p) ? p : [p.x, p.y, p.z]));
    const maxAbs = [0, 1, 2].map((i) => Math.max(...flat.map((p) => Math.abs(p[i]))));
    expect(maxAbs).toEqual([1, 2, 3]);
    expect(screen.getByText("refinement box")).toBeInTheDocument();
  });

  it("LabeledCylinder draws both rims at its radius and half-length", () => {
    render(<LabeledCylinder radius={0.5} length={2} label="rotor" />);
    const all = linePoints().flat().map((p) => (Array.isArray(p) ? p : [p.x, p.y, p.z]));
    expect(all.length).toBeGreaterThan(0);
    for (const [x, y, z] of all) {
      // every edge point sits on the cylinder surface (radius 0.5 about the y axis) or on a rim
      expect(Math.hypot(x, z)).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(y)).toBeLessThanOrEqual(1 + 1e-9);
    }
    expect(screen.getByText("rotor")).toBeInTheDocument();
  });

  it("LabeledPoint and FaceLabel render their text", () => {
    render(
      <>
        <LabeledPoint position={[1, 2, 3]} label="probe" />
        <FaceLabel position={[0, 0, 0]} text="inlet" />
      </>
    );
    expect(screen.getByText("probe")).toBeInTheDocument();
    expect(screen.getByText("inlet")).toBeInTheDocument();
  });

  it("AxisTriad labels three axes for both coordinate conventions", () => {
    const { unmount } = render(<AxisTriad coordinateSystem="yUp" />);
    expect(screen.getAllByTestId("text").map((t) => t.textContent).sort()).toEqual(["X", "Y", "Z"]);
    unmount();
    render(<AxisTriad coordinateSystem="zUp" />);
    expect(screen.getAllByTestId("text")).toHaveLength(3);
  });
});
