import React, { useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { formatNumber, linearScale, niceTicks } from "./chartScale";

// Interactive XY line chart in plain SVG (no chart library).
//   * drag horizontally to zoom into an x-interval, "Reset zoom" to go back;
//   * click to inspect the nearest sample of every series (also reported via onCursorChange);
//   * `cursor` draws an externally controlled marker (e.g. the time shown in a 3D view).
// series: [{ id, label, color, dashed, data: [[x, y]] | [{ x, y }] }]. Non-finite samples are dropped.

const MARGIN = { left: 48, right: 12, top: 12, bottom: 24 };
const DEFAULT_COLORS = ["#5aa9ff", "#3fd07a", "#ffd166", "#ff9f43", "#ff6b6b", "#c77dff", "#4dd4c6", "#e0e0e0"];

const Figure = styled.figure`
  margin: 8px 0;
  min-width: 0;
  color: var(--color-text);
`;

const Header = styled.figcaption`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 13px;
`;

const ResetButton = styled.button`
  padding: 2px 8px;
  font-size: 11px;
  border-radius: var(--radius-sm-scaled, 6px);
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
`;

const Swatch = styled.span`
  display: inline-block;
  width: 14px;
  height: 0;
  margin-right: 6px;
  vertical-align: middle;
  border-top: 2px ${(p) => (p.$dashed ? "dashed" : "solid")} ${(p) => p.$color};
`;

const Readout = styled.div`
  font-size: 11px;
  color: var(--color-text-muted);
`;

const Empty = styled.div`
  padding: 8px 0;
  font-size: 12px;
  color: var(--color-text-muted);
`;

const toPoints = (data) =>
  (data || [])
    .map((p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.x), Number(p?.y)]))
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));

const nearest = (points, x) => {
  let best = null;
  for (const p of points) if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
  return best;
};

export default function LineChart({
  title,
  series = [],
  height = 160,
  chartWidth = 400,
  showLegend = true,
  xUnit = "",
  yUnit = "",
  xLabel,
  yLabel,
  cursor,
  onCursorChange,
  yDomain,
}) {
  const svgRef = useRef(null);
  const [zoom, setZoom] = useState(null);
  const [sample, setSample] = useState(null);
  const [drag, setDrag] = useState(null);

  const sets = useMemo(
    () => series.map((s, i) => ({ ...s, color: s.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length], points: toPoints(s.data) })),
    [series]
  );
  const all = sets.flatMap((s) => s.points);
  if (!all.length) return <Empty>{title}: No data</Empty>;

  const xs = all.map((p) => p[0]);
  const [xmin, xmax] = zoom || [Math.min(...xs), Math.max(...xs)];
  const visible = all.filter(([x]) => x >= xmin && x <= xmax);
  const ys = (visible.length ? visible : all).map((p) => p[1]);
  let ymin = yDomain?.[0] ?? Math.min(...ys);
  let ymax = yDomain?.[1] ?? Math.max(...ys);
  if (ymin === ymax) {
    ymin -= 1;
    ymax += 1;
  }

  const left = MARGIN.left;
  const right = chartWidth - MARGIN.right;
  const top = MARGIN.top;
  const bottom = height - MARGIN.bottom;
  const sx = linearScale([xmin, xmax], [left, right]);
  const sy = linearScale([ymin, ymax], [bottom, top]);
  const xTicks = niceTicks(xmin, xmax, Math.max(2, Math.round(chartWidth / 90)));
  const yTicks = niceTicks(ymin, ymax, Math.max(2, Math.round(height / 40)));

  const pointerX = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = rect.width ? ((e.clientX - rect.left) * chartWidth) / rect.width : left;
    return Math.max(left, Math.min(right, px));
  };
  const valueAt = (px) => xmin + ((px - left) / (right - left)) * (xmax - xmin);

  const selected = sample ?? cursor;
  const samples =
    selected == null ? [] : sets.map((s) => ({ ...s, point: nearest(s.points, selected) })).filter((s) => s.point);

  const finishDrag = (e) => {
    if (!drag) return;
    const end = pointerX(e);
    if (Math.abs(end - drag[0]) > 5) {
      setZoom([valueAt(Math.min(end, drag[0])), valueAt(Math.max(end, drag[0]))]);
      setSample(null);
    } else {
      const value = valueAt(end);
      setSample(value);
      onCursorChange?.(value);
    }
    setDrag(null);
  };

  const unitSuffix = (unit) => (unit ? ` ${unit}` : "");

  return (
    <Figure>
      <Header>
        <strong>{title}</strong>
        <ResetButton
          type="button"
          disabled={!zoom}
          onClick={() => {
            setZoom(null);
            setSample(null);
          }}
        >
          Reset zoom
        </ResetButton>
      </Header>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${chartWidth} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={title}
        style={{ width: "100%", height, touchAction: "none", cursor: "crosshair", display: "block" }}
        onPointerDown={(e) => {
          const px = pointerX(e);
          setDrag([px, px]);
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => drag && setDrag([drag[0], pointerX(e)])}
        onPointerUp={finishDrag}
        onPointerCancel={() => setDrag(null)}
      >
        <g fontSize="10" fill="var(--color-text-muted)">
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line x1={left} x2={right} y1={sy(t)} y2={sy(t)} stroke="var(--color-border)" strokeWidth="0.6" />
              <text x={left - 4} y={sy(t) + 3} textAnchor="end">
                {formatNumber(t)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={`x${t}`} x={sx(t)} y={bottom + 13} textAnchor="middle">
              {formatNumber(t)}
            </text>
          ))}
          <text x={right} y={height - 1} textAnchor="end">
            {(xLabel || "") + unitSuffix(xUnit)}
          </text>
          <text x={2} y={top - 2}>
            {(yLabel || "") + unitSuffix(yUnit)}
          </text>
        </g>
        <path d={`M${left} ${top} V${bottom} H${right}`} stroke="currentColor" strokeWidth="0.8" fill="none" />
        {sets.map((s, i) => (
          <polyline
            key={s.id || i}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeDasharray={s.dashed ? "5 4" : undefined}
            points={s.points
              .filter(([x]) => x >= xmin && x <= xmax)
              .map(([x, y]) => `${sx(x)},${sy(y)}`)
              .join(" ")}
          />
        ))}
        {selected != null && selected >= xmin && selected <= xmax && (
          <line x1={sx(selected)} x2={sx(selected)} y1={top} y2={bottom} stroke="currentColor" strokeDasharray="3 3" />
        )}
        {drag && (
          <rect
            x={Math.min(...drag)}
            y={top}
            width={Math.abs(drag[1] - drag[0])}
            height={bottom - top}
            fill="var(--color-accent)"
            opacity="0.2"
          />
        )}
      </svg>
      {showLegend && (
        <Legend>
          {sets.map((s, i) => (
            <span key={s.id || i}>
              <Swatch $color={s.color} $dashed={s.dashed} />
              {s.label || s.id}
            </span>
          ))}
        </Legend>
      )}
      <Readout>
        {samples.length
          ? samples
              .map((s) => `${s.label || s.id}: ${formatNumber(s.point[1])}${unitSuffix(yUnit)} at ${formatNumber(s.point[0])}${unitSuffix(xUnit)}`)
              .join(" · ")
          : "Drag to zoom · click to inspect a sample"}
      </Readout>
    </Figure>
  );
}
