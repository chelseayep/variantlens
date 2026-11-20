import { useMemo } from 'react';
import { SCORER_SCALES } from '../../lib/residueColoring';
import { meanSensitivity } from '../../lib/tracks';
import Track from './Track';
/**
 * Mean score of the 19 substitutions per residue; higher is less tolerated.
 * Renders nothing for scorers without a scale (BLOSUM62).
 */
export default function ScoreTrack({ predictions, sequence, from, to }) {
  const values = useMemo(() => meanSensitivity(predictions, sequence), [predictions, sequence]);
  // Runs of scored residues; the line breaks at unscored ones.
  const segments = useMemo(() => {
    const runs = [];
    let current = [];
    (values ?? []).forEach((t, i) => {
      if (t == null) {
        if (current.length) runs.push(current);
        current = [];
      } else {
        current.push([i + 1, t]);
      }
    });
    if (current.length) runs.push(current);
    return runs;
  }, [values]);

  if (!values) return null;
  const tooltip = (p) =>
    values[p - 1] != null &&
    `${sequence[p - 1]}${p} · intolerance ${values[p - 1].toFixed(2)} (0 tolerant, 1 intolerant)`;

  return (
    <Track label={`Mean ${SCORER_SCALES[predictions.model].label}`} from={from} to={to} height={32} tooltip={tooltip}>
      {({ span }) => (
        <svg className="track-svg" viewBox={`0 0 ${span} 1`} preserveAspectRatio="none">
          {segments.map((run) => (
            <polyline
              key={run[0][0]}
              className="track-score-line"
              vectorEffect="non-scaling-stroke"
              points={run.map(([p, t]) => `${p - from + 0.5},${1 - t}`).join(' ')}
            />
          ))}
        </svg>
      )}
    </Track>
  );
}