import React, { useState } from "react";
import styled from "styled-components";
import { formatNumber, niceTicks } from "./chartScale";

// Polar plot in plain SVG: angle measured clockwise from straight up, radius outward. The classic use is a
// boat speed polar (true wind angle vs speed, one curve per wind speed), but nothing here knows about
// sailing: the app supplies angles, radii, units and which points to mark.
//
// series: [{ id, label, color, points: [{ angleDeg, radius, valid = true, marked, title }] }]
//   valid: false   drawn as an open circle and left out of the curve (e.g. no steady state there)
//   marked: true   drawn with a square around it (e.g. best VMG)
//   color          fills this point instead of the series colour (e.g. which sail set was sailed)
// half: true draws 0..180 deg on the right half (one tack); false the full circle.

const COLORS = ["#5aa9ff", "#3fd07a", "#ffd166", "#ff9f43", "#ff6b6b", "#c77dff", "#4dd4c6", "#e0e0e0"];

const Wrapper = styled.figure`
  margin: 8px 0;
  min-width: 0;
  color: var(--color-text);
`;

const Toolbar = styled.figcaption`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--color-text-muted);

  strong {
    color: var(--color-text);
    font-size: 13px;
    margin-right: auto;
  }
  button {
    padding: 2px 8px;
    font-size: 11px;
    border-radius: var(--radius-sm-scaled, 6px);
    border: 1px solid var(--color-border);
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }
`;

const Scroll = styled.div`
  overflow: auto;
  max-height: ${(p) => p.$maxHeight}px;
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
`;

// Point on the plot for an angle (deg, clockwise from up) and a radius in pixels.
export const polarToXY = (cx, cy, angleDeg, r) => {
  const a = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
};

export default function PolarDiagram({
  title,
  series = [],
  radialUnit = "",
  angleTicks,
  half = true,
  maxRadius,
  size = 360,
  maxHeight = 520,
  onPick,
}) {
  const [zoom, setZoom] = useState(1);
  const sets = series.map((s, i) => ({ ...s, color: s.color || COLORS[i % COLORS.length] }));
  const validRadii = sets.flatMap((s) => (s.points || []).filter((p) => p.valid !== false).map((p) => p.radius)).filter(Number.isFinite);
  const outer = maxRadius ?? Math.max(1e-9, ...validRadii);
  const rings = niceTicks(0, outer, 4).filter((r) => r > 0);
  const ringMax = Math.max(outer, rings[rings.length - 1] || outer);

  const width = half ? size * 0.55 : size;
  const height = size;
  const pad = 18;
  const cx = half ? pad : width / 2;
  const cy = height / 2;
  const R = height / 2 - pad;
  const toXY = (angleDeg, radius) => polarToXY(cx, cy, angleDeg, (radius / ringMax) * R);
  const spokes = angleTicks || (half ? [0, 30, 60, 90, 120, 150, 180] : [0, 45, 90, 135, 180, 225, 270, 315]);

  return (
    <Wrapper>
      <Toolbar>
        {title && <strong>{title}</strong>}
        <button type="button" onClick={() => setZoom((z) => Math.min(4, z * 1.5))}>
          Zoom in
        </button>
        <button type="button" onClick={() => setZoom(1)} disabled={zoom === 1}>
          Reset zoom
        </button>
        {onPick && <span>Click a point to inspect it.</span>}
      </Toolbar>
      <Scroll $maxHeight={maxHeight}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: `${zoom * 100}%`, minWidth: `${zoom * 100}%`, display: "block" }}
          role="img"
          aria-label={title || "polar diagram"}
        >
          <g fontSize="9" fill="var(--color-text-muted)">
            {rings.map((ring) => {
              const r = (ring / ringMax) * R;
              const d = half
                ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r}`
                : `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;
              return (
                <g key={ring}>
                  <path d={d} fill="none" stroke="var(--color-border)" />
                  <text x={cx + 3} y={cy - r + 10}>
                    {formatNumber(ring)}
                    {radialUnit ? ` ${radialUnit}` : ""}
                  </text>
                </g>
              );
            })}
            {spokes.map((angle) => {
              const [x, y] = toXY(angle, ringMax);
              return (
                <g key={angle}>
                  <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--color-border)" />
                  <text x={x + 2} y={y + 3}>
                    {angle}°
                  </text>
                </g>
              );
            })}
          </g>
          {sets.map((s) => {
            const points = [...(s.points || [])].filter((p) => Number.isFinite(p.angleDeg) && Number.isFinite(p.radius));
            const curve = points.filter((p) => p.valid !== false).sort((a, b) => a.angleDeg - b.angleDeg);
            return (
              <g key={s.id ?? s.label} data-series={s.id ?? s.label}>
                <polyline
                  points={curve.map((p) => toXY(p.angleDeg, p.radius).join(",")).join(" ")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="1.8"
                />
                {points.map((p, i) => {
                  const [x, y] = toXY(p.angleDeg, p.radius);
                  const valid = p.valid !== false;
                  return (
                    <g key={`${p.angleDeg}-${i}`}>
                      {p.marked && valid && <rect x={x - 4.5} y={y - 4.5} width="9" height="9" fill="none" stroke={s.color} strokeWidth="1.5" />}
                      <circle
                        cx={x}
                        cy={y}
                        r={p.color ? 3.6 : 3}
                        fill={valid ? p.color || s.color : "none"}
                        stroke={s.color}
                        style={{ cursor: onPick ? "pointer" : "default" }}
                        onClick={() => onPick?.(p, s)}
                      >
                        <title>{p.title || `${s.label || s.id}: ${p.angleDeg}°, ${formatNumber(p.radius)}${radialUnit ? ` ${radialUnit}` : ""}`}</title>
                      </circle>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </Scroll>
      <Legend>
        {sets.map((s) => (
          <span key={s.id ?? s.label} style={{ color: s.color }}>
            {s.label || s.id}
          </span>
        ))}
      </Legend>
    </Wrapper>
  );
}
