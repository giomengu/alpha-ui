import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import PolarDiagram, { polarToXY } from "./PolarDiagram";

describe("polarToXY", () => {
  it("measures angles clockwise from straight up", () => {
    const [x0, y0] = polarToXY(0, 0, 0, 10);
    expect(x0).toBeCloseTo(0, 9);
    expect(y0).toBeCloseTo(-10, 9);
    const [x90, y90] = polarToXY(0, 0, 90, 10);
    expect(x90).toBeCloseTo(10, 9);
    expect(y90).toBeCloseTo(0, 9);
    const [x180, y180] = polarToXY(5, 5, 180, 2);
    expect(x180).toBeCloseTo(5, 9);
    expect(y180).toBeCloseTo(7, 9);
  });
});

describe("PolarDiagram", () => {
  const series = [
    {
      id: "8",
      label: "8 kn wind",
      points: [
        { angleDeg: 40, radius: 4 },
        { angleDeg: 90, radius: 6, marked: true },
        { angleDeg: 150, radius: 5 },
        { angleDeg: 20, radius: 0, valid: false, title: "no steady state" },
      ],
    },
  ];

  it("draws valid points on the curve and invalid ones as open circles", () => {
    const { container } = render(<PolarDiagram title="Speed polar" series={series} radialUnit="kn" />);
    const curve = container.querySelector('[data-series="8"] polyline');
    expect(curve.getAttribute("points").split(" ")).toHaveLength(3);
    const circles = container.querySelectorAll('[data-series="8"] circle');
    expect(circles).toHaveLength(4);
    expect([...circles].filter((c) => c.getAttribute("fill") === "none")).toHaveLength(1);
    expect(container.querySelectorAll('[data-series="8"] rect')).toHaveLength(1);
    expect(screen.getByText("no steady state")).toBeInTheDocument();
  });

  it("labels rings in the radial unit and sizes them to the data", () => {
    render(<PolarDiagram title="Speed polar" series={series} radialUnit="kn" />);
    // radii up to 6 -> nice rings 2, 4, 6
    expect(screen.getByText("6 kn")).toBeInTheDocument();
    expect(screen.queryByText("8 kn")).toBeNull();
  });

  it("reports the picked point and its series", () => {
    const onPick = vi.fn();
    const { container } = render(<PolarDiagram series={series} onPick={onPick} />);
    fireEvent.click(container.querySelectorAll('[data-series="8"] circle')[1]);
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ angleDeg: 90, radius: 6 }), expect.objectContaining({ id: "8" }));
  });

  it("lets a point override its fill colour", () => {
    const { container } = render(<PolarDiagram series={[{ id: "s", color: "#111111", points: [{ angleDeg: 60, radius: 2, color: "#ff0000" }, { angleDeg: 90, radius: 3 }] }]} />);
    const fills = [...container.querySelectorAll("circle")].map((c) => c.getAttribute("fill"));
    expect(fills).toEqual(["#ff0000", "#111111"]);
  });

  it("zooms in and resets", () => {
    const { container } = render(<PolarDiagram series={series} />);
    const svg = container.querySelector("svg");
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(svg.style.width).toBe("150%");
    fireEvent.click(screen.getByRole("button", { name: "Reset zoom" }));
    expect(svg.style.width).toBe("100%");
  });
});
