import { Fragment } from 'react';
import './styles.css';

function colorFor(score) {
  const t = Math.max(-4, Math.min(4, score)) / 4;
  if (t < 0) {
    const channel = Math.round(255 * (1 + t));
    return `rgb(255, ${channel}, ${channel})`;
  }
  const channel = Math.round(255 * (1 - t));
  return `rgb(${channel}, ${channel}, 255)`;
}

export default function Heatmap({ sequence, predictions }) {
  const columns = sequence.length;
  const rows = predictions.alphabet.split('');

  return (
    <div className="heatmap-scroll">
      <div
        className="heatmap"
        style={{ gridTemplateColumns: `16px repeat(${columns}, 14px)` }}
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
            {predictions.scores[row].map((score, col) => (
              <div
                key={`${mutant}-${col}`}
                className="heatmap-cell"
                style={{ background: colorFor(score) }}
                title={`${sequence[col]}${col + 1}${mutant}  ${score}`}
              />
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
