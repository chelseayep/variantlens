import { Fragment, useEffect, useMemo, useRef } from 'react';
import { customMarks } from '../../lib/customTracks';
import {
  NO_SCORE_COLOR,
  SCORE_DOMAIN,
  alphaMissenseGradient,
  scoreColor,
} from '../../lib/colors';
import { useViewState } from '../../state/ViewState';
import './styles.css';

// Each scorer's colour function and the legend stops drawn from it.
const SCALES = {
  alphamissense: {
    color: alphaMissenseGradient,
    stops: [0, 0.25, 0.45, 0.564, 0.75, 1],
    labels: ['0 · likely benign', '1 · likely pathogenic'],
  },
  default: {
    color: scoreColor,
    stops: [SCORE_DOMAIN[0], SCORE_DOMAIN[0] / 2, 0, SCORE_DOMAIN[1] / 2, SCORE_DOMAIN[1]],
    labels: [`≤ ${SCORE_DOMAIN[0]} · less tolerated`, `${SCORE_DOMAIN[1]}+ · preferred`],
  },
};

/**
 * 20×L grid of substitution scores. `filter` (from useFilteredVariants) dims the
 * cells that fail the current filters.
 */
export default function Heatmap({ sequence, predictions, variantByKey, filter }) {
  const { selection: selected, setSelection, customTracks, visibleRange } = useViewState();
  const marks = useMemo(() => customMarks(customTracks), [customTracks]);
  const scrollRef = useRef(null);
  const length = sequence.length;
  const from = visibleRange?.from ?? 1;
  const to = visibleRange?.to ?? length;
  // 0-based indices into the full sequence, for the residues on screen.
  const visibleCols = useMemo(
    () => Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i),
    [from, to],
  );
  const rows = predictions.alphabet.split('');
  const scale = SCALES[predictions.model] ?? SCALES.default;
  const dimming = filter?.active;

  // A cell selects one substitution; a column header selects the whole residue.
  function handleClick(event) {
    const {position, alt} = event.target.dataset;
    if (!position) return;
    setSelection({position: Number(position), alt: alt ?? null});
  }

  // Bring the selected column into view, e.g. after a click in the 3D viewer.
  // Scrolls only the heatmap horizontally, never the page.
  const selectedPosition = selected?.position ?? null;
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || selectedPosition == null) return;
    const header = container.querySelector(`.heatmap-colhead[data-position="${selectedPosition}"]`);
    if (!header) return;
    const box = container.getBoundingClientRect();
    const cell = header.getBoundingClientRect();
    if (cell.left < box.left || cell.right > box.right) {
      container.scrollBy({
        left: cell.left - box.left - box.width / 2 + cell.width / 2,
        behavior: 'smooth',
      });
    }
  }, [selectedPosition]);

  return (
    <div>
      <div className="heatmap-scroll" ref={scrollRef}>
        <div
          className="heatmap"
          style={{ gridTemplateColumns: `16px repeat(${visibleCols.length}, 14px)` }}
          onClick={handleClick}
        >
          <div />
          {visibleCols.map((col) => (
            <div
              key={`h-${col}`}
              className={
                selectedPosition === col + 1
                  ? 'heatmap-colhead heatmap-colhead-selected'
                  : 'heatmap-colhead'
              }
              style={
                marks.columns.has(col + 1)
                  ? { boxShadow: `inset 0 -3px 0 ${marks.columns.get(col + 1)}` }
                  : undefined
              }
              title={`${sequence[col]}${col + 1}: click to select this residue`}
              data-position={col + 1}
            >
              {sequence[col]}
            </div>
          ))}
          {rows.map((mutant, row) => (
            <Fragment key={mutant}>
              <div className="heatmap-rowhead">{mutant}</div>
              {visibleCols.map((col) => {
                const score = predictions.scores[row][col];
                const position = col + 1;
                const key = `${position}${mutant}`;
                const inSelectedColumn = selectedPosition === position;
                const isSelected = inSelectedColumn && selected?.alt === mutant;
                const hasEvidence = variantByKey?.has(key);
                const dimmed =
                  dimming && sequence[col] !== mutant && !filter.passes[row * length + col];
                const trackColor = isSelected ? null : marks.cells.get(key);

                const className = [
                  'heatmap-cell',
                  inSelectedColumn ? 'heatmap-col-selected' : '',
                  isSelected ? 'heatmap-cell-selected' : '',
                  hasEvidence ? 'heatmap-cell-known' : '',
                  dimmed ? 'heatmap-cell-dimmed' : '',
                ].filter(Boolean).join(' ');
                return (
                  <div
                    key={`${mutant}-${col}`}
                    className={className}
                    style={{
                      background: score == null ? NO_SCORE_COLOR : scale.color(score),
                      ...(trackColor && {
                        outline: `2px solid ${trackColor}`,
                        outlineOffset: '-2px',
                        zIndex: 1,
                        position: 'relative',
                      }),
                    }}
                    title={`${sequence[col]}${col + 1}${mutant}  ${score == null ? 'wild type' : score.toFixed(2)}`}
                    data-position={col + 1}
                    data-alt={mutant}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="heatmap-legend" aria-hidden="true">
        <span>{scale.labels[0]}</span>
        <span
          className="heatmap-legend-bar"
          style={{
            background: `linear-gradient(90deg, ${scale.stops.map((s) => scale.color(s)).join(', ')})`,
          }}
        />
        <span>{scale.labels[1]}</span>
        <span className="heatmap-legend-known">Outlined: ClinVar or gnomAD record</span>
      </div>
    </div>
  );
}
