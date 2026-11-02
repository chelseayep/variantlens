import { CLINVAR_CLASSES, clinvarClass } from './colors';

// Filter values as stored in view state. The stored object only holds what the
// user changed; read it through withDefaults().
export const DEFAULT_FILTERS = {
  // [lo, hi] in the units of the scorer on screen; null means no limit.
  scoreRange: null,
  alphaMissenseRange: [0, 1],
  // 'all' | 'clinvar' | 'gnomad' | 'both' | 'none' (prediction only)
  source: 'all',
  clinvarClasses: CLINVAR_CLASSES.map((c) => c.id),
  minStars: 0,
  // log10 of the gnomAD allele frequency.
  afExponentRange: [-6, 0],
};

export function withDefaults(filters) {
  return { ...DEFAULT_FILTERS, ...filters };
}

export const DATA_SOURCES = [
  { id: 'all', label: 'All' },
  { id: 'clinvar', label: 'ClinVar' },
  { id: 'gnomad', label: 'gnomAD' },
  { id: 'both', label: 'Both' },
  { id: 'none', label: 'Prediction only' },
];

// Quick-pick bands for the score slider. Provisional cut-offs: ESM-2 uses the
// -7.5 log-likelihood-ratio threshold from the ESM-1b variant-effect work, and
// the AlphaMissense bands are its published classes. BLOSUM62 has no bands.
export const SCORE_BANDS = {
  esm2: [
    { id: 'damaging', label: 'Likely damaging', range: [-Infinity, -7.5] },
    { id: 'uncertain', label: 'Uncertain', range: [-7.5, -3] },
    { id: 'tolerated', label: 'Likely tolerated', range: [-3, Infinity] },
  ],
  alphamissense: [
    { id: 'benign', label: 'Likely benign', range: [0, 0.34] },
    { id: 'ambiguous', label: 'Ambiguous', range: [0.34, 0.564] },
    { id: 'pathogenic', label: 'Likely pathogenic', range: [0.564, 1] },
  ],
};

// ClinVar review status as the 0–4 "gold stars" ClinVar itself displays.
const STARS = {
  'practice guideline': 4,
  'reviewed by expert panel': 3,
  'criteria provided, multiple submitters, no conflicts': 2,
  'criteria provided, conflicting classifications': 1,
  'criteria provided, single submitter': 1,
};

export function reviewStars(status) {
  return STARS[status] ?? 0;
}

function matchesSource(variant, source) {
  switch (source) {
    case 'clinvar':
      return variant?.source === 'clinvar' || variant?.source === 'both';
    case 'gnomad':
      return variant?.source === 'gnomad' || variant?.source === 'both';
    case 'both':
      return variant?.source === 'both';
    case 'none':
      return !variant;
    default:
      return true;
  }
}

/**
 * Evaluates every non-wild-type cell of `matrix` against the filters.
 * Returns `passes[row * length + col]` (1 = shown), the pass count, the number
 * of scored substitutions, and whether any filter is narrowing the view at all.
 */
export function evaluateFilters({ filters, matrix, alphaMissense, sequence, variantByKey }) {
  const f = withDefaults(filters);
  const { alphabet, scores } = matrix;
  const length = sequence.length;
  const passes = new Uint8Array(alphabet.length * length);

  const allClasses = f.clinvarClasses.length === CLINVAR_CLASSES.length;
  const amActive = alphaMissense && (f.alphaMissenseRange[0] > 0 || f.alphaMissenseRange[1] < 1);
  const [afLo, afHi] = f.afExponentRange;
  const afActive = afLo > DEFAULT_FILTERS.afExponentRange[0] || afHi < DEFAULT_FILTERS.afExponentRange[1];
  const active =
    f.scoreRange != null || amActive || f.source !== 'all' || !allClasses || f.minStars > 0 || afActive;

  let passCount = 0;
  let total = 0;

  for (let row = 0; row < alphabet.length; row++) {
    const alt = alphabet[row];
    for (let col = 0; col < length; col++) {
      const score = scores[row][col];
      if (sequence[col] === alt || score == null) continue;
      total++;

      if (f.scoreRange && (score < f.scoreRange[0] || score > f.scoreRange[1])) continue;
      if (amActive) {
        const am = alphaMissense.scores[row][col];
        if (am == null || am < f.alphaMissenseRange[0] || am > f.alphaMissenseRange[1]) continue;
      }

      const variant = variantByKey.get(`${col + 1}${alt}`);
      if (!matchesSource(variant, f.source)) continue;
      if (!allClasses || f.minStars > 0) {
        if (!variant?.clinvarRecords?.length) continue;
        if (!allClasses && !f.clinvarClasses.includes(clinvarClass(variant.classification))) continue;
        if (reviewStars(variant.reviewStatus) < f.minStars) continue;
      }
      if (afActive) {
        const af = variant?.alleleFrequency;
        if (af == null) continue;
        // The slider's ends are open: "1e-6" also admits anything rarer.
        const exponent = af > 0 ? Math.log10(af) : -Infinity;
        if (afLo > DEFAULT_FILTERS.afExponentRange[0] && exponent < afLo) continue;
        if (exponent > afHi) continue;
      }

      passes[row * length + col] = 1;
      passCount++;
    }
  }

  return { passes, passCount, total, active };
}
