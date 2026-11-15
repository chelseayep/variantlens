import { useMemo } from 'react';
import RangeSlider from './RangeSlider';
import { CLINVAR_CLASSES } from '../../lib/colors';
import { DATA_SOURCES, DEFAULT_FILTERS, SCORE_BANDS, withDefaults } from '../../lib/filters';
import { useViewState } from '../../state/ViewState';
import './styles.css';

const SCORE_STEP = { esm2: 0.1, alphamissense: 0.01 };

function formatFrequency(exponent) {
  if (exponent >= 0) return '1';
  return `1e${exponent % 1 === 0 ? exponent : exponent.toFixed(1)}`;
}

// Lowest and highest non-wild-type score in the matrix, rounded outwards.
function scoreDomain(matrix, sequence) {
  let lo = Infinity;
  let hi = -Infinity;
  matrix.scores.forEach((row, r) =>
    row.forEach((score, col) => {
      if (score == null || sequence[col] === matrix.alphabet[r]) return;
      if (score < lo) lo = score;
      if (score > hi) hi = score;
    }),
  );
  if (matrix.model === 'alphamissense') return [0, 1];
  return lo <= hi ? [Math.floor(lo), Math.ceil(hi)] : [0, 0];
}

/**
 * Filter controls. Every filter applies to all views at once; the matching is
 * done by useFilteredVariants, so this component only edits filter values.
 */
export default function Filters({
  matrix,
  sequence,
  result,
  alphaMissenseAvailable,
  alphaMissenseUnavailable,
}) {
  const { filters: stored, setFilters, resetFilters } = useViewState();
  const filters = withDefaults(stored);
  const model = matrix.model;
  const [domainLo, domainHi] = useMemo(() => scoreDomain(matrix, sequence), [matrix, sequence]);
  const scoreValue = filters.scoreRange ?? [domainLo, domainHi];
  const bands = SCORE_BANDS[model] ?? [];

  function setScoreRange([lo, hi]) {
    const full = lo <= domainLo && hi >= domainHi;
    setFilters({ scoreRange: full ? null : [lo, hi] });
  }

  function applyBand(band) {
    const range = [Math.max(band.range[0], domainLo), Math.min(band.range[1], domainHi)];
    const alreadyOn = filters.scoreRange?.[0] === range[0] && filters.scoreRange?.[1] === range[1];
    setFilters({ scoreRange: alreadyOn ? null : range });
  }

  function toggleClass(id) {
    const next = filters.clinvarClasses.includes(id)
      ? filters.clinvarClasses.filter((c) => c !== id)
      : [...filters.clinvarClasses, id];
    setFilters({ clinvarClasses: next });
  }

  return (
    <section className="panel filters" aria-label="Filters">
      <div className="filters-head">
        <div className="panel-heading">
          <h2>Filters</h2>
          <p>Narrow every view at once. Substitutions that fail are dimmed.</p>
        </div>
        <div className="filters-summary">
          <span className={result.active ? 'filters-badge is-active' : 'filters-badge'}>
            <strong>{result.passCount.toLocaleString()}</strong> of{' '}
            {result.total.toLocaleString()} substitutions
          </span>
          <button
            type="button"
            className="filters-reset"
            onClick={resetFilters}
            disabled={!result.active}
          >
            Reset filters
          </button>
        </div>
      </div>

      <div className="filters-grid">
        <div className="filter-group">
          <RangeSlider
            label="Predicted score"
            min={domainLo}
            max={domainHi}
            step={SCORE_STEP[model] ?? 0.1}
            value={scoreValue}
            onChange={setScoreRange}
            format={(v) => (model === 'alphamissense' ? v.toFixed(2) : v.toFixed(1))}
          />
          {bands.length > 0 && (
            <div className="filter-chips" role="group" aria-label="Score presets">
              {bands.map((band) => {
                const range = [Math.max(band.range[0], domainLo), Math.min(band.range[1], domainHi)];
                const on = filters.scoreRange?.[0] === range[0] && filters.scoreRange?.[1] === range[1];
                return (
                  <button
                    key={band.id}
                    type="button"
                    className={on ? 'filter-chip is-on' : 'filter-chip'}
                    aria-pressed={on}
                    onClick={() => applyBand(band)}
                  >
                    {band.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="filter-group">
          <RangeSlider
            label="AlphaMissense pathogenicity"
            min={0}
            max={1}
            step={0.01}
            value={filters.alphaMissenseRange}
            onChange={(range) => setFilters({ alphaMissenseRange: range })}
            format={(v) => v.toFixed(2)}
            disabled={!alphaMissenseAvailable}
          />
          {!alphaMissenseAvailable && (
            <p className="filter-note">
              {alphaMissenseUnavailable ? 'Not available for this protein.' : 'Loading…'}
            </p>
          )}
        </div>

        <div className="filter-group">
          <RangeSlider
            label="gnomAD allele frequency"
            min={DEFAULT_FILTERS.afExponentRange[0]}
            max={DEFAULT_FILTERS.afExponentRange[1]}
            step={0.5}
            value={filters.afExponentRange}
            onChange={(range) => setFilters({ afExponentRange: range })}
            format={formatFrequency}
          />
          <p className="filter-note">Log scale. Narrowing it hides substitutions without gnomAD data.</p>
        </div>

        <fieldset className="filter-group">
          <legend>Data source</legend>
          <div className="filter-segmented" role="radiogroup" aria-label="Data source">
            {DATA_SOURCES.map((source) => (
              <button
                key={source.id}
                type="button"
                role="radio"
                aria-checked={filters.source === source.id}
                className={filters.source === source.id ? 'is-on' : undefined}
                onClick={() => setFilters({ source: source.id })}
              >
                {source.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="filter-group">
          <legend>ClinVar classification</legend>
          <div className="filter-checks">
            {CLINVAR_CLASSES.map((c) => (
              <label key={c.id} className="filter-check">
                <input
                  type="checkbox"
                  checked={filters.clinvarClasses.includes(c.id)}
                  onChange={() => toggleClass(c.id)}
                />
                <span className="filter-swatch" style={{ background: c.color }} aria-hidden="true" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="filter-group">
          <legend>Minimum ClinVar review</legend>
          <div className="filter-stars" role="radiogroup" aria-label="Minimum review stars">
            {[0, 1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={filters.minStars === n}
                aria-label={n === 0 ? 'Any review status' : `At least ${n} stars`}
                className={n > 0 && n <= filters.minStars ? 'is-on' : undefined}
                onClick={() => setFilters({ minStars: n })}
              >
                {n === 0 ? 'Any' : '★'}
              </button>
            ))}
          </div>
          <p className="filter-note">
            {filters.minStars === 0
              ? 'No review requirement.'
              : `${filters.minStars}+ stars: only substitutions with a ClinVar record.`}
          </p>
        </fieldset>
      </div>
    </section>
  );
}
