const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { toVariants } = require('../src/services/gnomad');

const FIXTURES = path.join(__dirname, '../../fixtures');
const sequence = require(path.join(FIXTURES, 'uniprot/Q96CV9.json')).sequence.value;
const raw = require(path.join(FIXTURES, 'gnomad/OPTN.variants.json')).variants;

// OPTN residue 545 is R, so p.Arg545Gln lands on the sequence.
function variant(overrides) {
  return { hgvsp: 'p.Arg545Gln', exome: null, genome: null, ...overrides };
}

test('every variant agrees with the UniProt residue at its position', () => {
  const variants = toVariants(raw, sequence);

  assert.ok(variants.length > 0);
  for (const v of variants) {
    assert.equal(sequence[v.position - 1], v.ref, `${v.hgvsp} does not match the sequence`);
  }
});

test('allele frequency with only the exome cohort', () => {
  const [row] = toVariants([variant({ exome: { ac: 2, an: 100 } })], sequence);

  assert.equal(row.alleleCount, 2);
  assert.equal(row.alleleNumber, 100);
  assert.equal(row.alleleFrequency, 0.02);
});

test('allele frequency with only the genome cohort', () => {
  const [row] = toVariants([variant({ genome: { ac: 2, an: 100 } })], sequence);

  assert.equal(row.alleleFrequency, 0.02);
});

test('allele counts from both cohorts are summed', () => {
  const input = variant({ exome: { ac: 1, an: 100 }, genome: { ac: 1, an: 100 } });
  const [row] = toVariants([input], sequence);

  assert.equal(row.alleleCount, 2);
  assert.equal(row.alleleNumber, 200);
  assert.equal(row.alleleFrequency, 0.01);
});

test('drops variants with no protein change', () => {
  assert.deepEqual(toVariants([variant({ hgvsp: null, exome: { ac: 20, an: 100 } })], sequence), []);
});

test('drops variants with no observed alleles', () => {
  assert.deepEqual(toVariants([variant({ exome: { ac: 0, an: 100 } })], sequence), []);
  assert.deepEqual(toVariants([variant({})], sequence), []);
});

test('drops variants whose reference residue does not match the sequence', () => {
  const input = variant({ hgvsp: 'p.Gly545Gln', exome: { ac: 2, an: 100 } });
  assert.deepEqual(toVariants([input], sequence), []);
});

test('two DNA changes giving the same protein change keep the more frequent one', () => {
  const rare = variant({ exome: { ac: 1, an: 100 } });
  const common = variant({ exome: { ac: 5, an: 100 } });

  const rows = toVariants([rare, common], sequence);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].alleleCount, 5);
});
