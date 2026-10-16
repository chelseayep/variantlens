const { parseSubstitution } = require('./hgvs');

const GNOMAD_URL = 'https://gnomad.broadinstitute.org/api';
const REFERENCE_GENOME = 'GRCh38';
const DATASET = 'gnomad_r4';

async function gnomadQuery(query, variables) {
  const response = await fetch(GNOMAD_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) {
    throw new Error(`gnomAD responded ${response.status}`);
  }
  const body = await response.json();
  // GraphQL reports failures in the body with HTTP 200.
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
  return body.data;
}

async function getManeTranscript(gene) {
  const query = `
    query Gene($gene: String!, $referenceGenome: ReferenceGenomeId!) {
      gene(gene_symbol: $gene, reference_genome: $referenceGenome) {
        mane_select_transcript { ensembl_id ensembl_version refseq_id refseq_version }
      }
    }`;
  let data;
  try {
    data = await gnomadQuery(query, { gene, referenceGenome: REFERENCE_GENOME });
  } catch (err) {
    // An unknown symbol is a GraphQL error, not an empty result.
    if (err.message === 'Gene not found') return null;
    throw err;
  }
  const mane = data.gene?.mane_select_transcript;
  if (!mane) return null;
  return {
    ensemblId: mane.ensembl_id,
    refseqId: `${mane.refseq_id}.${mane.refseq_version}`,
  };
}

function combinedCounts(variant) {
  const cohorts = [variant.exome, variant.genome].filter(Boolean);
  const alleleCount = cohorts.reduce((sum, c) => sum + c.ac, 0);
  const alleleNumber = cohorts.reduce((sum, c) => sum + c.an, 0);
  return alleleCount > 0 && alleleNumber > 0 ? { alleleCount, alleleNumber } : null;

}
function toVariants(variants, sequence) {
  const byChange = new Map();

  for (const variant of variants) {
    const change = parseSubstitution(variant.hgvsp);
    if (!change) continue;
    if (sequence[change.position - 1] !== change.ref) continue;

    const counts = combinedCounts(variant);
    if (!counts) continue;

    const row = {
      ...change,
      hgvsp: variant.hgvsp,
      ...counts,
      alleleFrequency: counts.alleleCount / counts.alleleNumber,
    };

    // Different DNA changes can give the same amino-acid change, keeping the most frequent one so each heatmap cell has a single row.
    const key = `${change.position}${change.alt}`;
    const existing = byChange.get(key);
    if (!existing || row.alleleFrequency > existing.alleleFrequency) {
      byChange.set(key, row);
    }
  }

  return [...byChange.values()].sort((a, b) => a.position - b.position);
}

async function getGnomadVariants({ ensemblId, sequence }) {
  // Scoped to the transcript, not the gene: the gene-level query numbers hgvsp against whichever isoform has the most severe consequence.
  const query = `
    query TranscriptVariants($transcript: String!, $referenceGenome: ReferenceGenomeId!, $dataset: DatasetId!) {
      transcript(transcript_id: $transcript, reference_genome: $referenceGenome) {
        variants(dataset: $dataset) {
          hgvsp
          exome { ac an }
          genome { ac an }
        }
      }
    }`;
  const data = await gnomadQuery(query, {
    transcript: ensemblId,
    referenceGenome: REFERENCE_GENOME,
    dataset: DATASET,
  });
  if (!data.transcript) return [];
  return toVariants(data.transcript.variants, sequence);
}

module.exports = { getManeTranscript, getGnomadVariants, toVariants };
