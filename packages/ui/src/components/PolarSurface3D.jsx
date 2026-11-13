import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';

const QUANTITIES = [
    { key: 'cl',    label: 'CL' },
    { key: 'cd',    label: 'CD' },
    { key: 'clcd',  label: 'CL/CD' },
    { key: 'negcd', label: '-CD' },
];

const getVal = (p, key) => {
    if (key === 'clcd') {
        if (p.cl == null || !p.cd || p.cd <= 0) return null;
        return Number(p.cl) / Number(p.cd);
    }
    if (key === 'negcd') {
        const v = Number(p.cd);
        return Number.isFinite(v) ? -v : null;
    }
    const v = Number(p[key]);
    return Number.isFinite(v) ? v : null;
};

const lookup = (results, alpha, qKey) => {
    if (!results?.length) return null;
    let best = null, bestDist = Infinity;
    for (const p of results) {
        const d = Math.abs(Number(p.alpha) - alpha);
        if (d < bestDist) { bestDist = d; best = p; }
    }
    return (best && bestDist <= 0.6) ? getVal(best, qKey) : null;
};

const computeRanges = (series, qKey) => {
    const reAll = [], aAll = [], vAll = [];
    series.forEach((s) => {
        (s.resultsByRe || []).forEach(({ re, results }) => {
            reAll.push(re);
            (results || []).forEach((p) => {
                const a = Number(p.alpha);
                if (Number.isFinite(a)) aAll.push(a);
                const v = getVal(p, qKey);
                if (v != null) vAll.push(v);
            });
        });
    });
    return {
        re:    reAll.length ? [Math.min(...reAll), Math.max(...reAll)] : [1e5, 1e6],
        alpha: aAll.length  ? [Math.min(...aAll),  Math.max(...aAll)]  : [-5, 15],
        value: vAll.length  ? [Math.min(...vAll),  Math.max(...vAll)]  : [0, 1],
    };
};

// ─── Surface mesh ─────────────────────────────────────────────────────────────

const SurfaceMesh = ({ resultsByRe, color, qKey, ranges }) => {
    const geo = useMemo(() => {
        const sorted = [...(resultsByRe || [])].sort((a, b) => a.re - b.re);
        if (sorted.length < 2) return null;
        const alphaSet = new Set();
        sorted.forEach(({ results }) => (results || []).forEach((p) => {
            const a = Math.round(Number(p.alpha) * 10) / 10;
            if (Number.isFinite(a)) alphaSet.add(a);
        }));
        const alphas = [...alphaSet].sort((a, b) => a - b);
        if (alphas.length < 2) return null;
        const nRe = sorted.length, nA = alphas.length;
        const [reMin, reMax] = ranges.re, reSpan = reMax - reMin || 1;
        const [aMin, aMax]   = ranges.alpha, aSpan = aMax - aMin || 1;
        const [vMin, vMax]   = ranges.value, vSpan = vMax - vMin || 1;
        const col = new THREE.Color(color);
        const pos = new Float32Array(nRe * nA * 3);
        const cols = new Float32Array(nRe * nA * 3);
        const valid = new Uint8Array(nRe * nA);
        const idx = [];
        for (let i = 0; i < nRe; i++) {
            const { re, results } = sorted[i];
            const x = (re - reMin) / reSpan;
            for (let j = 0; j < nA; j++) {
                const a = alphas[j];
                const y = (a - aMin) / aSpan;
                const v = lookup(results, a, qKey);
                const z = v != null ? (v - vMin) / vSpan : 0;
                const k3 = (i * nA + j) * 3;
                pos[k3] = x; pos[k3 + 1] = y; pos[k3 + 2] = z;
                valid[i * nA + j] = v != null ? 1 : 0;
                const t = v != null ? Math.max(0, Math.min(1, (v - vMin) / vSpan)) : 0;
                cols[k3]     = col.r * (0.2 + 0.8 * t);
                cols[k3 + 1] = col.g * (0.2 + 0.8 * t);
                cols[k3 + 2] = col.b * (0.2 + 0.8 * t);
            }
        }
        for (let i = 1; i < nRe; i++) {
            for (let j = 1; j < nA; j++) {
                const tl = (i-1)*nA+(j-1), tr = (i-1)*nA+j;
                const bl = i*nA+(j-1),     br = i*nA+j;
                if (valid[tl] && valid[tr] && valid[bl] && valid[br]) {
                    idx.push(tl, bl, tr, tr, bl, br);
                }
            }
        }
        if (!idx.length) return null;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('color',    new THREE.BufferAttribute(cols, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
    }, [resultsByRe, color, qKey, ranges]);

    if (!geo) return null;
    return (
        <mesh geometry={geo}>
            <meshStandardMaterial vertexColors side={THREE.DoubleSide} />
        </mesh>
    );
};

// ─── Floor grid (z=0 plane) ───────────────────────────────────────────────────

const FloorGrid = () => {
    const geo = useMemo(() => {
        const pos = [];
        const N = 10;
        for (let i = 0; i <= N; i++) {
            const t = i / N;
            pos.push(t, 0, 0, t, 1, 0);
            pos.push(0, t, 0, 1, t, 0);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        return g;
    }, []);
    return <lineSegments geometry={geo}><lineBasicMaterial color="#1a2c42" transparent opacity={0.9} /></lineSegments>;
};

// ─── Wall grids ───────────────────────────────────────────────────────────────

const WallGrid = ({ plane }) => {
    const geo = useMemo(() => {
        const pos = [];
        const N = 10;
        for (let i = 0; i <= N; i++) {
            const t = i / N;
            if (plane === 'back') {
                // y=0 plane: x and z axes
                pos.push(t, 0, 0, t, 0, 1);
                pos.push(0, 0, t, 1, 0, t);
            } else {
                // x=0 plane: y and z axes
                pos.push(0, t, 0, 0, t, 1);
                pos.push(0, 0, t, 0, 1, t);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        return g;
    }, [plane]);
    return <lineSegments geometry={geo}><lineBasicMaterial color="#1a2c42" transparent opacity={0.7} /></lineSegments>;
};

// ─── Bounding box edges ───────────────────────────────────────────────────────

const BoundingBox = () => {
    const geo = useMemo(() => {
        const pos = [
            0,0,0, 1,0,0,  0,1,0, 1,1,0,  0,0,1, 1,0,1,  0,1,1, 1,1,1,
            0,0,0, 0,1,0,  1,0,0, 1,1,0,  0,0,1, 0,1,1,  1,0,1, 1,1,1,
            0,0,0, 0,0,1,  1,0,0, 1,0,1,  0,1,0, 0,1,1,  1,1,0, 1,1,1,
        ];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        return g;
    }, []);
    return <lineSegments geometry={geo}><lineBasicMaterial color="#2d4460" /></lineSegments>;
};

// ─── Axis tick marks + labels ─────────────────────────────────────────────────

const N_TICKS = 5;
const makeTicks = (min, max, n = N_TICKS) =>
    Array.from({ length: n }, (_, i) => min + (i / (n - 1)) * (max - min));

const fmtRe = (re) => re >= 1e6 ? `${(re / 1e6).toFixed(2)}M` : `${(re / 1e3).toFixed(0)}k`;

const AxisLabels = ({ ranges, qLabel }) => {
    const reTicks   = makeTicks(ranges.re[0],    ranges.re[1]);
    const aTicks    = makeTicks(ranges.alpha[0],  ranges.alpha[1]);
    const vTicks    = makeTicks(ranges.value[0],  ranges.value[1]);
    const reSpan    = ranges.re[1]    - ranges.re[0]    || 1;
    const aSpan     = ranges.alpha[1] - ranges.alpha[0] || 1;
    const vSpan     = ranges.value[1] - ranges.value[0] || 1;

    const labelStyle = { fontSize: 9, color: '#64748b', whiteSpace: 'nowrap', pointerEvents: 'none', userSelect: 'none' };
    const titleStyle = { ...labelStyle, fontSize: 10, color: '#94a3b8', fontWeight: 700 };

    return (
        <>
            {/* Re axis ticks — along X, at y=-0.01, z=-0.04 */}
            {reTicks.map((re, i) => (
                <Html key={`re-${i}`} position={[(re - ranges.re[0]) / reSpan, -0.01, -0.05]}
                    center style={labelStyle}>
                    {fmtRe(re)}
                </Html>
            ))}
            {/* Re axis title */}
            <Html position={[0.5, -0.01, -0.12]} center style={titleStyle}>Re</Html>

            {/* Alpha axis ticks — along Y, at x=-0.01, z=-0.04 */}
            {aTicks.map((a, i) => (
                <Html key={`a-${i}`} position={[-0.01, (a - ranges.alpha[0]) / aSpan, -0.05]}
                    center style={{ ...labelStyle, textAlign: 'right' }}>
                    {a.toFixed(1)}°
                </Html>
            ))}
            {/* Alpha axis title */}
            <Html position={[-0.01, 0.5, -0.12]} center style={titleStyle}>α</Html>

            {/* Value axis ticks — along Z, at x=-0.07, y=-0.01 */}
            {vTicks.map((v, i) => (
                <Html key={`v-${i}`} position={[-0.08, -0.01, (v - ranges.value[0]) / vSpan]}
                    center style={labelStyle}>
                    {Math.abs(v) < 0.001 ? v.toFixed(4) : v.toFixed(3)}
                </Html>
            ))}
            {/* Value axis title */}
            <Html position={[-0.08, -0.01, 0.5]} center style={titleStyle}>{qLabel}</Html>
        </>
    );
};

// ─── Main component ───────────────────────────────────────────────────────────

// series: [{ id, label, color, resultsByRe: [{re, results: [{alpha, cl, cd, cm}]}] }]
const PolarSurface3D = ({ series = [], height = 400 }) => {
    const [qKey, setQKey] = useState('cl');
    const [visible, setVisible] = useState(false);

    const withData = useMemo(
        () => series.filter((s) => (s.resultsByRe || []).some((r) => r.results?.length > 0)),
        [series]
    );

    const ranges  = useMemo(() => computeRanges(withData, qKey), [withData, qKey]);
    const qLabel  = QUANTITIES.find((q) => q.key === qKey)?.label ?? qKey;

    if (!withData.length) return null;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Toolbar */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>3D polar surface</div>
                <button
                    onClick={() => setVisible((v) => !v)}
                    style={{
                        fontSize: 12, padding: '3px 12px', borderRadius: 6, cursor: 'pointer',
                        background: visible ? 'var(--color-accent)' : 'transparent',
                        border: '1px solid var(--color-accent)',
                        color: visible ? '#fff' : 'var(--color-accent)',
                    }}
                >
                    {visible ? 'Hide' : 'Show 3D'}
                </button>
                {visible && (
                    <div style={{ display: 'flex', gap: 4 }}>
                        {QUANTITIES.map(({ key, label }) => (
                            <button key={key} onClick={() => setQKey(key)}
                                style={{
                                    fontSize: 12, padding: '3px 10px', borderRadius: 6, cursor: 'pointer',
                                    background: qKey === key ? 'var(--color-surface)' : 'transparent',
                                    border: `1px solid ${qKey === key ? 'var(--color-border)' : 'transparent'}`,
                                    color: qKey === key ? 'var(--color-text)' : 'var(--color-text-muted)',
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {visible && (
                <>
                    <div style={{ height, borderRadius: 8, overflow: 'hidden', background: '#060c18', position: 'relative' }}>
                        <Canvas camera={{ position: [1.6, -0.6, 1.1], up: [0, 0, 1], fov: 42 }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
                            <ambientLight intensity={0.7} />
                            <directionalLight position={[2, -1, 3]} intensity={0.9} />
                            <OrbitControls target={[0.5, 0.5, 0.25]} enablePan makeDefault />

                            <FloorGrid />
                            <WallGrid plane="back" />
                            <WallGrid plane="side" />
                            <BoundingBox />
                            <AxisLabels ranges={ranges} qLabel={qLabel} />

                            {withData.map((s) => (
                                <SurfaceMesh
                                    key={s.id}
                                    resultsByRe={s.resultsByRe}
                                    color={s.color || '#60a5fa'}
                                    qKey={qKey}
                                    ranges={ranges}
                                />
                            ))}
                        </Canvas>
                    </div>

                    {/* Legend */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                        {withData.map((s) => (
                            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                <span style={{ width: 22, height: 3, background: s.color, display: 'inline-block', borderRadius: 1 }} />
                                <span style={{ color: 'var(--color-text)' }}>{s.label}</span>
                            </div>
                        ))}
                        <span style={{ fontSize: 11, color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
                            X = Re · Y = α · Z = {qLabel} · drag to orbit
                        </span>
                    </div>
                </>
            )}
        </div>
    );
};

export default PolarSurface3D;
