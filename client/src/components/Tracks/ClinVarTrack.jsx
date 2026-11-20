import { useMemo } from 'react';
import { CLINVAR_CLASSES } from '../../lib/colors';
import { clinvarByPosition } from '../../lib/tracks';
import Track from './Track';

const CLASS_BY_ID = Object.fromEntries(CLINVAR_CLASSES.map((c) => [c.id, c]));

/** One lollipop per residue with ClinVar records, coloured by its most severe class. */
export default function ClinVarTrack({ variants, sequence, from, to }) {
  const entries = useMemo(() => clinvarByPosition(variants), [variants]);
  const byPosition = useMemo(() => new Map(entries.map((e) => [e.position, e])), [entries]);
  const tooltip = (p) => {
    const e = byPosition.get(p);
    return (
      e &&
      `${sequence[p - 1]}${p} · ${e.count} record${e.count === 1 ? '' : 's'} · ${CLASS_BY_ID[e.classId].label}`
    );
  };

  return (
    <Track label="ClinVar" from={from} to={to} height={32} tooltip={tooltip}>
      {({ x }) =>
        entries
          .filter((e) => e.position >= from && e.position <= to)
          .map((e) => (
            <div
              key={e.position}
              className="track-lollipop"
              style={{
                left: `${x(e.position + 0.5)}%`,
                height: `${Math.min(1, Math.log2(e.count + 1) / 4) * 100}%`,
                '--lollipop-color': CLASS_BY_ID[e.classId].color,
              }}
            />
          ))
      }
    </Track>
  );
}