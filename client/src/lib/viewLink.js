// A view (protein, scorer, selection, filters, 3D colouring) as URL query
// params, so it can be shared as a link or stored as a saved view. Only values
// that differ from the defaults are written, which keeps links short.
// Saved views store `encodeView` output, so its format must stay readable.
import { CLINVAR_CLASSES } from './colors';
import { DATA_SOURCES, DEFAULT_FILTERS } from './filters';
import { IS_DEMO } from '../api/demo';

const MODELS = ['esm2', 'alphamissense'];
const COLOR_MODES = ['plddt', 'mean', 'worst', 'fraction', 'alt'];
const DEFAULT_COLOR_MODE = 'mean';
const AMINO_ACIDS = 'ACDEFGHIKLMNPQRSTVWY';

const pair = (value) => {
  const parts = value?.split(',').map(Number);
  return parts?.length === 2 && parts.every(Number.isFinite) ? parts : undefined;
};

const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Query string for a view, without the leading "?". */
export function encodeView({ accession, model, selection, filters = {}, colorMode, range }) {
  const params = new URLSearchParams();
  params.set('protein', accession);
  if (model && model !== 'esm2') params.set('model', model);
  if (selection) {
    params.set('pos', selection.position);
    if (selection.alt) params.set('alt', selection.alt);
  }
  if (colorMode && colorMode !== DEFAULT_COLOR_MODE) params.set('color', colorMode);
  if (range) {
    params.set('from', range.from);
    params.set('to', range.to);
  }
  const f = { ...DEFAULT_FILTERS, ...filters };
  if (f.scoreRange) params.set('score', f.scoreRange.map((n) => +n.toFixed(2)).join(','));
  if (!sameList(f.alphaMissenseRange, DEFAULT_FILTERS.alphaMissenseRange)) {
    params.set('am', f.alphaMissenseRange.join(','));
  }
  if (f.source !== DEFAULT_FILTERS.source) params.set('source', f.source);
  if (!sameList(f.clinvarClasses, DEFAULT_FILTERS.clinvarClasses)) {
    params.set('clinvar', f.clinvarClasses.join(',') || 'none');
  }
  if (f.minStars) params.set('stars', f.minStars);
  if (!sameList(f.afExponentRange, DEFAULT_FILTERS.afExponentRange)) {
    params.set('af', f.afExponentRange.join(','));
  }
  return params.toString();
}

/** The view in a query string, or null when it names no protein. Bad values are dropped. */
export function decodeView(search) {
  const params = new URLSearchParams(search);
  const accession = params.get('protein')?.trim().toUpperCase();
  if (!accession) return null;

  const model = MODELS.includes(params.get('model')) ? params.get('model') : 'esm2';
  const colorMode = COLOR_MODES.includes(params.get('color')) ? params.get('color') : DEFAULT_COLOR_MODE;

  const position = Number.parseInt(params.get('pos'), 10);
  const alt = params.get('alt')?.toUpperCase();
  const selection =
    position > 0 ? { position, alt: alt && AMINO_ACIDS.includes(alt) ? alt : null } : null;
  const from = Number.parseInt(params.get('from'), 10);
  const to = Number.parseInt(params.get('to'), 10);
  const range = from >= 1 && to > from ? { from, to } : null;

  const filters = {};
  const score = pair(params.get('score'));
  if (score) filters.scoreRange = score;
  const am = pair(params.get('am'));
  if (am) filters.alphaMissenseRange = am;
  if (DATA_SOURCES.some((s) => s.id === params.get('source'))) filters.source = params.get('source');
  if (params.has('clinvar')) {
    const known = CLINVAR_CLASSES.map((c) => c.id);
    filters.clinvarClasses = params.get('clinvar').split(',').filter((id) => known.includes(id));
  }
  const stars = Number.parseInt(params.get('stars'), 10);
  if (stars >= 1 && stars <= 4) filters.minStars = stars;
  const af = pair(params.get('af'));
  if (af) filters.afExponentRange = af;

  return { accession, model, selection, filters, colorMode, range };
}

/** Query string for a view's router URL: like `encodeView`, minus the accession. */
export function viewQuery(view) {
  const params = new URLSearchParams(encodeView(view));
  params.delete('protein');
  return params.toString();
}

/** Router path for a view: the accession in the path, the rest as query params. */
export function viewPath(view) {
  const query = viewQuery(view);
  return `/protein/${view.accession}${query ? `?${query}` : ''}`;
}

/** The view for a /protein/:accession URL. */
export function decodeViewPath(accession, search) {
  const params = new URLSearchParams(search);
  params.set('protein', accession);
  return decodeView(params.toString());
}

/** Absolute link that opens this view. */
export function viewUrl(view) {
  if (IS_DEMO) return `${window.location.origin}${import.meta.env.BASE_URL}#${viewPath(view)}`;
  return `${window.location.origin}${viewPath(view)}`;
}
