const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { toProtein } = require('../src/services/uniprot');

const entry = (accession) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '../../fixtures/uniprot', `${accession}.json`), 'utf8'));

test('keeps the organism taxon ID', () => {
  assert.equal(toProtein(entry('Q96CV9')).taxonId, 9606);
});

test('taxon ID is null when UniProt gives no organism', () => {
  const { organism, ...withoutOrganism } = entry('Q96CV9');
  assert.equal(toProtein(withoutOrganism).taxonId, null);
});
