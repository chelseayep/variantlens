import { Fragment, useEffect, useRef } from 'react';
import { scoreColor } from '../../lib/colors';
import { useViewState } from '../../state/ViewState';
import './styles.css';

export default function Heatmap({ sequence, predictions, variantByKey }) {
  const { selection: selected, setSelection } = useViewState();
  const scrollRef = useRef(null);
  const columns = sequence.length;
  const rows = predictions.alphabet.split('');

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
    <div className="heatmap-scroll" ref={scrollRef}>
      <div
        className="heatmap"
        style={{ gridTemplateColumns: `16px repeat(${columns}, 14px)` }}
        onClick={handleClick}
      >
        <div />
        {sequence.split('').map((aa, col) => (
          <div
            key={`h-${col}`}
            className={
              selectedPosition === col + 1
                ? 'heatmap-colhead heatmap-colhead-selected'
                : 'heatmap-colhead'
            }
            title={`${aa}${col + 1}: click to select this residue`}
            data-position={col + 1}
          >
            {aa}
          </div>
        ))}
        {rows.map((mutant, row) => (
          <Fragment key={mutant}>
            <div className="heatmap-rowhead">{mutant}</div>
            {predictions.scores[row].map((score, col) => {
              const position = col + 1;
              const key = `${position}${mutant}`;
              const inSelectedColumn = selectedPosition === position;
              const isSelected = inSelectedColumn && selected?.alt === mutant;
              const hasEvidence = variantByKey?.has(key);

              const className = [
                'heatmap-cell',
                inSelectedColumn ? 'heatmap-col-selected' : '',
                isSelected ? 'heatmap-cell-selected' : '',
                hasEvidence ? 'heatmap-cell-known' : '',
              ].filter(Boolean).join(' ');
              return (
                <div
                  key={`${mutant}-${col}`}
                  className={className}
                  style={{ background: scoreColor(score) }}
                  title={`${sequence[col]}${col + 1}${mutant}  ${score}`}
                  data-position={col + 1}
                  data-alt={mutant}
                />
              );  
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
