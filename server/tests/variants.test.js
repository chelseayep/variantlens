const test = require('node:test');
const assert = require('node:assert/strict');
const { getVariants, mergeVariants } = require('../src/services/variants');

function gnomad(overrides) {
  return {
    position: 545,
    ref: 'R',
    alt: 'Q',
    hgvsp: 'p.Arg545Gln',
    alleleCount: 2,
    alleleNumber: 100,
    alleleFrequency: 0.02,
    ...overrides,
  };
}

function clinvar(overrides) {
  return {
    position: 545,
    ref: 'R',
    alt: 'Q',
    hgvsp: 'p.Arg545Gln',
    accession: 'VCV000000001',
    classification: 'Benign',
    reviewStatus: 'criteria provided, single submitter',
    ...overrides,
  };
}

test('a gnomAD-only variant has no ClinVar fields', () => {
  const [row] = mergeVariants([gnomad()], []);

  assert.equal(row.source, 'gnomad');
  assert.equal(row.alleleFrequency, 0.02);
  assert.equal(row.classification, null);
  assert.equal(row.reviewStatus, null);
  assert.deepEqual(row.clinvarRecords, []);
});

test('a ClinVar-only variant has no gnomAD fields', () => {
  const [row] = mergeVariants([], [clinvar()]);

  assert.equal(row.source, 'clinvar');
  assert.equal(row.classification, 'Benign');
  assert.equal(row.alleleFrequency, null);
  assert.equal(row.alleleCount, null);
  assert.equal(row.alleleNumber, null);
});

test('a variant in both sources becomes one row with both sets of fields', () => {
  const rows = mergeVariants([gnomad()], [clinvar()]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, 'both');
  assert.equal(rows[0].alleleFrequency, 0.02);
  assert.equal(rows[0].classification, 'Benign');
});

test('different alts at the same position stay separate', () => {
  const rows = mergeVariants([gnomad()], [clinvar({ alt: 'W', hgvsp: 'p.Arg545Trp' })]);

  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => r.source), ['gnomad', 'clinvar']);
});

test('the best reviewed ClinVar record is the headline, and every record is kept', () => {
  const singleSubmitter = clinvar({ accession: 'VCV000000001' });
  const expertPanel = clinvar({
    accession: 'VCV000000002',
    classification: 'Pathogenic',
    reviewStatus: 'reviewed by expert panel',
  });

  const [row] = mergeVariants([], [singleSubmitter, expertPanel]);

  assert.equal(row.classification, 'Pathogenic');
  assert.equal(row.reviewStatus, 'reviewed by expert panel');
  assert.deepEqual(row.clinvarRecords.map((r) => r.accession), ['VCV000000002', 'VCV000000001']);
});

test('an unknown review status ranks below every known one', () => {
  const unknown = clinvar({ accession: 'VCV000000001', reviewStatus: 'something new' });
  const noCriteria = clinvar({
    accession: 'VCV000000002',
    classification: 'Uncertain significance',
    reviewStatus: 'no assertion criteria provided',
  });

  const [row] = mergeVariants([], [unknown, noCriteria]);

  assert.equal(row.classification, 'Uncertain significance');
});

test('output is sorted by position, then alt', () => {
  const rows = mergeVariants(
    [gnomad({ position: 600, ref: 'A', alt: 'V', hgvsp: 'p.Ala600Val' })],
    [clinvar({ alt: 'W', hgvsp: 'p.Arg545Trp' }), clinvar()],
  );

  assert.deepEqual(rows.map((r) => `${r.position}${r.alt}`), ['545Q', '545W', '600V']);
});

test('a non-human protein gets no variants, without querying anything', async () => {
  // Chicken lysozyme: its gene symbol LYZ would otherwise match human ClinVar records.
  const result = await getVariants({ accession: 'P00698', gene: 'LYZ', sequence: 'KVF', taxonId: 9031 });

  assert.deepEqual(result.variants, []);
  assert.equal(result.maneTranscript, null);
  assert.equal(result.cached, false);
});
