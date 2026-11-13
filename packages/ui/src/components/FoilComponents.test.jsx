import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";

// WebGL is unavailable in jsdom: stand the r3f Canvas in with a div so the surrounding UI can be tested.
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }) => <div data-testid="canvas">{children}</div>,
}));
vi.mock("@react-three/drei", () => ({
  OrbitControls: () => null,
  Html: ({ children }) => <div>{children}</div>,
}));

import FoilCanvas from "./FoilCanvas";
import FoilViewer from "./FoilViewer";
import PolarSurface3D from "./PolarSurface3D";

const naca0012 = (n = 40) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = 1 - i / n;
    pts.push({ x, y: 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4) });
  }
  for (let i = 1; i <= n; i++) {
    const x = i / n;
    pts.push({ x, y: -0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4) });
  }
  return pts;
};

describe("FoilCanvas", () => {
  it("shows a placeholder with no geometry", () => {
    render(<FoilCanvas />);
    expect(screen.getByText("No geometry")).toBeInTheDocument();
  });

  it("draws a closed outline and a dashed reference, normalised into a centred viewBox", () => {
    const points = naca0012();
    const { container } = render(<FoilCanvas points={points} referencePoints={points} />);
    const paths = container.querySelectorAll("path");
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute("stroke-dasharray")).toBeTruthy();
    expect(paths[1].getAttribute("d").endsWith("Z")).toBe(true);
    // chord 1 is the larger dimension, so x spans [-0.5, 0.5] around the centre plus padding
    const [minX, , width] = container.querySelector("svg").getAttribute("viewBox").split(" ").map(Number);
    expect(minX).toBeCloseTo(-0.56, 6);
    expect(width).toBeCloseTo(1.12, 6);
  });
});

describe("FoilViewer", () => {
  it("renders the outline and lets the user toggle layers and zoom", () => {
    const { container } = render(<FoilViewer points={naca0012()} />);
    const pathCount = () => container.querySelectorAll("svg path").length;
    const withOutline = pathCount();
    expect(withOutline).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Outline/i }));
    expect(pathCount()).toBeLessThan(withOutline);
    const svg = container.querySelector("svg");
    const before = svg.getAttribute("viewBox");
    fireEvent.click(screen.getByTitle("Zoom in"));
    expect(svg.getAttribute("viewBox")).not.toBe(before);
  });
});

describe("PolarSurface3D", () => {
  const polar = (re, slope) => ({
    re,
    results: [-2, 0, 2, 4].map((alpha) => ({ alpha, cl: slope * alpha, cd: 0.01 + 0.001 * alpha * alpha })),
  });

  it("renders nothing without polar data", () => {
    const { container } = render(<PolarSurface3D series={[{ id: "a", resultsByRe: [] }]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens on demand and switches the plotted quantity", () => {
    render(<PolarSurface3D series={[{ id: "a", label: "Section A", color: "#60a5fa", resultsByRe: [polar(1e5, 0.1), polar(5e5, 0.11)] }]} />);
    expect(screen.queryByTestId("canvas")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show 3D" }));
    expect(screen.getByTestId("canvas")).toBeInTheDocument();
    expect(screen.getByText("Section A")).toBeInTheDocument();
    expect(screen.getByText(/Z = CL ·/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CL/CD" }));
    expect(screen.getByText(/Z = CL\/CD ·/)).toBeInTheDocument();
  });
});
