// Same field set as scripts/capture_fixtures.js, so a live entry matches
// fixtures/uniprot/*.json.
const FIELDS = [
  'accession', 'id', 'protein_name', 'gene_names', 'organism_name',
  'length', 'sequence',
  'ft_domain', 'ft_region', 'ft_binding', 'ft_act_site', 'ft_site',
  'ft_mod_res', 'ft_transmem', 'ft_coiled', 'ft_motif',
  'cc_function', 'cc_subcellular_location',
  'xref_refseq', 'xref_pdb',
].join(',');

function toProtein(entry) {
  const sequence = entry.sequence?.value;
  const gene = entry.genes?.[0]?.geneName?.value;
  if (!entry.primaryAccession || !entry.uniProtkbId || !gene || !sequence) {
    throw new Error(`UniProt entry ${entry.primaryAccession || ''} is missing required fields`);
  }

  const features = (entry.features || []).flatMap((feature) => {
    const start = feature.location?.start?.value;
    const end = feature.location?.end?.value;
    if (start == null || end == null) return [];
    return [{
      type: feature.type,
      start,
      end,
      // Binding sites often have description: "". Mongoose treats that as missing.
      description: feature.description || feature.ligand?.name || feature.type,
    }];
  });

  return {
    accession: entry.primaryAccession,
    id: entry.uniProtkbId,
    gene,
    taxonId: entry.organism?.taxonId ?? null,
    length: entry.sequence.length,
    sequence,
    features,
  };
}

async function fetchProtein(accession) {
  const url = `https://rest.uniprot.org/uniprotkb/${encodeURIComponent(accession)}?fields=${FIELDS}&format=json`;
  const response = await fetch(url);
  // 404: unknown accession. 400: not a valid accession (UniProt rejects before lookup)
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) {
    throw new Error(`UniProt responded ${response.status}`);
  }
  return toProtein(await response.json());
}

const HUMAN = 9606;
const SEARCH_FIELDS = 'accession,gene_primary,protein_name,organism_name,length';
const SEARCH_LIMIT = 10;

// UniProt's documented accession format.
const ACCESSION = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})$/;

function isAccession(text) {
  return ACCESSION.test(text.trim().toUpperCase());
}

function toSearchResult(entry) {
  const description = entry.proteinDescription;
  return {
    accession: entry.primaryAccession,
    gene: entry.genes?.[0]?.geneName?.value ?? null,
    name:
      description?.recommendedName?.fullName?.value ??
      description?.submissionNames?.[0]?.fullName?.value ??
      null,
    organism: entry.organism?.commonName ?? entry.organism?.scientificName ?? null,
    taxonId: entry.organism?.taxonId ?? null,
    length: entry.sequence?.length ?? null,
  };
}

/**
 * Queries to try in order, most specific first. Quotes and backslashes are
 * dropped because the term is placed inside a quoted Lucene phrase.
 */
function searchQueries(text) {
  const term = text.replace(/["\\]/g, '').trim();
  if (!term) return [];
  if (isAccession(term)) return [`accession:${term.toUpperCase()}`];
  return [
    `gene_exact:"${term}" AND organism_id:${HUMAN} AND reviewed:true`,
    `(gene:"${term}" OR protein_name:"${term}") AND reviewed:true`,
  ];
}

async function runSearch(query) {
  const params = new URLSearchParams({
    query,
    fields: SEARCH_FIELDS,
    size: String(SEARCH_LIMIT),
    format: 'json',
  });
  const response = await fetch(`https://rest.uniprot.org/uniprotkb/search?${params}`);
  // 400: UniProt could not parse the query, which for user text means no match.
  if (response.status === 400) return [];
  if (!response.ok) {
    throw new Error(`UniProt search responded ${response.status}`);
  }
  const body = await response.json();
  return (body.results || []).map(toSearchResult);
}

/**
 * Resolves an accession, gene symbol or protein name to matching UniProt
 * entries. An exact human gene symbol wins outright; otherwise reviewed
 * entries of any organism are returned, human first.
 */
async function searchProteins(text) {
  for (const query of searchQueries(text)) {
    const results = await runSearch(query);
    if (results.length > 0) {
      // Array.prototype.sort is stable, so UniProt's relevance order survives within each group.
      return results.sort((a, b) => (b.taxonId === HUMAN) - (a.taxonId === HUMAN));
    }
  }
  return [];
}

module.exports = { fetchProtein, toProtein, isAccession, searchQueries, searchProteins, toSearchResult };
