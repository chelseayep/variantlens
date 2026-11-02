/**
 * Dual-handle range slider, used for every numeric filter.
 *
 * Two native range inputs stacked on one track: the browser handles dragging,
 * keyboard arrows and screen-reader announcements, and only the thumbs take
 * pointer events so either handle can be grabbed.
 */
export default function RangeSlider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  format = String,
  disabled = false,
}) {
  const [lo, hi] = value;
  const span = max - min || 1;
  const percent = (v) => ((v - min) / span) * 100;
  // When both handles sit at the top end, the low one must be on top to stay draggable.
  const lowOnTop = lo > max - span * 0.05;

  return (
    <div className={disabled ? 'range-slider is-disabled' : 'range-slider'}>
      <div className="range-slider-head">
        <span className="range-slider-label">{label}</span>
        <span className="range-slider-values">
          {format(lo)} – {format(hi)}
        </span>
      </div>
      <div className="range-slider-track">
        <div
          className="range-slider-fill"
          style={{ left: `${percent(lo)}%`, right: `${100 - percent(hi)}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={lo}
          disabled={disabled}
          aria-label={`${label}, minimum`}
          aria-valuetext={format(lo)}
          style={{ zIndex: lowOnTop ? 4 : 3 }}
          onChange={(e) => onChange([Math.min(Number(e.target.value), hi), hi])}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={hi}
          disabled={disabled}
          aria-label={`${label}, maximum`}
          aria-valuetext={format(hi)}
          style={{ zIndex: 3 }}
          onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo)])}
        />
      </div>
      <div className="range-slider-scale" aria-hidden="true">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  );
}
