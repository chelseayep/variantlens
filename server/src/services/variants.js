const { getManeTranscript, getGnomadVariants } = require('./gnomad');
const { getClinVarVariants } = require('./clinvar');
const VariantSet = require('../models/VariantSet');

const HUMAN_TAXON_ID = 9606;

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

function toPublic(doc, cached) {
  return {
    accession: doc.accession,
    gene: doc.gene,
    maneTranscript: doc.maneTranscript,
    variants: doc.variants,
    clinvarTotal: doc.clinvarTotal,
    clinvarTruncated: doc.clinvarTruncated,
    fetchedAt: doc.fetchedAt,
    cached,
  };
}

function noVariants(accession, gene) {
  return toPublic({
    accession,
    gene,
    maneTranscript: null,
    variants: [],
    clinvarTotal: 0,
    clinvarTruncated: false,
    fetchedAt: new Date(),
  }, false);
}

async function getVariants({ accession, gene, sequence, taxonId }) {
  // ClinVar and gnomAD are human-only and are queried by gene symbol, so any
  // other species would pick up its human namesake's variants (chicken LYZ).
  if (taxonId !== HUMAN_TAXON_ID) return noVariants(accession, gene);

  const cached = await VariantSet.findOne({ accession }).lean();
  if (cached) return toPublic(cached, true);

  const mane = await getManeTranscript(gene);
  if (!mane) return noVariants(accession, gene);

  const [gnomadVariants, clinvar] = await Promise.all([
    getGnomadVariants({ ensemblId: mane.ensemblId, sequence }),
    getClinVarVariants({ gene, refseqId: mane.refseqId, sequence }),
  ]);

  try {
    const saved = await VariantSet.create({
      accession,
      gene,
      maneTranscript: mane,
      variants: mergeVariants(gnomadVariants, clinvar.variants),
      clinvarTotal: clinvar.total,
      clinvarTruncated: clinvar.truncated,
    });
    return toPublic(saved.toObject(), false);
  } catch (err) {
    // Two searches for a new accession can both miss the cache.
    if (err.code === 11000) {
      const existing = await VariantSet.findOne({ accession }).lean();
      return toPublic(existing, true);
    }
    throw err;
  }
}

module.exports = { getVariants, mergeVariants };
