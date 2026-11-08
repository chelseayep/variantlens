import { SCORERS } from '../ScorerToggle/ScorerToggle';
import { COLOR_MODES } from '../../lib/residueColoring';
import { DEFAULT_FILTERS } from '../../lib/filters';

/** Short labels for what a view holds, e.g. ["ESM-2", "E300P", "2 filters"]. */
export function describeView(view, sequence) {
  const parts = [SCORERS.find((s) => s.id === view.model)?.label ?? view.model];

  if (view.selection) {
    const { position, alt } = view.selection;
    const ref = sequence?.[position - 1] ?? '';
    parts.push(alt ? `${ref}${position}${alt}` : `residue ${ref}${position}`);
  }

  const changed = Object.entries(view.filters ?? {}).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(DEFAULT_FILTERS[key]),
  ).length;
  if (changed) parts.push(`${changed} filter${changed === 1 ? '' : 's'}`);

  const color = COLOR_MODES.find((m) => m.id === view.colorMode);
  if (color && view.colorMode !== 'mean') parts.push(`3D: ${color.label}`);

  return parts;
}
