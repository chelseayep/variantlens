const { getManeTranscript, getGnomadVariants } = require('./gnomad');
const { getClinVarVariants } = require('./clinvar');

// ClinVar review statuses, strongest first.
const REVIEW_RANK = [
  'practice guideline',
  'reviewed by expert panel',
  'criteria provided, multiple submitters, no conflicts',
  'criteria provided, conflicting classifications',
  'criteria provided, single submitter',
  'no assertion criteria provided',
];

function reviewRank(status) {
  const rank = REVIEW_RANK.indexOf(status);
  return rank === -1 ? REVIEW_RANK.length : rank;
}

// One heatmap cell: residue position plus the amino acid it changes to.
function keyFor(variant) {
  return `${variant.position}${variant.alt}`;
}

function mergeVariants(gnomadVariants, clinvarVariants) {
  const merged = new Map();

  for (const variant of gnomadVariants) {
    merged.set(keyFor(variant), {
      position: variant.position,
      ref: variant.ref,
      alt: variant.alt,
      hgvsp: variant.hgvsp,
      classification: null,
      reviewStatus: null,
      clinvarRecords: [],
      alleleCount: variant.alleleCount,
      alleleNumber: variant.alleleNumber,
      alleleFrequency: variant.alleleFrequency,
      source: 'gnomad',
    });
  }

  for (const variant of clinvarVariants) {
    let row = merged.get(keyFor(variant));

    if (!row) {
      row = {
        position: variant.position,
        ref: variant.ref,
        alt: variant.alt,
        hgvsp: variant.hgvsp,
        classification: null,
        reviewStatus: null,
        clinvarRecords: [],
        alleleCount: null,
        alleleNumber: null,
        alleleFrequency: null,
        source: 'clinvar',
      };
      merged.set(keyFor(variant), row);
    } else if (row.source === 'gnomad') {
      row.source = 'both';
    }

    // Two ClinVar records can describe the same protein change and disagree,
    // so every record is kept rather than one replacing another.
    row.clinvarRecords.push({
      accession: variant.accession,
      classification: variant.classification,
      reviewStatus: variant.reviewStatus,
    });
  }

  for (const row of merged.values()) {
    if (row.clinvarRecords.length === 0) continue;
    // Stable sort, so ties keep ClinVar's order. The best reviewed record is
    // the headline the heatmap colours by.
    row.clinvarRecords.sort((a, b) => reviewRank(a.reviewStatus) - reviewRank(b.reviewStatus));
    row.classification = row.clinvarRecords[0].classification;
    row.reviewStatus = row.clinvarRecords[0].reviewStatus;
  }

  return [...merged.values()].sort(
    (a, b) => a.position - b.position || a.alt.localeCompare(b.alt),
  );
}

async function getVariants({ gene, sequence }) {
  const mane = await getManeTranscript(gene);
  // Without the MANE transcript neither source can be placed on residues.
  if (!mane) return [];

  const [gnomadVariants, clinvarVariants] = await Promise.all([
    getGnomadVariants({ ensemblId: mane.ensemblId, sequence }),
    getClinVarVariants({ gene, refseqId: mane.refseqId, sequence }),
  ]);
  return mergeVariants(gnomadVariants, clinvarVariants);
}

module.exports = { getVariants, mergeVariants };
