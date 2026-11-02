import { useEffect, useMemo, useRef, useState } from 'react';
import { CLINVAR_CLASSES, clinvarClass, clinvarColor } from '../../lib/colors';
import { spearman } from '../../lib/stats';
import { useViewState } from '../../state/ViewState';
import './styles.css';

const HEIGHT = 360;
const MARGIN = { top: 12, right: 16, bottom: 40, left: 52 };
const HIT_RADIUS = 7;

// Where the two scorers disagree: ESM-2 says damaging but AlphaMissense says
// likely benign, or ESM-2 says tolerated but AlphaMissense says likely pathogenic.
const ESM_DAMAGING = -7.5;
const ESM_TOLERATED = -3;
const AM_BENIGN = 0.34;
const AM_PATHOGENIC = 0.564;

function disagrees(x, y) {
  return (x <= ESM_DAMAGING && y < AM_BENIGN) || (x >= ESM_TOLERATED && y >= AM_PATHOGENIC);
}

/**
 * Scatter plot of ESM-2 (x) against AlphaMissense (y), one dot per substitution,
 * coloured by ClinVar class. Clicking a dot selects that substitution everywhere.
 */
export default function ScoreComparison({ esm2, alphaMissense, sequence, variantByKey, filter }) {
  const { selection, setSelection } = useViewState();
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState(null);

  // One record per non-wild-type substitution; ClinVar-annotated ones last so
  // they are drawn on top of the unannotated cloud.
  const points = useMemo(() => {
    const plain = [];
    const annotated = [];
    const { alphabet } = esm2;
    for (let row = 0; row < alphabet.length; row++) {
      for (let col = 0; col < sequence.length; col++) {
        const alt = alphabet[row];
        const y = alphaMissense.scores[row][col];
        if (sequence[col] === alt || y == null) continue;
        const variant = variantByKey.get(`${col + 1}${alt}`);
        const point = {
          x: esm2.scores[row][col],
          y,
          row,
          col,
          position: col + 1,
          alt,
          label: `${sequence[col]}${col + 1}${alt}`,
          classification: variant?.classification ?? null,
          color: clinvarColor(variant?.classification),
        };
        (point.color ? annotated : plain).push(point);
      }
    }
    return [...plain, ...annotated];
  }, [esm2, alphaMissense, sequence, variantByKey]);

  const stats = useMemo(() => {
    const rho = spearman(
      points.map((p) => p.x),
      points.map((p) => p.y),
    );
    const disagreeing = points.reduce((n, p) => n + (disagrees(p.x, p.y) ? 1 : 0), 0);
    const byClass = Object.fromEntries(CLINVAR_CLASSES.map((c) => [c.id, 0]));
    for (const p of points) {
      const id = clinvarClass(p.classification);
      if (id) byClass[id]++;
    }
    return { rho, disagreeing, byClass };
  }, [points]);

  const scales = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of points) {
      if (p.x < lo) lo = p.x;
      if (p.x > hi) hi = p.x;
    }
    const xMin = Math.floor(Math.min(lo, ESM_DAMAGING - 1));
    const xMax = Math.ceil(Math.max(hi, 1));
    const plotW = width - MARGIN.left - MARGIN.right;
    const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
    return {
      xMin,
      xMax,
      x: (v) => MARGIN.left + ((v - xMin) / (xMax - xMin)) * plotW,
      y: (v) => MARGIN.top + (1 - v) * plotH,
      plotW,
      plotH,
    };
  }, [points, width]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(320, entry.contentRect.width)));
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = HEIGHT * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, HEIGHT);

    const { x, y, xMin, xMax, plotW, plotH } = scales;

    // Disagreement regions.
    ctx.fillStyle = 'rgba(239, 138, 23, 0.09)';
    ctx.fillRect(x(xMin), y(AM_BENIGN), x(ESM_DAMAGING) - x(xMin), y(0) - y(AM_BENIGN));
    ctx.fillRect(x(ESM_TOLERATED), y(1), x(xMax) - x(ESM_TOLERATED), y(AM_PATHOGENIC) - y(1));

    // Grid, ticks and threshold lines.
    ctx.font = '11px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#5a6b64';
    ctx.strokeStyle = '#e3e8e5';
    ctx.lineWidth = 1;
    const xStep = xMax - xMin > 12 ? 4 : 2;
    ctx.textAlign = 'center';
    for (let v = Math.ceil(xMin / xStep) * xStep; v <= xMax; v += xStep) {
      ctx.beginPath();
      ctx.moveTo(x(v), MARGIN.top);
      ctx.lineTo(x(v), MARGIN.top + plotH);
      ctx.stroke();
      ctx.fillText(String(v), x(v), MARGIN.top + plotH + 16);
    }
    ctx.textAlign = 'right';
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      ctx.moveTo(MARGIN.left, y(v));
      ctx.lineTo(MARGIN.left + plotW, y(v));
      ctx.stroke();
      ctx.fillText(v.toFixed(2), MARGIN.left - 8, y(v) + 4);
    }
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#a9b5b0';
    for (const v of [ESM_DAMAGING, ESM_TOLERATED]) {
      ctx.beginPath();
      ctx.moveTo(x(v), MARGIN.top);
      ctx.lineTo(x(v), MARGIN.top + plotH);
      ctx.stroke();
    }
    for (const v of [AM_BENIGN, AM_PATHOGENIC]) {
      ctx.beginPath();
      ctx.moveTo(MARGIN.left, y(v));
      ctx.lineTo(MARGIN.left + plotW, y(v));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Axis titles.
    ctx.fillStyle = '#15201c';
    ctx.textAlign = 'center';
    ctx.fillText('ESM-2 score (log-likelihood ratio)  ← more damaging', MARGIN.left + plotW / 2, HEIGHT - 6);
    ctx.save();
    ctx.translate(13, MARGIN.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('AlphaMissense pathogenicity', 0, 0);
    ctx.restore();

    // Points.
    const length = sequence.length;
    for (const p of points) {
      const passes = !filter?.active || filter.passes[p.row * length + p.col];
      ctx.globalAlpha = passes ? (p.color ? 0.95 : 0.35) : 0.06;
      ctx.fillStyle = p.color ?? '#a9b4af';
      ctx.beginPath();
      ctx.arc(x(p.x), y(p.y), p.color ? 3 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Selected substitution.
    if (selection?.alt) {
      const p = points.find((q) => q.position === selection.position && q.alt === selection.alt);
      if (p) {
        ctx.strokeStyle = '#15201c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x(p.x), y(p.y), 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }, [points, scales, width, selection, filter, sequence.length]);

  function nearest(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    let best = null;
    let bestDist = HIT_RADIUS * HIT_RADIUS;
    for (const p of points) {
      const dx = scales.x(p.x) - mx;
      const dy = scales.y(p.y) - my;
      const d = dx * dx + dy * dy;
      if (d <= bestDist) {
        best = p;
        bestDist = d;
      }
    }
    return best ? { point: best, left: scales.x(best.x), top: scales.y(best.y) } : null;
  }

  return (
    <div className="score-comparison">
      <div className="score-comparison-stats">
        <div>
          <span className="stat-value">{stats.rho == null ? '—' : stats.rho.toFixed(2)}</span>
          <span className="stat-label">Spearman ρ</span>
        </div>
        <div>
          <span className="stat-value">{stats.disagreeing.toLocaleString()}</span>
          <span className="stat-label">substitutions disagree (shaded)</span>
        </div>
        <div>
          <span className="stat-value">{points.length.toLocaleString()}</span>
          <span className="stat-label">substitutions plotted</span>
        </div>
      </div>

      <div className="score-comparison-plot" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          style={{ width: `${width}px`, height: `${HEIGHT}px` }}
          role="img"
          aria-label={`Scatter plot of ESM-2 against AlphaMissense scores for ${points.length} substitutions`}
          onMouseMove={(e) => setHover(nearest(e))}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const hit = nearest(e);
            if (hit) setSelection({ position: hit.point.position, alt: hit.point.alt });
          }}
          className={hover ? 'is-pointing' : undefined}
        />
        {hover && (
          <div className="score-comparison-tooltip" style={{ left: hover.left, top: hover.top }}>
            <strong>{hover.point.label}</strong>
            <span>ESM-2 {hover.point.x.toFixed(2)}</span>
            <span>AlphaMissense {hover.point.y.toFixed(2)}</span>
            {hover.point.classification && <span>{hover.point.classification}</span>}
          </div>
        )}
      </div>

      <ul className="score-comparison-legend">
        {CLINVAR_CLASSES.map((c) => (
          <li key={c.id}>
            <span className="legend-dot" style={{ background: c.color }} />
            {c.label} <span className="legend-count">{stats.byClass[c.id]}</span>
          </li>
        ))}
        <li>
          <span className="legend-dot legend-dot-plain" />
          No ClinVar record
        </li>
      </ul>
    </div>
  );
}
