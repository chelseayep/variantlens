// Static demo mode (VITE_DEMO=1): the same `api` surface as client.js, served
// from JSON snapshots in public/demo/ (written by scripts/build_demo_data.js),
// so the site runs on GitHub Pages with no server.
import { ApiError } from './errors';

export const IS_DEMO = import.meta.env.VITE_DEMO === '1';

const base = import.meta.env.BASE_URL;
const cache = new Map();

async function load(file, { signal } = {}) {
  // The fetch is shared between callers, so it ignores any one caller's signal;
  // an aborted caller just stops waiting for it.
  if (!cache.has(file)) {
    const pending = fetch(`${base}demo/${file}`, { headers: { Accept: 'application/json' } }).then((r) => {
      if (!r.ok) throw new ApiError(`Demo data missing (${r.status})`, { status: r.status });
      return r.json();
    });
    pending.catch(() => cache.delete(file));
    cache.set(file, pending);
  }
  const data = await cache.get(file);
  signal?.throwIfAborted();
  return data;
}

/** The proteins bundled with the demo: [{ accession, gene, name, length, why }]. */
export const demoProteins = (options) => load('index.json', options);

async function proteinFile(accession, file, options) {
  const index = await demoProteins(options);
  if (!index.some((p) => p.accession === accession)) {
    throw new ApiError(
      `${accession} is not in this demo. Pick one of: ${index.map((p) => p.gene).join(', ')}. Run VariantLens locally to explore any protein.`,
      { status: 404, type: 'demo' },
    );
  }
  return load(`${accession}/${file}`, options);
}

const matches = (query) => (p) =>
  [p.accession, p.gene, p.name].some((field) => field?.toLowerCase().includes(query));

export const demoApi = {
  getProtein: (accession, options) => proteinFile(accession, 'protein.json', options),
  getPredictions: (accession, model, options) =>
    proteinFile(accession, `predictions-${model}.json`, options),
  getStructure: async (accession, options) => {
    const structure = await proteinFile(accession, 'structure.json', options);
    return { ...structure, cifUrl: `${base}${structure.cifUrl}` };
  },
  getVariants: (accession, options) => proteinFile(accession, 'variants.json', options),
  searchProteins: async (query, options) => {
    const index = await demoProteins(options);
    const q = query.trim().toLowerCase();
    return { query, results: index.filter(matches(q)) };
  },
};
