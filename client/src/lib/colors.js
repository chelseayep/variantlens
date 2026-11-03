// Every colour scale in the app. Views and their legends both import from here,
// so a legend can never disagree with the cells it describes.

// ---- Predicted score ---------------------------------------------------------
// Diverging around 0 (the wild-type score): red = less tolerated, blue = preferred.
// Scores beyond the domain are clamped to the end colours.
export const SCORE_DOMAIN = [-10, 4];

export function scoreColor(score) {
  const [min, max] = SCORE_DOMAIN;
  const clamped = Math.max(min, Math.min(max, score));
  if (clamped < 0) {
    const channel = Math.round(255 * (1 - clamped / min));
    return `rgb(255, ${channel}, ${channel})`;
  }
  const channel = Math.round(255 * (1 - clamped / max));
  return `rgb(${channel}, ${channel}, 255)`;
}

// ---- AlphaFold pLDDT -----------------------------------------------------------
// The standard AlphaFold DB bands, which Mol*'s pLDDT preset also uses.
export const PLDDT_BANDS = [
  { min: 90, label: 'Very high (≥ 90)', color: '#0053d6' },
  { min: 70, label: 'Confident (70–90)', color: '#65cbf3' },
  { min: 50, label: 'Low (50–70)', color: '#ffdb13' },
  { min: 0, label: 'Very low (< 50)', color: '#ff7d45' },
];

export function plddtColor(plddt) {
  return (PLDDT_BANDS.find((band) => plddt >= band.min) ?? PLDDT_BANDS.at(-1)).color;
}

// ---- ClinVar classification --------------------------------------------------
// ClinVar's free-text classifications grouped into the buckets the UI shows.
export const CLINVAR_CLASSES = [
  { id: 'pathogenic', label: 'Pathogenic / likely pathogenic', color: '#c62828' },
  { id: 'conflicting', label: 'Conflicting', color: '#ef8a17' },
  { id: 'vus', label: 'Uncertain significance', color: '#8e8e93' },
  { id: 'benign', label: 'Benign / likely benign', color: '#2e7d32' },
  { id: 'other', label: 'Other', color: '#6a4c93' },
];

const CLINVAR_BY_ID = Object.fromEntries(CLINVAR_CLASSES.map((c) => [c.id, c]));

/** Bucket id for a ClinVar classification string, or null when there is none. */
export function clinvarClass(classification) {
  if (!classification) return null;
  const text = classification.toLowerCase();
  if (text.includes('conflicting')) return 'conflicting';
  if (text.includes('pathogenic')) return 'pathogenic';
  if (text.includes('benign')) return 'benign';
  if (text.includes('uncertain')) return 'vus';
  return 'other';
}

export function clinvarColor(classification) {
  const id = clinvarClass(classification);
  return id ? CLINVAR_BY_ID[id].color : null;
}

// ---- AlphaMissense -----------------------------------------------------------
// Class cut-offs from the AlphaMissense paper (Cheng et al., 2023).
export const ALPHAMISSENSE_CLASSES = [
  { id: 'likely_benign', label: 'Likely benign (< 0.34)', max: 0.34, color: '#3d5ba9' },
  { id: 'ambiguous', label: 'Ambiguous (0.34–0.564)', max: 0.564, color: '#a8a9ad' },
  { id: 'likely_pathogenic', label: 'Likely pathogenic (≥ 0.564)', max: Infinity, color: '#ed1c24' },
];

export function alphaMissenseClass(score) {
  return ALPHAMISSENSE_CLASSES.find((c) => score < c.max).id;
}

export function alphaMissenseColor(score) {
  return ALPHAMISSENSE_CLASSES.find((c) => score < c.max).color;
}

// Continuous version for heatmap cells: benign blue, through grey, to pathogenic red.
const AM_STOPS = [
  [0, [61, 91, 169]],
  [0.45, [226, 227, 230]],
  [1, [237, 28, 36]],
];

export function alphaMissenseGradient(score) {
  const s = Math.max(0, Math.min(1, score));
  const upper = AM_STOPS.findIndex(([at]) => s <= at);
  if (upper <= 0) return `rgb(${AM_STOPS[0][1].join(', ')})`;
  const [a, from] = AM_STOPS[upper - 1];
  const [b, to] = AM_STOPS[upper];
  const t = (s - a) / (b - a);
  const mix = from.map((c, i) => Math.round(c + (to[i] - c) * t));
  return `rgb(${mix.join(', ')})`;
}

// Cells with no score (wild type for AlphaMissense, which does not score it).
export const NO_SCORE_COLOR = '#e3e8e5';

// ---- Per-residue sensitivity (3D colouring) -------------------------------------
// One-directional: 0 = tolerant (pale yellow) to 1 = intolerant (dark red).
export const SENSITIVITY_STOPS = [
  [0, [255, 247, 188]],
  [0.5, [253, 141, 60]],
  [1, [165, 0, 38]],
];

function interpolate(stops, t) {
  const s = Math.max(0, Math.min(1, t));
  const upper = stops.findIndex(([at]) => s <= at);
  if (upper <= 0) return stops[0][1];
  const [a, from] = stops[upper - 1];
  const [b, to] = stops[upper];
  const k = (s - a) / (b - a);
  return from.map((c, i) => Math.round(c + (to[i] - c) * k));
}

const toHex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;

/** Hex colour for t in [0, 1], where 1 is the most intolerant. */
export function sensitivityColor(t) {
  return toHex(interpolate(SENSITIVITY_STOPS, t));
}

export const SENSITIVITY_GRADIENT = `linear-gradient(to right, ${SENSITIVITY_STOPS.map(
  ([at, rgb]) => `${toHex(rgb)} ${at * 100}%`,
).join(', ')})`;
