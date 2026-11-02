import { THREE_TO_ONE } from './hgvs';

// Track colours. Magenta comes first because it stands out against every
// pLDDT colour in the 3D view; purple and blue are easy to lose there.
export const TRACK_COLORS = ['#f72585', '#38b000', '#ff9f1c', '#7b2cbf', '#2ec4b6', '#8d6e63'];

export function nextTrackColor(tracks) {
  const used = new Set(tracks.map((t) => t.color));
  return TRACK_COLORS.find((c) => !used.has(c)) ?? TRACK_COLORS[tracks.length % TRACK_COLORS.length];
}

/** Every residue position a track covers, deduplicated and sorted. */
export function trackPositions(track) {
  const positions = new Set();
  for (const item of track.items) {
    for (let p = item.from; p <= item.to; p++) positions.add(p);
  }
  return [...positions].sort((a, b) => a - b);
}

/**
 * Lookup tables for drawing visible tracks onto other views. Where tracks
 * overlap, the earlier track's colour wins.
 *   columns: position -> colour (any item touching that residue)
 *   cells:   "50K" -> colour (substitution items only)
 */
export function customMarks(tracks) {
  const columns = new Map();
  const cells = new Map();
  for (const track of tracks) {
    if (track.visible === false) continue;
    for (const item of track.items) {
      if (item.kind === 'substitution') {
        const key = `${item.from}${item.alt}`;
        if (!cells.has(key)) cells.set(key, track.color);
      }
      for (let p = item.from; p <= item.to; p++) {
        if (!columns.has(p)) columns.set(p, track.color);
      }
    }
  }
  return { columns, cells };
}

export function describeItem(item) {
  if (item.kind === 'range') return `${item.from}–${item.to}`;
  if (item.kind === 'substitution') return `${item.ref}${item.from}${item.alt}`;
  return String(item.from);
}

const ONE_TO_THREE = Object.fromEntries(
  Object.entries(THREE_TO_ONE).map(([three, one]) => [one, three[0] + three.slice(1).toLowerCase()]),
);

/**
 * A sample upload built from the loaded sequence, so it validates against any
 * protein: every accepted format, plus two deliberately bad lines that show
 * off the error reporting.
 */
export function exampleUpload(sequence) {
  const length = sequence.length;
  const at = (fraction) => Math.max(1, Math.min(length, Math.round(length * fraction)));
  const altFor = (ref) => (ref === 'P' ? 'G' : 'P');

  const p1 = at(0.12);
  const p2 = at(0.3);
  const p3 = at(0.72);
  const bad = at(0.2);
  const rangeFrom = at(0.5);
  const rangeTo = Math.min(length, rangeFrom + 30);
  const wrongRef = sequence[bad - 1] === 'A' ? 'G' : 'A';

  return [
    'position,label',
    `${sequence[p1 - 1]}${p1}${altFor(sequence[p1 - 1])},patient variant`,
    `${p2},active site (literature)`,
    `${rangeFrom}-${rangeTo},binding region`,
    `p.${ONE_TO_THREE[sequence[p3 - 1]]}${p3}${ONE_TO_THREE[altFor(sequence[p3 - 1])]},HGVS notation`,
    `${wrongRef}${bad}K,reference mismatch on purpose`,
    `${length + 10},out of range on purpose`,
  ].join('\n');
}
