import React, { useMemo } from 'react';

const PADDING = 0.06;

const FoilCanvas = ({
    points = [],
    referencePoints = [],
    color = 'var(--color-accent)',
    referenceColor = 'var(--color-text-muted)',
    height = 160,
    showGrid = false,
    style,
}) => {
    const { viewBox, pathD, refD } = useMemo(() => {
        const allPoints = [...points, ...referencePoints];
        if (!allPoints.length) {
            return { viewBox: '-0.6 -0.2 1.2 0.4', pathD: null, refD: null };
        }
        const xs = allPoints.map((p) => p.x);
        const ys = allPoints.map((p) => p.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minY = Math.min(...ys), maxY = Math.max(...ys);
        const w = (maxX - minX) || 1, h = (maxY - minY) || 0.2;
        const scale = Math.max(w, h);
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        const hw = (w / scale) / 2 + PADDING, hh = (h / scale) / 2 + PADDING;
        const buildNorm = (pts) => {
            if (!pts?.length) return null;
            return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${((p.x - cx) / scale).toFixed(5)},${(-(p.y - cy) / scale).toFixed(5)}`).join(' ') + ' Z';
        };
        return { viewBox: `${-hw} ${-hh} ${hw * 2} ${hh * 2}`, pathD: buildNorm(points), refD: buildNorm(referencePoints) };
    }, [points, referencePoints]);

    return (
        <svg viewBox={viewBox} style={{ width: '100%', height, display: 'block', ...style }} xmlns="http://www.w3.org/2000/svg">
            {showGrid && (
                <g stroke="var(--color-border)" strokeWidth="0.004" opacity={0.4}>
                    {[-0.4, -0.2, 0, 0.2, 0.4].map((v) => (
                        <React.Fragment key={v}>
                            <line x1={v} y1="-0.5" x2={v} y2="0.5" />
                            <line x1="-0.5" y1={v} x2="0.5" y2={v} />
                        </React.Fragment>
                    ))}
                </g>
            )}
            {refD && <path d={refD} fill="none" stroke={referenceColor} strokeWidth="0.008" strokeDasharray="0.02 0.01" opacity={0.6} />}
            {pathD
                ? <path d={pathD} fill="none" stroke={color} strokeWidth="0.01" />
                : <text x="0" y="0" textAnchor="middle" dominantBaseline="middle" fontSize="0.06" fill="var(--color-text-muted)">No geometry</text>
            }
        </svg>
    );
};

export default FoilCanvas;
