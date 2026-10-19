const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSubstitution } = require('../src/services/hgvs');

test('parses a missense change into one-letter codes', () => {
  assert.deepEqual(parseSubstitution('p.Arg545Gln'), { ref: 'R', position: 545, alt: 'Q' });
});

test('rejects synonymous changes', () => {
  assert.equal(parseSubstitution('p.Arg545Arg'), null);
});

test('rejects stop codons, frameshifts and indels', () => {
  assert.equal(parseSubstitution('p.Arg545Ter'), null);
  assert.equal(parseSubstitution('p.Arg545fs'), null);
  assert.equal(parseSubstitution('p.Glu50_Lys52del'), null);
});

test('rejects missing input', () => {
  assert.equal(parseSubstitution(null), null);
  assert.equal(parseSubstitution(''), null);
});
