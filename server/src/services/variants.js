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
      alleleCount: variant.alleleCount,
      alleleNumber: variant.alleleNumber,
      alleleFrequency: variant.alleleFrequency,
      source: 'gnomad',
    });
  }

  for (const variant of clinvarVariants) {
    const existing = merged.get(keyFor(variant));

    if (!existing) {
      merged.set(keyFor(variant), {
        position: variant.position,
        ref: variant.ref,
        alt: variant.alt,
        hgvsp: variant.hgvsp,
        classification: variant.classification,
        reviewStatus: variant.reviewStatus,
        alleleCount: null,
        alleleNumber: null,
        alleleFrequency: null,
        source: 'clinvar',
      });
    } else if (existing.source === 'gnomad') {
      existing.classification = variant.classification;
      existing.reviewStatus = variant.reviewStatus;
      existing.source = 'both';
    } else if (reviewRank(variant.reviewStatus) < reviewRank(existing.reviewStatus)) {
      // A second ClinVar record for the same change. Keep the better reviewed one.
      existing.classification = variant.classification;
      existing.reviewStatus = variant.reviewStatus;
    }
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
