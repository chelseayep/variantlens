import { Fragment } from 'react';
import { scoreColor } from '../../lib/colors';
import { useViewState } from '../../state/ViewState';
import './styles.css';

export default function Heatmap({ sequence, predictions, variantByKey }) {
  const { selection: selected, setSelection } = useViewState();
  const columns = sequence.length;
  const rows = predictions.alphabet.split('');

  function handleClick(event) {
    const {position, alt} = event.target.dataset;
    if (!position || !alt) return;
    setSelection({position: Number(position), alt});
  }

  return (
    <div className="heatmap-scroll">
      <div
        className="heatmap"
        style={{ gridTemplateColumns: `16px repeat(${columns}, 14px)` }}
        onClick={handleClick}
      >
        <div />
        {sequence.split('').map((aa, col) => (
          <div key={`h-${col}`} className="heatmap-colhead" title={`residue ${col + 1}`}>
            {aa}
          </div>
        ))}
        {rows.map((mutant, row) => (
          <Fragment key={mutant}>
            <div className="heatmap-rowhead">{mutant}</div>
            {predictions.scores[row].map((score, col) => {
              const position = col + 1;
              const key = `${position}${mutant}`;
              const isSelected = selected?.position === position && selected?.alt === mutant;
              const hasEvidence = variantByKey?.has(key);

              const className = [
                'heatmap-cell',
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
