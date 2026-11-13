import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import LineChart from "./LineChart";
import { niceTicks, linearScale, formatNumber } from "./chartScale";

// jsdom has no layout: give the svg a known box so pointer positions map to chart coordinates 1:1.
const box = (svg, width = 400, height = 160) => {
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, width, height, right: width, bottom: height });
};

describe("chartScale", () => {
  it("niceTicks picks 1/2/2.5/5 x 10^k steps covering the range", () => {
    expect(niceTicks(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(niceTicks(0, 1, 4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(niceTicks(-3, 7, 5)).toEqual([-2, 0, 2, 4, 6]);
    expect(niceTicks(0.1, 0.3, 2)).toEqual([0.1, 0.2, 0.3]);
  });

  it("niceTicks handles degenerate input", () => {
    expect(niceTicks(4, 4)).toEqual([4]);
    expect(niceTicks(NaN, 1)).toEqual([]);
    expect(niceTicks(10, 0, 5)).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it("every tick lies inside the range and steps are uniform", () => {
    for (const [lo, hi] of [[1e5, 2.4e6], [-0.013, 0.071], [3, 1007]]) {
      const ticks = niceTicks(lo, hi, 5);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      ticks.forEach((t) => expect(t >= lo - 1e-12 && t <= hi + 1e-12).toBe(true));
      const step = ticks[1] - ticks[0];
      ticks.slice(1).forEach((t, i) => expect(t - ticks[i]).toBeCloseTo(step, 9));
    }
  });

  it("linearScale maps endpoints and collapses a zero domain to the midpoint", () => {
    const s = linearScale([0, 10], [100, 200]);
    expect(s(0)).toBe(100);
    expect(s(10)).toBe(200);
    expect(s(2.5)).toBe(125);
    expect(linearScale([3, 3], [0, 10])(3)).toBe(5);
  });

  it("formatNumber uses exponents only for very large or small magnitudes", () => {
    expect(formatNumber(1.5e6)).toBe("1.50e+6");
    expect(formatNumber(0.0001)).toBe("1.00e-4");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(NaN)).toBe("–");
  });
});

describe("LineChart", () => {
  const series = [
    { id: "a", label: "Speed", data: [[0, 1], [5, 2], [10, 3]] },
    { id: "b", label: "Heel", data: [{ x: 0, y: 10 }, { x: 10, y: 20 }, { x: 5, y: NaN }] },
  ];

  it("shows a no-data message when every series is empty or non-finite", () => {
    render(<LineChart title="Force by component" series={[{ id: "x", data: [[NaN, 1]] }]} />);
    expect(screen.getByText("Force by component: No data")).toBeInTheDocument();
  });

  it("draws one polyline per series, dropping non-finite samples, with a legend", () => {
    const { container } = render(<LineChart title="Run" series={series} />);
    const lines = container.querySelectorAll("polyline");
    expect(lines).toHaveLength(2);
    expect(lines[1].getAttribute("points").split(" ")).toHaveLength(2);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Run" })).toBeInTheDocument();
  });

  it("click inspects the nearest sample of each series and reports the cursor", () => {
    const onCursorChange = vi.fn();
    render(<LineChart title="Run" series={series} yUnit="m/s" onCursorChange={onCursorChange} />);
    const svg = screen.getByRole("img", { name: "Run" });
    box(svg);
    // plot spans x = 48..388 for 0..10: x = 218 is the value 5
    fireEvent.pointerDown(svg, { clientX: 218, pointerId: 1 });
    fireEvent.pointerUp(svg, { clientX: 218, pointerId: 1 });
    expect(onCursorChange.mock.calls[0][0]).toBeCloseTo(5, 6);
    expect(screen.getByText(/Speed: 2 m\/s at 5/)).toBeInTheDocument();
  });

  it("drag zooms into the x-interval and Reset zoom restores it", () => {
    const { container } = render(<LineChart title="Run" series={series} />);
    const svg = screen.getByRole("img", { name: "Run" });
    box(svg);
    const reset = screen.getByRole("button", { name: "Reset zoom" });
    expect(reset).toBeDisabled();
    fireEvent.pointerDown(svg, { clientX: 48, pointerId: 1 });
    fireEvent.pointerMove(svg, { clientX: 218, pointerId: 1 });
    fireEvent.pointerUp(svg, { clientX: 218, pointerId: 1 });
    expect(reset).not.toBeDisabled();
    // zoomed to x in [0, 5]: the Speed line keeps only samples 0 and 5
    expect(container.querySelectorAll("polyline")[0].getAttribute("points").split(" ")).toHaveLength(2);
    fireEvent.click(reset);
    expect(container.querySelectorAll("polyline")[0].getAttribute("points").split(" ")).toHaveLength(3);
  });

  it("honours a fixed y-domain", () => {
    const { container } = render(<LineChart title="Run" height={160} series={[series[0]]} yDomain={[0, 4]} />);
    // y = 2 is mid-domain: halfway between top (12) and bottom (136)
    const [, mid] = container.querySelector("polyline").getAttribute("points").split(" ");
    expect(Number(mid.split(",")[1])).toBeCloseTo(74, 6);
  });
});
