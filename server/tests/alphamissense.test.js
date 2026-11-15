
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseAlphaMissense } = require('../src/services/alphamissense');

const fixture = (file) => fs.readFileSync(path.join(__dirname, '../../fixtures', file), 'utf8');
const sequenceOf = (accession) => JSON.parse(fixture(`uniprot/${accession}.json`)).sequence.value;

test('fills all 19 substitutions at every OPTN position', () => {
  const sequence = sequenceOf('Q96CV9');
  const { scores, unscoredPositions } = parseAlphaMissense(fixture('alphafold/Q96CV9.alphamissense.csv'), sequence);
  assert.equal(scores.length, 20);
  assert.equal(scores.flat().filter((v) => v !== null).length, sequence.length * 19);
  assert.deepEqual(unscoredPositions, []);
});

test('places scores by alphabet row and 0-based column', () => {
  const { scores } = parseAlphaMissense(fixture('alphafold/Q96CV9.alphamissense.csv'), sequenceOf('Q96CV9'));
  assert.equal(scores[0][0], 0.7113); // M1A
  assert.equal(scores['ACDEFGHIKLMNPQRSTVWY'.indexOf('M')][0], null); // wild type
});

test('skips rows whose reference residue does not match the sequence', () => {
  const sequence = sequenceOf('Q96CV9');
  const { scores, mismatched } = parseAlphaMissense(fixture('alphafold/Q96CV9.alphamissense.csv'), sequence);
  assert.equal(sequence[321], 'E');
  assert.equal(mismatched, 19); // the K322* rows
  assert.equal(scores['ACDEFGHIKLMNPQRSTVWY'.indexOf('K')][321], 0.2549); // E322K, not K322-anything
});

test('reports positions with no rows as unscored', () => {
  const csv = 'protein_variant,am_pathogenicity,am_class\nM1A,0.5,Amb\n';
  const { unscoredPositions } = parseAlphaMissense(csv, 'MKV');
  assert.deepEqual(unscoredPositions, [2, 3]);
});