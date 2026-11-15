import './styles.css';

export const SCORERS = [
  { id: 'esm2', label: 'ESM-2', hint: 'Protein language model, run live' },
  { id: 'alphamissense', label: 'AlphaMissense', hint: 'Precomputed by DeepMind' },
];

/**
 * Segmented control choosing which scorer the heatmap shows. Scorers in
 * `disabledIds` have no data for this protein and can't be picked.
 */
export default function ScorerToggle({ value, onChange, busy, disabledIds = [] }) {
  return (
    <div className="scorer-toggle" role="radiogroup" aria-label="Scorer">
      {SCORERS.map((scorer) => {
        const on = value === scorer.id;
        const disabled = disabledIds.includes(scorer.id);
        return (
          <button
            key={scorer.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            title={disabled ? 'Not available for this protein' : scorer.hint}
            className={on ? 'is-on' : undefined}
            onClick={() => onChange(scorer.id)}
          >
            {scorer.label}
            {on && busy && <span className="spinner scorer-spinner" aria-label="Scoring" />}
          </button>
        );
      })}
    </div>
  );
}
