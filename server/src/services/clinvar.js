const { parseSubstitution } = require('./hgvs');

const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const NCBI_TOOL = process.env.NCBI_TOOL || 'it5007-variant-explorer';
const NCBI_EMAIL = process.env.NCBI_EMAIL || 'group4@example.com';

// NCBI allows 3 requests/second without an API key.
const NCBI_DELAY_MS = 400;
const ESUMMARY_BATCH = 100;
const CLINVAR_MAX = Number(process.env.CLINVAR_MAX || 3000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function eutils(endpoint, params) {
  const query = new URLSearchParams({
    db: 'clinvar',
    retmode: 'json',
    tool: NCBI_TOOL,
    email: NCBI_EMAIL,
    ...params,
  });
  const response = await fetch(`${EUTILS}/${endpoint}?${query}`);
  if (!response.ok) {
    throw new Error(`ClinVar ${endpoint} responded ${response.status}`);
  }
  return response.json();
}

// "NM_001008212.2(OPTN):c.1634G>A (p.Arg545Gln)" -> { transcript: "NM_001008212", hgvsp: "p.Arg545Gln" }
function parseTitle(title) {
  const transcript = /^(N[MP]_\d+)(?:\.\d+)?\(/.exec(title || '')?.[1];
  const hgvsp = /\((p\.[^)]+)\)\s*$/.exec(title || '')?.[1];
  return transcript && hgvsp ? { transcript, hgvsp } : null;
}

function toVariants(records, refseqId, sequence) {
  const mane = refseqId.split('.')[0];
  const variants = [];

  for (const record of records) {
    const parsed = parseTitle(record.title);
    if (!parsed || parsed.transcript !== mane) continue;


    const change = parseSubstitution(parsed.hgvsp);
    // Not a single amino-acid swap: frameshift, stop, synonymous or indel.
    if (!change) continue;
    // Numbered on a different isoform from the UniProt canonical sequence.
    if (sequence[change.position - 1] !== change.ref) continue;

    variants.push({
      ...change,
      hgvsp: parsed.hgvsp,
      accession: record.accession,
      classification: record.germline_classification?.description || null,
      reviewStatus: record.germline_classification?.review_status || null,
    });
  }
  return variants;
}

async function fetchRecords(gene) {
  const search = await eutils('esearch.fcgi', {
    term: `${gene}[gene] AND single_gene[prop]`,
    retmax: String(CLINVAR_MAX),
  });
  const ids = search.esearchresult?.idlist ?? [];
  const total = Number(search.esearchresult?.count ?? ids.length);

  const records = [];
  for (let i = 0; i < ids.length; i += ESUMMARY_BATCH) {
    await sleep(NCBI_DELAY_MS);
    const summary = await eutils('esummary.fcgi', {
      id: ids.slice(i, i + ESUMMARY_BATCH).join(','),
    });
    for (const uid of summary.result?.uids ?? []) records.push(summary.result[uid]);
  }
  return { records, total };
}

// total counts every ClinVar record for the gene, before CLINVAR_MAX and before
// records without a protein change are filtered out.
async function getClinVarVariants({ gene, refseqId, sequence }) {
  const { records, total } = await fetchRecords(gene);
  return {
    variants: toVariants(records, refseqId, sequence),
    total,
    truncated: total > records.length,
  };
}

module.exports = { getClinVarVariants, toVariants };
