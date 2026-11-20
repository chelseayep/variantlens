import { useMemo } from 'react';
import { bandRuns } from '../../lib/tracks';
import Track from './Track';

/** AlphaFold confidence per residue in the standard pLDDT colour bands. */
export default function PlddtTrack({ plddt, sequence, from, to }) {
  const runs = useMemo(() => bandRuns(plddt), [plddt]);
  const tooltip = (p) =>
    plddt[p - 1] != null && `${sequence[p - 1]}${p} · pLDDT ${plddt[p - 1].toFixed(1)}`;

  return (
    <Track label="pLDDT" from={from} to={to} tooltip={tooltip}>
      {({ span }) => (
        <svg className="track-svg" viewBox={`0 0 ${span} 1`} preserveAspectRatio="none">
          {runs.map((r) => (
            <rect key={r.from} x={r.from - from} width={r.to - r.from + 1} y={0} height={1} fill={r.color} />
          ))}
        </svg>
      )}
    </Track>
  );
}