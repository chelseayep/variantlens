import { useMemo } from 'react';
import { maxAlleleFrequency } from '../../lib/tracks';
import Track from './Track';

// Bar height on a log scale: 1e-6 or rarer is the minimum, 1 is full height.
const barHeight = (af) => Math.min(1, Math.max(0.05, (Math.log10(af) + 6) / 6));

/** Highest gnomAD allele frequency at each residue. */
export default function GnomadTrack({ variants, sequence, from, to }) {
  const entries = useMemo(() => maxAlleleFrequency(variants), [variants]);
  const byPosition = useMemo(() => new Map(entries.map((e) => [e.position, e.af])), [entries]);
  const tooltip = (p) =>
    byPosition.has(p) && `${sequence[p - 1]}${p} · max AF ${byPosition.get(p).toExponential(1)}`;

  return (
    <Track label="gnomAD AF" from={from} to={to} tooltip={tooltip}>
      {({ span }) => (
        <svg className="track-svg" viewBox={`0 0 ${span} 1`} preserveAspectRatio="none">
          {entries.map(({ position, af }) => {
            const h = barHeight(af);
            return (
              <rect key={position} className="track-af-bar" x={position - from} width={1} y={1 - h} height={h} />
            );
          })}
        </svg>
      )}
    </Track>
  );
}