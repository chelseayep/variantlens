// Captures real API responses for one protein into fixtures/, so the client can
// be built against representative data offline and the server tests have
// something concrete to assert against.
//
// Usage:  node scripts/capture_fixtures.js
//         FIXTURE_ACCESSION=P38398 FIXTURE_GENE=BRCA1 node scripts/capture_fixtures.js

const fs = require("node:fs/promises");
const path = require("node:path");

const { CONTACT_EMAIL, NCBI_TOOL, getJson, getText, sleep } = require("./lib/http");

const ACCESSION = process.env.FIXTURE_ACCESSION || "Q96CV9";
const GENE = process.env.FIXTURE_GENE || "OPTN";
const FIXTURES = path.join(__dirname, "..", "fixtures");

const EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";

// NCBI allows 3 requests/second unauthenticated
const NCBI_DELAY_MS = 400;
const ESUMMARY_BATCH = 100;


// limit the capture size so fixtures stay committable for big genes
const CLINVAR_MAX = Number(process.env.CLINVAR_MAX || 1500);

const manifest = [];

async function write(relPath, body, meta = {}) {
  const target = path.join(FIXTURES, relPath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  const content = typeof body === "string" ? body : `${JSON.stringify(body, null, 2)}\n`;
  await fs.writeFile(target, content);
  manifest.push({ file: relPath, bytes: Buffer.byteLength(content), ...meta });
  return Buffer.byteLength(content);
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

async function captureUniProt() {
  const fields = [
    "accession", "id", "protein_name", "gene_names", "organism_name",
    "length", "sequence",
    "ft_domain", "ft_region", "ft_binding", "ft_act_site", "ft_site",
    "ft_mod_res", "ft_transmem", "ft_coiled", "ft_motif",
    "cc_function", "cc_subcellular_location",
    // RefSeq cross-references are how you reconcile UniProt residue numbering
    // with the transcript ClinVar reports against.
    "xref_refseq", "xref_pdb",
  ].join(",");

  const url = `https://rest.uniprot.org/uniprotkb/${ACCESSION}?fields=${fields}&format=json`;
  const entry = await getJson(url);
  const bytes = await write(`uniprot/${ACCESSION}.json`, entry, { source: "UniProt", url });

  const refseq = (entry.uniProtKBCrossReferences || [])
    .filter((x) => x.database === "RefSeq")
    .map((x) => x.id);

  return [
    `${entry.primaryAccession} (${entry.uniProtkbId}) ${entry.sequence.length} aa, ` +
      `${(entry.features || []).length} features, ${kb(bytes)}`,
    `RefSeq xrefs: ${refseq.join(", ") || "none"}`,
  ];
}

async function captureAlphaFold() {
  const url = `https://alphafold.ebi.ac.uk/api/prediction/${ACCESSION}`;
  const [prediction] = await getJson(url);
  if (!prediction) throw new Error("empty prediction list");
  await write(`alphafold/${ACCESSION}.prediction.json`, prediction, {
    source: "AlphaFold DB",
    url,
  });

  // Mol* needs the coordinates themselves; pLDDT rides in the B-factor column.
  const cif = await getText(prediction.cifUrl);
  const cifBytes = await write(`alphafold/${ACCESSION}.cif`, cif, {
    source: "AlphaFold DB",
    url: prediction.cifUrl,
  });

  // Per-residue pLDDT for the sequence track, without parsing the mmCIF.
  const confidence = await getJson(prediction.plddtDocUrl);
  const confidenceBytes = await write(`alphafold/${ACCESSION}.confidence.json`, confidence, {
    source: "AlphaFold DB",
    url: prediction.plddtDocUrl,
  });

  const lines = [
    `${prediction.entryId} v${prediction.latestVersion}, ` +
      `mean pLDDT ${prediction.globalMetricValue}, cif ${kb(cifBytes)}, ` +
      `confidence ${kb(confidenceBytes)}`,
  ];

  // AlphaMissense scores, when AFDB has them, are the precomputed predictor
  // docs/plan.md benchmarks against.
  if (prediction.amAnnotationsUrl) {
    const am = await getText(prediction.amAnnotationsUrl);
    const amBytes = await write(`alphafold/${ACCESSION}.alphamissense.csv`, am, {
      source: "AlphaMissense (via AlphaFold DB)",
      url: prediction.amAnnotationsUrl,
    });
    lines.push(`AlphaMissense: ${am.trim().split("\n").length - 1} rows, ${kb(amBytes)}`);
  } else {
    lines.push("AlphaMissense: not available for this entry");
  }

  return lines;
}

async function captureClinVar() {
  const common = `retmode=json&tool=${NCBI_TOOL}&email=${encodeURIComponent(CONTACT_EMAIL)}`;
  const term = encodeURIComponent(`${GENE}[gene] AND single_gene[prop]`);

  const searchUrl = `${EUTILS}/esearch.fcgi?db=clinvar&${common}&term=${term}&retmax=${CLINVAR_MAX}`;
  const search = await getJson(searchUrl);
  const ids = search.esearchresult?.idlist ?? [];
  if (ids.length === 0) throw new Error("esearch returned no variation IDs");
  await write(`clinvar/${GENE}.esearch.json`, search, { source: "ClinVar", url: searchUrl });

  const records = {};
  for (let i = 0; i < ids.length; i += ESUMMARY_BATCH) {
    const batch = ids.slice(i, i + ESUMMARY_BATCH);
    await sleep(NCBI_DELAY_MS);
    const summary = await getJson(
      `${EUTILS}/esummary.fcgi?db=clinvar&${common}&id=${batch.join(",")}`
    );
    for (const uid of summary.result?.uids ?? []) records[uid] = summary.result[uid];
  }

  const values = Object.values(records);
  const bytes = await write(
    `clinvar/${GENE}.variants.json`,
    { gene: GENE, total: Number(search.esearchresult.count), count: values.length, records },
    { source: "ClinVar", url: `${EUTILS}/esummary.fcgi?db=clinvar&id=...` }
  );

  // Which transcript each record is numbered against drives the whole
  // coordinate-mapping problem, so surface it now rather than discovering it later.
  const transcripts = new Set();
  let missense = 0;
  for (const record of values) {
    const match = /^(N[MP]_\d+\.\d+)/.exec(record.title || "");
    if (match) transcripts.add(match[1]);
    if ((record.molecular_consequence_list || []).some((c) => /missense/i.test(c))) missense++;
  }

  const total = Number(search.esearchresult.count);
  const names = [...transcripts];
  return [
    `${values.length} of ${total} records${values.length < total ? ` (capped at CLINVAR_MAX=${CLINVAR_MAX})` : ""}, ` +
      `${missense} missense, ${kb(bytes)}`,
    `numbered against ${transcripts.size} transcript(s): ` +
      `${names.slice(0, 6).join(", ")}${names.length > 6 ? `, +${names.length - 6} more` : ""}`,
  ];
}

const GNOMAD_URL = "https://gnomad.broadinstitute.org/api";

async function gnomadQuery(query, variables) {
  const body = await getJson(GNOMAD_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  // GraphQL reports failures in the body with HTTP 200.
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join("; "));
  return body.data;
}

async function captureGnomad() {
  // The MANE Select transcript is the shared coordinate system: its RefSeq id is
  // the transcript ClinVar numbers protein changes against, and it is in frame
  // with the UniProt canonical sequence.
  const geneQuery = `
    query Gene($gene: String!, $referenceGenome: ReferenceGenomeId!) {
      gene(gene_symbol: $gene, reference_genome: $referenceGenome) {
        gene_id
        symbol
        canonical_transcript_id
        mane_select_transcript { ensembl_id ensembl_version refseq_id refseq_version }
      }
    }`;
  const { gene } = await gnomadQuery(geneQuery, { gene: GENE, referenceGenome: "GRCh38" });
  if (!gene) throw new Error(`gene ${GENE} not found`);

  const mane = gene.mane_select_transcript;
  const transcriptId = mane?.ensembl_id || gene.canonical_transcript_id;

  // Scope the variant query to that transcript. The gene-level `variants` query
  // reports each variant's *most severe* consequence across all transcripts, so
  // its hgvsp can be numbered against a minor isoform — which is what made the
  // gene-level capture disagree with UniProt at ~13% of positions.
  const variantQuery = `
    query TranscriptVariants($transcript: String!, $referenceGenome: ReferenceGenomeId!, $dataset: DatasetId!) {
      transcript(transcript_id: $transcript, reference_genome: $referenceGenome) {
        transcript_id
        variants(dataset: $dataset) {
          variant_id
          pos
          ref
          alt
          consequence
          hgvsc
          hgvsp
          exome { ac an }
          genome { ac an }
        }
      }
    }`;
  const { transcript } = await gnomadQuery(variantQuery, {
    transcript: transcriptId,
    referenceGenome: "GRCh38",
    dataset: "gnomad_r4",
  });
  if (!transcript) throw new Error(`transcript ${transcriptId} not found`);

  const bytes = await write(
    `gnomad/${GENE}.variants.json`,
    { gene, transcriptId, dataset: "gnomad_r4", variants: transcript.variants },
    { source: "gnomAD v4 GraphQL", url: GNOMAD_URL }
  );

  const missense = transcript.variants.filter((v) => v.consequence === "missense_variant");
  return [
    `${gene.gene_id} ${transcript.variants.length} variants on ${transcriptId}, ` +
      `${missense.length} missense, ${kb(bytes)}`,
    `MANE Select: ${mane ? `${mane.ensembl_id}.${mane.ensembl_version} / ${mane.refseq_id}.${mane.refseq_version}` : "unavailable"}`,
  ];
}

const SOURCES = [
  { name: "UniProt", run: captureUniProt },
  { name: "AlphaFold DB", run: captureAlphaFold },
  { name: "ClinVar", run: captureClinVar },
  { name: "gnomAD", run: captureGnomad },
];

async function main() {
  console.log(`Capturing fixtures for ${GENE} (${ACCESSION}) into fixtures/\n`);
  const failures = [];

  for (const source of SOURCES) {
    const started = Date.now();
    try {
      const lines = await source.run();
      console.log(`OK    ${source.name} (${Date.now() - started} ms)`);
      for (const line of lines) console.log(`      ${line}`);
    } catch (error) {
      failures.push(source.name);
      console.log(`FAIL  ${source.name} (${Date.now() - started} ms)\n      ${error.message}`);
    }
    console.log("");
  }

  // One manifest per gene, so capturing a second protein does not clobber the
  // provenance of the first.
  await write(`manifest/${GENE}.json`, {
    accession: ACCESSION,
    gene: GENE,
    capturedAt: new Date().toISOString(),
    regenerate: `FIXTURE_ACCESSION=${ACCESSION} FIXTURE_GENE=${GENE} node scripts/capture_fixtures.js`,
    clinvarMax: CLINVAR_MAX,
    files: [...manifest],
  });

  const total = manifest.reduce((sum, entry) => sum + entry.bytes, 0);
  if (failures.length > 0) {
    console.error(`${failures.length}/${SOURCES.length} sources failed: ${failures.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Wrote ${manifest.length} files, ${kb(total)} total.`);
}

main();
