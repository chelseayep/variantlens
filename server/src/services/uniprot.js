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

module.exports = { fetchProtein, toProtein };
