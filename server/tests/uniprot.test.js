const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  toProtein,
  isAccession,
  searchQueries,
  searchProteins,
  toSearchResult,
} = require('../src/services/uniprot');

const entry = (accession) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '../../fixtures/uniprot', `${accession}.json`), 'utf8'));

test('keeps the organism taxon ID', () => {
  assert.equal(toProtein(entry('Q96CV9')).taxonId, 9606);
});

test('taxon ID is null when UniProt gives no organism', () => {
  const { organism, ...withoutOrganism } = entry('Q96CV9');
  assert.equal(toProtein(withoutOrganism).taxonId, null);
});

test('recognises accessions but not gene symbols', () => {
  for (const text of ['P38398', 'q96cv9', ' P04637 ', 'A0A024R161']) assert.ok(isAccession(text), text);
  for (const text of ['BRCA1', 'TP53', 'OPTN', 'C9orf72', 'optineurin']) assert.ok(!isAccession(text), text);
});

test('searches an accession directly, and a name as a human gene first', () => {
  assert.deepEqual(searchQueries('q96cv9'), ['accession:Q96CV9']);
  const [exact, broad] = searchQueries('BRCA1');
  assert.match(exact, /gene_exact:"BRCA1" AND organism_id:9606/);
  assert.match(broad, /protein_name:"BRCA1"/);
  assert.deepEqual(searchQueries('  '), []);
  assert.ok(!searchQueries('a"b\\c')[0].includes('a"b'));
});

const hit = (accession, gene, taxonId, commonName) => ({
  primaryAccession: accession,
  genes: [{ geneName: { value: gene } }],
  proteinDescription: { recommendedName: { fullName: { value: `${gene} protein` } } },
  organism: { scientificName: 'Some species', commonName, taxonId },
  sequence: { length: 100 },
});

test('summarises a search hit', () => {
  assert.deepEqual(toSearchResult(hit('Q96CV9', 'OPTN', 9606, 'Human')), {
    accession: 'Q96CV9',
    gene: 'OPTN',
    name: 'OPTN protein',
    organism: 'Human',
    taxonId: 9606,
    length: 100,
  });
});

test('falls back to a broad search and lists human entries first', async (t) => {
  const queries = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const query = new URL(url).searchParams.get('query');
    queries.push(query);
    if (query.startsWith('gene_exact')) return Response.json({ results: [] });
    return Response.json({
      results: [hit('Q8K3K8', 'Optn', 10090, 'Mouse'), hit('Q96CV9', 'OPTN', 9606, 'Human')],
    });
  });

  const results = await searchProteins('optineurin');
  assert.equal(queries.length, 2);
  assert.deepEqual(results.map((r) => r.accession), ['Q96CV9', 'Q8K3K8']);
});

test('an exact human gene match skips the broad search', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ results: [hit('P38398', 'BRCA1', 9606, 'Human')] }),
  );
  assert.deepEqual((await searchProteins('brca1')).map((r) => r.accession), ['P38398']);
  assert.equal(fetch.mock.callCount(), 1);
});

test('an unparseable query finds nothing, other UniProt errors throw', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 400 }));
  assert.deepEqual(await searchProteins('((('), []);
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(searchProteins('BRCA1'), /503/);
});
