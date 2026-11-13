// Axis helpers shared by the SVG charts. Internal: not a public export.

// "Nice" tick values covering [min, max]: steps of 1, 2, 2.5 or 5 x 10^k, about `target` of them.
// Ticks are rounded to the step's precision so 0.1 + 0.2 never prints as 0.30000000000000004.
export function niceTicks(min, max, target = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) return [min];
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const rough = (hi - lo) / Math.max(1, target);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  const factor = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  const step = factor * magnitude;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + (factor === 2.5 ? 1 : 0));
  const first = Math.ceil(lo / step - 1e-9) * step;
  const ticks = [];
  for (let value = first; value <= hi + step * 1e-9; value += step) {
    ticks.push(Number(value.toFixed(decimals)));
  }
  return ticks;
}

// Linear map from [d0, d1] to [r0, r1]; a zero-width domain maps to the range's midpoint.
export function linearScale([d0, d1], [r0, r1]) {
  const span = d1 - d0;
  if (span === 0) return () => (r0 + r1) / 2;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}

export function formatNumber(value) {
  if (!Number.isFinite(value)) return "–";
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude >= 1e6 || magnitude < 1e-3)) return value.toExponential(2);
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 });
}
