import './styles.css';

export const SCORERS = [
  { id: 'esm2', label: 'ESM-2', hint: 'Protein language model, run live' },
  { id: 'blosum62', label: 'BLOSUM62', hint: 'Substitution matrix baseline' },
  { id: 'alphamissense', label: 'AlphaMissense', hint: 'Precomputed by DeepMind', placeholder: true },
];

/** Segmented control choosing which scorer the heatmap shows. */
export default function ScorerToggle({ value, onChange, busy }) {
  return (
    <div className="scorer-toggle" role="radiogroup" aria-label="Scorer">
      {SCORERS.map((scorer) => {
        const on = value === scorer.id;
        return (
          <button
            key={scorer.id}
            type="button"
            role="radio"
            aria-checked={on}
            title={scorer.hint}
            className={on ? 'is-on' : undefined}
            onClick={() => onChange(scorer.id)}
          >
            {scorer.label}
            {scorer.placeholder && <span className="scorer-tag">demo</span>}
            {on && busy && <span className="spinner scorer-spinner" aria-label="Scoring" />}
          </button>
        );
      })}
    </div>
  );
}
