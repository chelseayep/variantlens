const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { toVariants } = require('../src/services/clinvar');

const FIXTURES = path.join(__dirname, '../../fixtures');
const OPTN_MANE = 'NM_001008212.2';

const sequence = require(path.join(FIXTURES, 'uniprot/Q96CV9.json')).sequence.value;
const records = Object.values(require(path.join(FIXTURES, 'clinvar/OPTN.variants.json')).records);

test('maps a known OPTN record onto the UniProt sequence', () => {
  const variants = toVariants(records, OPTN_MANE, sequence);
  const r545q = variants.find((v) => v.accession === 'VCV000007098');

  assert.equal(r545q.position, 545);
  assert.equal(r545q.ref, 'R');
  assert.equal(r545q.alt, 'Q');
  assert.equal(r545q.hgvsp, 'p.Arg545Gln');
});

test('every variant agrees with the UniProt residue at its position', () => {
  const variants = toVariants(records, OPTN_MANE, sequence);

  assert.ok(variants.length > 0);
  for (const v of variants) {
    assert.equal(sequence[v.position - 1], v.ref, `${v.hgvsp} does not match the sequence`);
  }
});

test('drops records with no protein change', () => {
  const record = {
    accession: 'VCV0',
    title: 'NM_001008212.2(OPTN):c.-11-64G>A',
    germline_classification: { description: 'Benign', review_status: 'no assertion criteria provided' },
  };
  assert.deepEqual(toVariants([record], OPTN_MANE, sequence), []);
});

test('drops records whose reference residue does not match the sequence', () => {
  // OPTN residue 545 is R, so a Gly at 545 must come from another isoform.
  const record = {
    accession: 'VCV0',
    title: 'NM_001008212.2(OPTN):c.1634G>A (p.Gly545Gln)',
    germline_classification: { description: 'Benign', review_status: 'no assertion criteria provided' },
  };
  assert.deepEqual(toVariants([record], OPTN_MANE, sequence), []);
});

test('drops records numbered on a non-MANE transcript', () => {
  const record = {
    accession: 'VCV0',
    title: 'NM_000000.1(OPTN):c.1634G>A (p.Arg545Gln)',
    germline_classification: { description: 'Benign', review_status: 'no assertion criteria provided' },
  };
  assert.deepEqual(toVariants([record], OPTN_MANE, sequence), []);
});
