// Collapses a 20×L score matrix into one colour per residue for the 3D view.
import { NO_SCORE_COLOR, SCORE_DOMAIN, scoreColor, SENSITIVITY_GRADIENT, sensitivityColor } from './colors';

// How to read each scorer. `tolerant` and `intolerant` are where the colour
// scale starts and ends, picked from the spread of per-residue values on real
// proteins (OPTN, BRCA1) so most residues don't land in the same colour.
export const SCORER_SCALES = {
  esm2: {
    label: 'ESM-2',
    unit: 'log-likelihood ratio',
    isDamaging: (s) => s < -7.5,
    damagingLabel: 'score < −7.5',
    worst: (values) => Math.min(...values),
    mean: { tolerant: -2, intolerant: -11 },
    worstRange: { tolerant: -4, intolerant: -16 },
  },
  alphamissense: {
    label: 'AlphaMissense',
    unit: 'pathogenicity',
    isDamaging: (s) => s >= 0.564,
    damagingLabel: 'pathogenicity ≥ 0.564',
    worst: (values) => Math.max(...values),
    mean: { tolerant: 0, intolerant: 1 },
    worstRange: { tolerant: 0, intolerant: 1 },
  },
};

export const COLOR_MODES = [
  { id: 'plddt', label: 'pLDDT (model confidence)' },
  { id: 'mean', label: 'Mean of 19 substitutions' },
  { id: 'worst', label: 'Worst substitution' },
  { id: 'fraction', label: 'Fraction likely damaging' },
  { id: 'alt', label: 'Substitution to selected residue' },
];

const rgbToHex = (css) =>
  css.startsWith('#')
    ? css
    : `#${css
        .match(/\d+/g)
        .map((c) => Number(c).toString(16).padStart(2, '0'))
        .join('')}`;

const position01 = (value, { tolerant, intolerant }) => (value - tolerant) / (intolerant - tolerant);

const format = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1)).replace('-', '−');

// Diverging score legend, matching the heatmap's scoreColor.
function scoreGradient() {
  const [min, max] = SCORE_DOMAIN;
  const zero = ((0 - min) / (max - min)) * 100;
  return `linear-gradient(to right, ${scoreColor(min)} 0%, ${scoreColor(0)} ${zero}%, ${scoreColor(max)} 100%)`;
}

/**
 * Colours for the structure, or null to keep pLDDT.
 * Returns { colors, legend } where colors[position] is a hex string (1-based,
 * like label_seq_id) and legend describes the scale for the UI.
 */
export function residueColoring({ matrix, sequence, mode, alt }) {
  if (!matrix || mode === 'plddt') return null;
  const scale = SCORER_SCALES[matrix.model];
  if (!scale) return null;

  const alphabet = [...matrix.alphabet];
  const unscored = new Set(matrix.unscoredPositions ?? []);
  const colors = new Array(sequence.length + 1).fill(null);

  if (mode === 'alt') {
    const row = alphabet.indexOf(alt);
    if (row < 0) return null;
    for (let position = 1; position <= sequence.length; position++) {
      const wildType = sequence[position - 1] === alt;
      const score = matrix.scores[row][position - 1];
      colors[position] =
        wildType || unscored.has(position) || score == null ? NO_SCORE_COLOR : rgbToHex(scoreColor(score));
    }
    return {
      colors,
      legend: {
        title: `${scale.label} score for mutating each residue to ${alt}`,
        gradient: scoreGradient(),
        low: `${format(SCORE_DOMAIN[0])} damaging`,
        high: `${format(SCORE_DOMAIN[1])} preferred`,
        note: `Grey: residue is already ${alt}.`,
      },
    };
  }

  for (let position = 1; position <= sequence.length; position++) {
    if (unscored.has(position)) {
      colors[position] = NO_SCORE_COLOR;
      continue;
    }
    const values = [];
    alphabet.forEach((aa, row) => {
      const score = matrix.scores[row][position - 1];
      if (aa !== sequence[position - 1] && score != null) values.push(score);
    });
    if (!values.length) {
      colors[position] = NO_SCORE_COLOR;
      continue;
    }

    let t;
    if (mode === 'mean') {
      t = position01(values.reduce((sum, v) => sum + v, 0) / values.length, scale.mean);
    } else if (mode === 'worst') {
      t = position01(scale.worst(values), scale.worstRange);
    } else {
      t = values.filter(scale.isDamaging).length / values.length;
    }
    colors[position] = sensitivityColor(t);
  }

  const ranges = { mean: scale.mean, worst: scale.worstRange };
  const legend =
    mode === 'fraction'
      ? {
          title: `Share of the 19 substitutions ${scale.label} calls damaging (${scale.damagingLabel})`,
          low: '0%',
          high: '100%',
        }
      : {
          title:
            mode === 'mean'
              ? `Mean ${scale.label} score of the 19 substitutions`
              : `Most damaging ${scale.label} substitution`,
          low: `${format(ranges[mode].tolerant)} tolerant`,
          high: `${format(ranges[mode].intolerant)} intolerant`,
        };

  return { colors, legend: { ...legend, gradient: SENSITIVITY_GRADIENT } };
}
