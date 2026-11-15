const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getStructure, toPlddt } = require('../src/services/alphafold');

const fixture = (file) => fs.readFileSync(path.join(__dirname, '../../fixtures', file), 'utf8');
const json = (file) => JSON.parse(fixture(file));
const sequenceOf = (accession) => json(`uniprot/${accession}.json`).sequence.value;

// pLDDT of residue 1 in the mmCIF's _ma_qa_metric_local loop.
function firstCifPlddt(accession) {
  const lines = fixture(`alphafold/${accession}.cif`).split('\n');
  const start = lines.findIndex((line) => line.startsWith('_ma_qa_metric_local.ordinal_id'));
  return Number(lines[start + 1].trim().split(/\s+/)[4]);
}

for (const accession of ['Q96CV9', 'P38398']) {
  test(`${accession}: one pLDDT per residue, matching the mmCIF`, () => {
    const plddt = toPlddt(json(`alphafold/${accession}.confidence.json`));
    assert.equal(plddt.length, sequenceOf(accession).length);
    assert.ok(plddt.every((v) => typeof v === 'number' && v >= 0 && v <= 100));
    assert.equal(plddt[0], firstCifPlddt(accession));
  });
}

test('places scores by residue number, leaving gaps null', () => {
  assert.deepEqual(toPlddt({ residueNumber: [1, 3], confidenceScore: [50, 90] }), [50, null, 90]);
});

test('rejects malformed confidence files', () => {
  assert.throws(() => toPlddt({}), /malformed/);
  assert.throws(() => toPlddt({ residueNumber: [], confidenceScore: [] }), /malformed/);
  assert.throws(() => toPlddt({ residueNumber: [1, 2], confidenceScore: [50] }), /malformed/);
});

test('getStructure adds pLDDT, and keeps the structure when it is unavailable', async (t) => {
  const entry = json('alphafold/Q96CV9.prediction.json');
  const confidence = json('alphafold/Q96CV9.confidence.json');

  t.mock.method(globalThis, 'fetch', async (url) =>
    url === entry.plddtDocUrl
      ? Response.json(confidence)
      : Response.json([entry]),
  );
  const structure = await getStructure('Q96CV9');
  assert.equal(structure.entryId, entry.entryId);
  assert.equal(structure.plddt.length, 577);

  t.mock.method(globalThis, 'fetch', async (url) =>
    url === entry.plddtDocUrl
      ? new Response('Forbidden', { status: 403 })
      : Response.json([entry]),
  );
  t.mock.method(console, 'error', () => {});
  const fallback = await getStructure('Q96CV9');
  assert.equal(fallback.cifUrl, entry.cifUrl);
  assert.equal(fallback.plddt, null);
});
