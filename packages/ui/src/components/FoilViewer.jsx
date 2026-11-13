import React, { useMemo, useRef, useState } from 'react';

// ─── Geometry helpers ─────────────────────────────────────────────────────────

const EPS = 1e-9;

// Rotate point by `deg` degrees CCW (nose-up) around origin
const makeRotator = (deg) => {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    return (p) => ({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos });
};

// Discrete curvature at interior points; returns [{x,y,k,nx,ny}]
// nx,ny is the outward normal (unit vector pointing away from foil center)
const computeCurvature = (pts) => {
    if (pts.length < 3) return [];
    const out = [];
    for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1], b = pts[i], c = pts[i + 1];
        const dx1 = b.x - a.x, dy1 = b.y - a.y;
        const dx2 = c.x - b.x, dy2 = c.y - b.y;
        const cross = dx1 * dy2 - dy1 * dx2;
        const l1 = Math.hypot(dx1, dy1), l2 = Math.hypot(dx2, dy2);
        const lm = Math.hypot(dx1 + dx2, dy1 + dy2);
        const k = l1 * l2 * lm > EPS ? (2 * cross) / (l1 * l2 * lm) : 0;
        // Outward normal from averaged tangent (rotate 90° CCW for upper, CW for lower)
        const tx = dx1 + dx2, ty = dy1 + dy2;
        const tl = Math.hypot(tx, ty) || 1;
        out.push({ x: b.x, y: b.y, k, nx: -ty / tl, ny: tx / tl });
    }
    return out;
};

// Build SVG path string from an array of {x, y} (already in SVG coords)
const toPath = (pts, close = true) => {
    if (!pts?.length) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(5)},${p.y.toFixed(5)}`).join(' ')
        + (close ? ' Z' : '');
};

// Map foil-space point to SVG space: flip y, optionally rotate first
const foilToSvg = (p) => ({ x: p.x, y: -p.y });

// Compute a padded viewBox that fits all provided SVG-space point arrays
const viewBoxFrom = (svgPtArrays, padFrac = 0.1) => {
    const all = svgPtArrays.flat().filter(Boolean);
    if (!all.length) return '-0.1 -0.18 1.2 0.36';
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = Math.max(maxX - minX, 0.5), h = Math.max(maxY - minY, 0.1);
    return `${minX - padFrac * w} ${minY - padFrac * h} ${w * (1 + 2 * padFrac)} ${h * (1 + 2 * padFrac)}`;
};

// Interpolate y from a sorted [{x,y}] table
const interpY = (table, x) => {
    if (!table?.length) return null;
    for (let i = 0; i < table.length - 1; i++) {
        const a = table[i], b = table[i + 1];
        if (x >= Math.min(a.x, b.x) - EPS && x <= Math.max(a.x, b.x) + EPS) {
            const t = (b.x - a.x) < EPS ? 0 : (x - a.x) / (b.x - a.x);
            return a.y + t * (b.y - a.y);
        }
    }
    return null;
};

// ─── Layer definitions ────────────────────────────────────────────────────────

const LAYERS = [
    { id: 'outline',    label: 'Outline',     color: 'var(--color-accent)',      on: true  },
    { id: 'dat',        label: 'DAT pts',     color: '#64748b',                  on: true  },
    { id: 'poly',       label: 'Ctrl poly',   color: '#f59e0b',                  on: true  },
    { id: 'ctrl',       label: 'Ctrl pts',    color: '#f59e0b',                  on: true  },
    { id: 'bounds',     label: 'Bounds',      color: '#fbbf24',                  on: true  },
    { id: 'curvature',  label: 'Curvature',   color: '#a78bfa',                  on: false },
    { id: 'cp',         label: 'Cp',          color: '#34d399',                  on: true  },
    { id: 'bl',         label: 'Bound. layer',color: '#fb923c',                  on: true  },
    { id: 'refs',       label: 'References',  color: 'var(--color-text-muted)',  on: true  },
    { id: 'candidates', label: 'Candidates',  color: 'var(--color-text-muted)',  on: true  },
    { id: 'heatmap',    label: 'Heatmap',     color: '#22c55e',                  on: true  },
];
const LAYER_DEFAULTS = Object.fromEntries(LAYERS.map((l) => [l.id, l.on]));

// ─── SVG layer renderers (pure functions, all coords already in SVG space) ───

const CTRL_R = 0.007;        // control point dot radius (at zoomScale = 1)
const BOUND_STROKE = 0.003;  // bounds box stroke width (at zoomScale = 1)
const CURV_SCALE = 0.08;     // curvature comb scale (max bar ≈ 0.08 chord)
const CP_SCALE = 0.18;       // Cp scale: -Cp=1 → 0.18 chord offset from chord line
const BL_SCALE = 6.0;        // BL scale: delta_star → offset multiplier (exaggerated for visibility,
                              // real displacement thickness is ~0.001-0.01 chord — not to scale)

// "Chrome" elements (handles, dots, bounds boxes, outline/curve strokes) are sized in SVG-space
// units, so a zoomed-in viewBox (fewer units per pixel) would otherwise make them balloon on
// screen. Every layer below multiplies its base size by `zoomScale` (≈ currentViewBoxWidth /
// baseViewBoxWidth) so on-screen size stays roughly constant while the curve itself still
// visibly grows/shrinks with the viewBox — letting zoom actually help inspect curve detail.

const OutlineLayer = ({ svgPts, color, strokeW = 0.004, zoomScale = 1 }) =>
    svgPts.length > 0 ? <path d={toPath(svgPts)} fill="none" stroke={color} strokeWidth={strokeW * zoomScale} /> : null;

const DatLayer = ({ svgPts, color, zoomScale = 1 }) =>
    svgPts.length > 0 ? (
        <g>
            {svgPts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={0.003 * zoomScale} fill={color} opacity={0.75} />)}
        </g>
    ) : null;

// Multiple named dat-point series overlaid at once (e.g. Compare tab: one series per section).
const DatSeriesLayer = ({ series, zoomScale = 1 }) => (
    <g>
        {series.map((s, si) => s.svgPts?.length > 0 && (
            <g key={si}>
                {s.svgPts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={0.0032 * zoomScale} fill={s.color || '#64748b'} opacity={0.85} />)}
            </g>
        ))}
    </g>
);

const ControlPolyLayer = ({ upper, lower, color, zoomScale = 1 }) => {
    const polyU = upper.map(foilToSvg);
    const polyL = lower.map(foilToSvg);
    return (
        <g stroke={color} strokeWidth={0.003 * zoomScale} fill="none" opacity={0.55} strokeDasharray={`${0.015 * zoomScale} ${0.008 * zoomScale}`}>
            {polyU.length > 1 && <polyline points={polyU.map((p) => `${p.x},${p.y}`).join(' ')} />}
            {polyL.length > 1 && <polyline points={polyL.map((p) => `${p.x},${p.y}`).join(' ')} />}
        </g>
    );
};

const ControlPtsLayer = ({ upper, lower, color, zoomScale = 1 }) => {
    const r = CTRL_R * zoomScale;
    const renderSurface = (pts, label) =>
        pts.map((p, i) => {
            const s = foilToSvg(p);
            const isEndpt = i === 0 || i === pts.length - 1;
            return (
                <g key={`${label}-${i}`}>
                    <circle cx={s.x} cy={s.y} r={r} fill={color} opacity={isEndpt ? 0.4 : 0.9} />
                    <circle cx={s.x} cy={s.y} r={r * 0.45} fill="#fff" opacity={0.8} />
                </g>
            );
        });
    return <g>{renderSurface(upper, 'u')}{renderSurface(lower, 'l')}</g>;
};

const BoundsLayer = ({ upper, lower, color, zoomScale = 1 }) => {
    const renderBoxes = (pts) =>
        pts.map((p, i) => {
            if (i === 0 || i === pts.length - 1) return null;
            // Manual (non-rectangular) bounds: an explicit quad the user dragged into shape in
            // the spline editor, in the same foil-space TL/TR/BR/BL order the rectangle corners
            // below already use - draw it directly instead of deriving an axis-aligned box.
            if (p.boundsShape === 'manual' && Array.isArray(p.boundsCorners) && p.boundsCorners.length === 4) {
                const corners = p.boundsCorners.map((c) => ({ x: c.x, y: -c.y }));
                return (
                    <polygon
                        key={i}
                        points={corners.map((c) => `${c.x.toFixed(5)},${c.y.toFixed(5)}`).join(' ')}
                        fill={color}
                        fillOpacity={0.06}
                        stroke={color}
                        strokeWidth={BOUND_STROKE * zoomScale}
                        strokeOpacity={0.45}
                        strokeDasharray={`${0.012 * zoomScale} ${0.008 * zoomScale}`}
                    />
                );
            }
            const xMin = p.xMin ?? p.x, xMax = p.xMax ?? p.x;
            const yMin = p.yMin ?? p.y, yMax = p.yMax ?? p.y;
            const dx = xMax - xMin, dy = yMax - yMin;
            if (dx < EPS && dy < EPS) return null;
            // Corners in foil space → svg space (y negated)
            const corners = [
                { x: xMin, y: -yMax }, { x: xMax, y: -yMax },
                { x: xMax, y: -yMin }, { x: xMin, y: -yMin },
            ];
            return (
                <polygon
                    key={i}
                    points={corners.map((c) => `${c.x.toFixed(5)},${c.y.toFixed(5)}`).join(' ')}
                    fill={color}
                    fillOpacity={0.06}
                    stroke={color}
                    strokeWidth={BOUND_STROKE * zoomScale}
                    strokeOpacity={0.45}
                    strokeDasharray={`${0.012 * zoomScale} ${0.008 * zoomScale}`}
                />
            );
        });
    return <g>{renderBoxes(upper)}{renderBoxes(lower)}</g>;
};

const CurvatureLayer = ({ svgPts, color }) => {
    // Compute curvature on foil-space pts, then project to SVG
    const lines = useMemo(() => {
        // Convert back to foil space for curvature computation
        const foilPts = svgPts.map((p) => ({ x: p.x, y: -p.y }));
        const curv = computeCurvature(foilPts);
        const maxK = Math.max(1e-6, ...curv.map((c) => Math.abs(c.k)));
        return curv.map((c) => {
            const scale = (c.k / maxK) * CURV_SCALE;
            return {
                x1: c.x, y1: -c.y,
                x2: c.x + c.nx * scale,
                y2: -(c.y + c.ny * scale),
            };
        });
    }, [svgPts]);
    return (
        <g stroke={color} strokeWidth={0.002} opacity={0.8}>
            {lines.map((l, i) => <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />)}
        </g>
    );
};

// cpData/blData accept either the original single-series {upper,lower,alpha?,color?} shape
// (unchanged behavior for existing single-focus callers, e.g. the Analyse tab) or an array of
// those for multi-section overlay (the Compare tab) — normalized to an array either way so the
// render body only has one code path.
const asSeriesArray = (data) => (Array.isArray(data) ? data : (data ? [data] : []));

const CpLayer = ({ cpData, color }) => {
    const series = asSeriesArray(cpData);
    if (!series.some((s) => s?.upper?.length)) return null;

    // Upper: -Cp offset upward (negative svgY)
    const buildCpPath = (pts, sign) => {
        if (!pts.length) return '';
        const xs = pts.map((p) => p.x);
        const x0 = Math.min(...xs), x1 = Math.max(...xs);
        const curve = pts.map((p) => ({ x: p.x, y: -(-p.cp * CP_SCALE * sign) }));
        const baseline = [{ x: x0, y: 0 }, { x: x1, y: 0 }];
        return toPath([...curve, ...baseline.reverse()], true);
    };

    return (
        <g opacity={0.75}>
            {series.map((s, i) => {
                if (!s?.upper?.length) return null;
                const c = s.color || color;
                const sortedU = [...s.upper].sort((a, b) => a.x - b.x);
                const sortedL = [...(s.lower || [])].sort((a, b) => a.x - b.x);
                return (
                    <g key={s.id ?? i}>
                        {/* Only label α when there's a single series — with several overlaid,
                            distinct colors + an external legend (Compare panel) carry that instead. */}
                        {s.alpha != null && series.length === 1 && (
                            <text x={0.02} y={-0.22} fontSize={0.04} fill={c} opacity={0.7}>
                                Cp @ α={Number(s.alpha).toFixed(1)}°
                            </text>
                        )}
                        <path d={buildCpPath(sortedU, 1)} fill={c} fillOpacity={0.12} stroke={c} strokeWidth={0.003} />
                        <path d={buildCpPath(sortedL, -1)} fill={c} fillOpacity={0.08} stroke={c} strokeWidth={0.003} strokeDasharray="0.015 0.008" />
                    </g>
                );
            })}
            {/* Cp=0 reference line */}
            <line x1={0} y1={0} x2={1} y2={0} stroke={color} strokeWidth={0.003} opacity={0.3} strokeDasharray="0.04 0.02" />
        </g>
    );
};

const BLLayer = ({ blData, color, svgPts, zoomScale = 1 }) => {
    const series = asSeriesArray(blData);
    if (!series.some((s) => s?.upper?.length)) return null;

    // Offset surface points by delta_star in the normal direction, keeping the matching
    // surface point alongside so the two curves can be joined into a filled band (a thin
    // stroked line at these offset magnitudes reads as noise/an extra outline, not a "layer").
    const buildBLBand = (blPts, foilSurface) => {
        if (!blPts?.length || !foilSurface.length) return null;
        const sorted = [...blPts].sort((a, b) => a.x - b.x);
        const pairs = sorted.map((bp) => {
            const yi = interpY(foilSurface, bp.x);
            if (yi === null) return null;
            const off = (bp.delta_star ?? 0) * BL_SCALE;
            return { surface: { x: bp.x, y: yi }, edge: { x: bp.x, y: yi + off } };
        }).filter(Boolean);
        return pairs.length > 1 ? pairs : null;
    };

    const foilPts = svgPts.map((p) => ({ x: p.x, y: -p.y }));
    const le = foilPts.reduce((a, b) => a.x < b.x ? a : b, foilPts[0] || { x: 0, y: 0 });
    const leIdx = foilPts.indexOf(le);
    const upperFoil = foilPts.slice(0, leIdx + 1).sort((a, b) => a.x - b.x);
    const lowerFoil = foilPts.slice(leIdx).sort((a, b) => a.x - b.x);

    const bandPath = (pairs) => {
        const edge = pairs.map((p) => ({ x: p.edge.x, y: -p.edge.y }));
        const surface = [...pairs].reverse().map((p) => ({ x: p.surface.x, y: -p.surface.y }));
        return toPath([...edge, ...surface], true);
    };

    return (
        <g opacity={0.85}>
            {series.map((s, i) => {
                if (!s?.upper?.length) return null;
                const c = s.color || color;
                const upBand = buildBLBand(s.upper, upperFoil);
                const loBand = buildBLBand(s.lower, lowerFoil);
                return (
                    <g key={s.id ?? i}>
                        {upBand && <path d={bandPath(upBand)} fill={c} fillOpacity={0.22} stroke={c} strokeWidth={0.004 * zoomScale} />}
                        {loBand && <path d={bandPath(loBand)} fill={c} fillOpacity={0.22} stroke={c} strokeWidth={0.004 * zoomScale} strokeDasharray={`${0.015 * zoomScale} ${0.008 * zoomScale}`} />}
                    </g>
                );
            })}
        </g>
    );
};

const RefsLayer = ({ references, rotatePt, zoomScale = 1 }) =>
    references.map((ref, i) => {
        if (!ref.points?.length) return null;
        const svgPts = ref.points.map((p) => foilToSvg(rotatePt(p)));
        return (
            <path
                key={i}
                d={toPath(svgPts)}
                fill="none"
                stroke={ref.color || 'var(--color-text-muted)'}
                strokeWidth={0.004 * zoomScale}
                strokeDasharray={`${0.025 * zoomScale} ${0.01 * zoomScale}`}
                opacity={0.55}
            />
        );
    });

const CandidatesLayer = ({ candidates, rotatePt, zoomScale = 1 }) =>
    candidates.map((c, i) => {
        if (!c.points?.length) return null;
        const svgPts = c.points.map((p) => foilToSvg(rotatePt(p)));
        return (
            <path
                key={i}
                d={toPath(svgPts)}
                fill="none"
                stroke={c.color || 'var(--color-text-muted)'}
                strokeWidth={(c.strokeWidth ?? 0.003) * zoomScale}
                opacity={c.opacity ?? 0.18}
            />
        );
    });

// Design-space exploration heatmap — e.g. the foil optimizer's accumulated-candidate-perimeters
// grid (see foilController.js's designSpace.shapeGrid). Cells are in foil chord-space (same
// units as `points`), rendered here as small colored polygons through the SAME rotatePt/
// foilToSvg transform every other layer uses, so the grid lines up with the outline it was built
// from and correctly participates in pan/zoom/AoA-rotation like any other layer — not a separate
// canvas with its own domain math (that's what produced a mismatched, sometimes-cropped view
// before this). Only cells with hits > 0 are drawn; unexplored cells show the plain background.
const HeatmapGridLayer = ({ grid, rotatePt, zoomScale = 1 }) => {
    if (!grid) return null;
    const { xMin, xMax, yMin, yMax, width, height, hits, qualitySum } = grid;
    if (!(xMax > xMin) || !(yMax > yMin) || !width || !height) return null;
    const cellW = (xMax - xMin) / width;
    const cellH = (yMax - yMin) / height;
    const cells = [];
    for (let cy = 0; cy < height; cy += 1) {
        for (let cx = 0; cx < width; cx += 1) {
            const idx = cy * width + cx;
            const h = hits[idx];
            if (!h) continue;
            const quality = Math.max(0, Math.min(1, qualitySum[idx] / h));
            const hue = quality * 120;
            const alpha = Math.min(0.85, 0.35 + h * 0.1);
            const x0 = xMin + cx * cellW, x1 = x0 + cellW;
            const y0 = yMin + cy * cellH, y1 = y0 + cellH;
            const corners = [
                foilToSvg(rotatePt({ x: x0, y: y0 })),
                foilToSvg(rotatePt({ x: x1, y: y0 })),
                foilToSvg(rotatePt({ x: x1, y: y1 })),
                foilToSvg(rotatePt({ x: x0, y: y1 })),
            ];
            cells.push(
                <polygon key={idx} points={corners.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill={`hsla(${hue}, 75%, 50%, ${alpha})`} />
            );
        }
    }
    return <g>{cells}</g>;
};

// ─── Main component ───────────────────────────────────────────────────────────

const FoilViewer = ({
    // Main foil geometry
    points = [],          // [{x,y}] smooth outline
    datPoints = [],       // [{x,y}] discrete DAT-file points (single series, uses `datColor`)
    datColor = '#64748b',
    datSeries = [],        // [{points:[{x,y}], color?}] multiple named dat-point overlays (e.g. Compare tab)
    upper = [],           // [{x,y,xMin,xMax,yMin,yMax}] spline control points
    lower = [],           // [{x,y,xMin,xMax,yMin,yMax}]

    // Overlay foils
    references = [],      // [{name, points, color}]
    candidates = [],      // [{points, label?, color?, opacity?, strokeWidth?}]

    // Aerodynamic data (null = layer empty, disabled). Either a single series or an array of
    // them (each with its own id/color) for multi-section overlay — see asSeriesArray above.
    cpData = null,        // {upper:[{x,cp}], lower:[{x,cp}], alpha?, color?, id?} | [...]
    blData = null,        // {upper:[{x,delta_star,theta}], lower:[...], color?, id?} | [...]

    // Design-space exploration heatmap — {xMin,xMax,yMin,yMax,width,height,hits,qualitySum}
    // (foil chord-space, same grid shape foilController.js's designSpace.shapeGrid produces).
    // null = layer empty, disabled.
    heatmapGrid = null,

    // AoA rotation (degrees, positive = nose up)
    aoa = 0,

    // Display
    height = 260,
    showToolbar = true,

    // Controlled layer state (optional; uncontrolled by default)
    layerState: layerStateProp = null,
    onLayerChange = null,

    // Override initial layer defaults (e.g. { ctrl: false } to start with ctrl pts hidden)
    initialLayerState = {},

    // Extra SVG content rendered on top of all layers (for interactive overlays)
    svgChildren = null,

    // Extra style
    style,
}) => {
    const svgRef = useRef(null);
    const panRef = useRef(null);
    const [dragging, setDragging] = useState(false);

    const [layerStateLocal, setLayerStateLocal] = useState({ ...LAYER_DEFAULTS, ...initialLayerState });
    const layers = layerStateProp ?? layerStateLocal;
    const setLayers = onLayerChange
        ? (id, val) => onLayerChange(id, val)
        : (id, val) => setLayerStateLocal((prev) => ({ ...prev, [id]: val }));

    const [aoaVal, setAoaVal] = useState(aoa);
    const rotatePt = useMemo(() => makeRotator(aoaVal), [aoaVal]);

    // Convert foil outline to SVG space with AoA rotation
    const svgOutline = useMemo(() => points.map((p) => foilToSvg(rotatePt(p))), [points, rotatePt]);
    const svgDat = useMemo(() => datPoints.map((p) => foilToSvg(rotatePt(p))), [datPoints, rotatePt]);
    const svgDatSeries = useMemo(
        () => datSeries.map((s) => ({ ...s, svgPts: (s.points || []).map((p) => foilToSvg(rotatePt(p))) })),
        [datSeries, rotatePt]
    );

    // Auto-fit viewBox (generous padding so foil has breathing room)
    const baseViewBox = useMemo(() => {
        const all = [svgOutline];
        if (svgDat.length) all.push(svgDat);
        svgDatSeries.forEach((s) => s.svgPts.length && all.push(s.svgPts));
        references.forEach((r) => r.points?.length && all.push(r.points.map((p) => foilToSvg(rotatePt(p)))));
        candidates.forEach((c) => c.points?.length && all.push(c.points.map((p) => foilToSvg(rotatePt(p)))));
        // Heatmap grid's own domain (all 4 corners, not just min/max — a rotated AoA can make an
        // axis-aligned box non-axis-aligned in SVG space) so a wide grid isn't clipped by the
        // auto-fit the way a separately-domained canvas used to be.
        if (heatmapGrid && heatmapGrid.xMax > heatmapGrid.xMin && heatmapGrid.yMax > heatmapGrid.yMin) {
            const { xMin: gx0, xMax: gx1, yMin: gy0, yMax: gy1 } = heatmapGrid;
            all.push([
                foilToSvg(rotatePt({ x: gx0, y: gy0 })), foilToSvg(rotatePt({ x: gx1, y: gy0 })),
                foilToSvg(rotatePt({ x: gx1, y: gy1 })), foilToSvg(rotatePt({ x: gx0, y: gy1 })),
            ]);
        }
        const cpPad = layers.cp && cpData ? CP_SCALE * 1.2 : 0;
        const base = viewBoxFrom(all.filter((a) => a.length > 0), 0.18);
        if (!cpPad) return base;
        const [vx, vy, vw, vh] = base.split(' ').map(Number);
        return `${vx} ${vy - cpPad} ${vw} ${vh + cpPad * 2}`;
    }, [svgOutline, svgDat, svgDatSeries, references, candidates, heatmapGrid, layers.cp, cpData, rotatePt]);

    // Pan/zoom state — null means use the auto-fit baseViewBox. No auto-reset;
    // user uses the +/- buttons or Recenter to change zoom.
    const [userViewBox, setUserViewBox] = useState(null);
    const effectiveViewBox = userViewBox ?? baseViewBox;

    // zoomScale ≈ 1 at the auto-fit baseline, < 1 zoomed in, > 1 zoomed out. Used to keep
    // "chrome" (handles, dots, bounds boxes, strokes) a roughly constant on-screen size as the
    // user zooms, instead of ballooning together with the curve (see per-layer comment above).
    const zoomScale = useMemo(() => {
        const [, , evw] = effectiveViewBox.split(' ').map(Number);
        const [, , bvw] = baseViewBox.split(' ').map(Number);
        if (!bvw) return 1;
        return Math.max(0.15, Math.min(evw / bvw, 4));
    }, [effectiveViewBox, baseViewBox]);

    // Zoom buttons — scale the viewBox around its current center. No scroll-wheel zoom: it
    // fights normal page scrolling and gives no fine-grained control, so zoom is button-driven.
    const zoomBy = (factor) => {
        const [vx, vy, vw, vh] = effectiveViewBox.split(' ').map(Number);
        const cx = vx + vw / 2, cy = vy + vh / 2;
        const newVw = Math.max(0.05, Math.min(vw * factor, 10));
        const newVh = Math.max(0.01, Math.min(vh * factor, 5));
        setUserViewBox(`${cx - newVw / 2} ${cy - newVh / 2} ${newVw} ${newVh}`);
    };

    // Pan on pointer drag
    const handlePointerDown = (e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        const svg = svgRef.current;
        const rect = svg.getBoundingClientRect();
        const [,, vw, vh] = effectiveViewBox.split(' ').map(Number);
        panRef.current = {
            startX: e.clientX, startY: e.clientY,
            scaleX: vw / rect.width, scaleY: vh / rect.height,
        };
    };
    const handlePointerMove = (e) => {
        if (!panRef.current) return;
        const { startX, startY, scaleX, scaleY } = panRef.current;
        const dx = (e.clientX - startX) * scaleX;
        const dy = (e.clientY - startY) * scaleY;
        panRef.current = { ...panRef.current, startX: e.clientX, startY: e.clientY };
        setUserViewBox((vb) => {
            const [vx, vy, vw, vh] = (vb ?? baseViewBox).split(' ').map(Number);
            return `${vx - dx} ${vy - dy} ${vw} ${vh}`;
        });
    };
    const handlePointerUp = () => { panRef.current = null; setDragging(false); };

    // Chord axis line
    const chordLine = useMemo(() => {
        const le = rotatePt({ x: 0, y: 0 });
        const te = rotatePt({ x: 1, y: 0 });
        return { x1: le.x, y1: -le.y, x2: te.x, y2: -te.y };
    }, [rotatePt]);

    const btnStyle = (active, disabled) => ({
        display: 'flex', alignItems: 'center', gap: 4,
        fontSize: 10, padding: '2px 6px', borderRadius: 3,
        cursor: disabled ? 'default' : 'pointer',
        background: active && !disabled ? 'var(--color-surface-raised, rgba(255,255,255,0.07))' : 'transparent',
        border: `1px solid ${active && !disabled ? 'var(--color-border)' : 'transparent'}`,
        color: disabled ? 'var(--color-text-muted)' : active ? 'var(--color-text)' : 'var(--color-text-muted)',
        opacity: disabled ? 0.35 : 1,
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', background: 'var(--color-surface)', borderRadius: 6, overflow: 'hidden', ...style }}>
            {showToolbar && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderBottom: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
                    {LAYERS.map(({ id, label, color }) => {
                        const on = layers[id];
                        const disabled = (id === 'cp' && !cpData) || (id === 'bl' && !blData)
                            || (id === 'dat' && !datPoints?.length && !datSeries.some((s) => s.points?.length));
                        return (
                            <button key={id} onClick={() => !disabled && setLayers(id, !on)}
                                title={disabled ? 'No data' : undefined} style={btnStyle(on, disabled)}>
                                <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0, opacity: disabled ? 0.3 : 1 }} />
                                {label}
                            </button>
                        );
                    })}

                    {/* Zoom controls */}
                    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <button onClick={() => zoomBy(1.25)} title="Zoom out" style={{ ...btnStyle(false, false), fontSize: 12, padding: '2px 8px', border: '1px solid var(--color-border)' }}>
                            −
                        </button>
                        <button onClick={() => zoomBy(0.8)} title="Zoom in" style={{ ...btnStyle(false, false), fontSize: 12, padding: '2px 8px', border: '1px solid var(--color-border)' }}>
                            +
                        </button>
                        {userViewBox && (
                            <button onClick={() => setUserViewBox(null)} style={{ ...btnStyle(false, false), fontSize: 10, padding: '2px 7px', border: '1px solid var(--color-border)' }}>
                                ⌖ Recenter
                            </button>
                        )}
                        <span style={{ fontSize: 10, color: 'var(--color-text-muted)', marginLeft: 4 }}>AoA°</span>
                        <input type="number" step="0.5" value={aoaVal}
                            onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setAoaVal(v); }}
                            style={{ width: 50, fontSize: 11, padding: '2px 5px', background: 'var(--color-bg)', border: '1px solid var(--color-border)', borderRadius: 3, color: 'var(--color-text)' }}
                        />
                    </div>
                </div>
            )}

            <svg
                ref={svgRef}
                viewBox={effectiveViewBox}
                style={{ width: '100%', height, display: 'block', cursor: dragging ? 'grabbing' : 'grab' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
            >
                {/* Chord / zero-lift axis */}
                <line {...chordLine} stroke="var(--color-border)" strokeWidth={0.003} opacity={0.4} />

                {/* Candidate foils (drawn first, behind everything) */}
                {layers.candidates && <CandidatesLayer candidates={candidates} rotatePt={rotatePt} zoomScale={zoomScale} />}

                {/* Reference foils */}
                {layers.refs && <RefsLayer references={references} rotatePt={rotatePt} zoomScale={zoomScale} />}

                {/* Cp distribution */}
                {layers.cp && cpData && <CpLayer cpData={cpData} color="#34d399" />}

                {/* Boundary layer */}
                {layers.bl && blData && <BLLayer blData={blData} color="#fb923c" svgPts={svgOutline} zoomScale={zoomScale} />}

                {/* Curvature comb */}
                {layers.curvature && svgOutline.length > 4 && <CurvatureLayer svgPts={svgOutline} color="#a78bfa" />}

                {/* Design-space exploration heatmap — under the outline so the outline stroke
                    still reads clearly on top of it. */}
                {layers.heatmap && heatmapGrid && <HeatmapGridLayer grid={heatmapGrid} rotatePt={rotatePt} zoomScale={zoomScale} />}

                {/* Main foil outline */}
                {layers.outline && <OutlineLayer svgPts={svgOutline} color="var(--color-accent)" zoomScale={zoomScale} />}

                {/* DAT discrete points (single series + multi-series overlay) */}
                {layers.dat && svgDat.length > 0 && <DatLayer svgPts={svgDat} color={datColor} zoomScale={zoomScale} />}
                {layers.dat && svgDatSeries.length > 0 && <DatSeriesLayer series={svgDatSeries} zoomScale={zoomScale} />}

                {/* Control polygon */}
                {layers.poly && (upper.length > 0 || lower.length > 0) && (
                    <ControlPolyLayer upper={upper} lower={lower} color="#f59e0b" zoomScale={zoomScale} />
                )}

                {/* Bounds boxes */}
                {layers.bounds && (upper.length > 0 || lower.length > 0) && (
                    <BoundsLayer upper={upper} lower={lower} color="#fbbf24" zoomScale={zoomScale} />
                )}

                {/* Control points (on top of bounds) */}
                {layers.ctrl && (upper.length > 0 || lower.length > 0) && (
                    <ControlPtsLayer upper={upper} lower={lower} color="#f59e0b" zoomScale={zoomScale} />
                )}

                {/* Caller-provided interactive SVG overlay (e.g. drag handles). May be a plain
                    node, or a function of the current zoomScale so overlays (e.g. SplineEditor's
                    drag handles) can shrink/grow the same way the layers above do. */}
                {typeof svgChildren === 'function' ? svgChildren(zoomScale) : svgChildren}
            </svg>
        </div>
    );
};

export default FoilViewer;
