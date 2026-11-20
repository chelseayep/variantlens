// Arithmetic for the visible range: { from, to }, 1-based and inclusive.
// Every function keeps the range inside 1…length and at least MIN_SPAN wide.

const MIN_SPAN = 10;
const TICK_STEPS = [10, 20, 50, 100, 200, 250, 500, 1000];

const clamp = (value, lo, hi) => Math.min(Math.max(value, lo), hi);
const minSpan = (length) => Math.min(MIN_SPAN, length);

/** Ruler positions: 1, round steps, and the last residue. */
export function rulerTicks(length) {
  const step = TICK_STEPS.find((s) => s >= length / 8) ?? 1000;
  const ticks = [1];
  for (let p = step; p < length - step / 3; p += step) ticks.push(p);
  ticks.push(length);
  return ticks;
}

/**
 * `start` after dragging part of it by `delta` residues. `kind` is 'from' or
 * 'to' for an edge, 'window' to pan the whole range.
 */
export function moveRange(kind, start, delta, length) {
  if (kind === 'from') {
    return { from: clamp(Math.round(start.from + delta), 1, start.to - minSpan(length) + 1), to: start.to };
  }
  if (kind === 'to') {
    return { from: start.from, to: clamp(Math.round(start.to + delta), start.from + minSpan(length) - 1, length) };
  }
  const shift = clamp(Math.round(delta), 1 - start.from, length - start.to);
  return { from: start.from + shift, to: start.to + shift };
}

/** Same width, centred on `position` as far as the ends allow. */
export function centerRange(range, position, length) {
  const span = range.to - range.from + 1;
  const from = clamp(Math.round(position - span / 2), 1, length - span + 1);
  return { from, to: from + span - 1 };
}

/** Scaled by `factor` (< 1 zooms in), keeping `anchor` under the cursor. */
export function zoomRange(range, anchor, factor, length) {
  const span = range.to - range.from + 1;
  const next = clamp(Math.round(span * factor), minSpan(length), length);
  const from = clamp(Math.round(anchor - (anchor - range.from) * (next / span)), 1, length - next + 1);
  return { from, to: from + next - 1 };
}

/** Residue in an element that shows from…to across its width. */
export function positionAtClientX(clientX, box, from, to) {
  const span = to - from + 1;
  return clamp(from + Math.floor(((clientX - box.left) / box.width) * span), from, to);
}