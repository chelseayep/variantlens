// Snapshots real API responses for a few proteins into client/public/demo/, so
// the client can be built as a static demo (VITE_DEMO=1) that needs no server.
// Run it against a running local stack:
//
//   docker compose up -d
//   node scripts/build_demo_data.js
//
// API_BASE overrides the server address (default http://localhost:4000).

const fs = require("node:fs/promises");
const path = require("node:path");

const API_BASE = process.env.API_BASE || "http://localhost:4000";
const OUT = path.join(__dirname, "..", "client", "public", "demo");
const MODELS = ["esm2", "alphamissense"];

// Clinically important proteins that between them show off every panel:
// dense ClinVar evidence, well-folded domains alongside disordered regions,
// and a spread of lengths.
const PROTEINS = [
  { accession: "P04637", gene: "TP53", why: "The most frequently mutated gene in human cancer; germline variants cause Li-Fraumeni syndrome." },
  { accession: "P38398", gene: "BRCA1", why: "Hereditary breast and ovarian cancer; a large share of its missense variants are still VUS." },
  { accession: "P01116", gene: "KRAS", why: "Oncogenic hotspot at G12/G13/Q61; KRAS G12C is now a drug target." },
  { accession: "P60484", gene: "PTEN", why: "Tumour suppressor behind PTEN hamartoma tumour syndrome and many somatic cancers." },
  { accession: "P13569", gene: "CFTR", why: "Cystic fibrosis; variant classification guides CFTR-modulator therapy." },
];

async function getJson(url, timeoutMs = 180_000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  return response.json();
}

async function download(url, file) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  await fs.writeFile(file, Buffer.from(await response.arrayBuffer()));
}

const write = (file, data) => fs.writeFile(file, JSON.stringify(data));

async function snapshot({ accession, gene, why }) {
  const dir = path.join(OUT, accession);
  await fs.mkdir(dir, { recursive: true });
  const api = `${API_BASE}/api/proteins/${accession}`;

  const protein = await getJson(api);
  await write(path.join(dir, "protein.json"), protein);

  for (const model of MODELS) {
    const matrix = await getJson(`${api}/predictions?model=${model}`);
    await write(path.join(dir, `predictions-${model}.json`), { ...matrix, cached: true });
  }

  await write(path.join(dir, "variants.json"), await getJson(`${api}/variants`));

  // Serve the structure ourselves so the demo does not depend on AlphaFold DB.
  const structure = await getJson(`${api}/structure`);
  await download(structure.cifUrl, path.join(dir, "model.cif"));
  await write(path.join(dir, "structure.json"), { ...structure, cifUrl: `demo/${accession}/model.cif` });

  const { results } = await getJson(`${API_BASE}/api/search?q=${encodeURIComponent(gene)}`);
  const hit = results.find((r) => r.accession === accession) ?? { accession, gene, length: protein.length };
  return { ...hit, why };
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const index = [];
  for (const entry of PROTEINS) {
    process.stdout.write(`${entry.gene} (${entry.accession})… `);
    const started = Date.now();
    index.push(await snapshot(entry));
    console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  }
  await write(path.join(OUT, "index.json"), index);
  console.log(`Wrote ${index.length} proteins to ${path.relative(process.cwd(), OUT)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
