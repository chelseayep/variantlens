
const SAMPLE_UNIPROT_ID = "Q96CV9"; // OPTN_HUMAN
const SAMPLE_GENE = "OPTN";
const SAMPLE_GNOMAD_VARIANT = "10-13109048-G-A"; // GRCh38, in OPTN

const CONTACT_EMAIL = "group4@example.com";
// EBI returns 403 to the default Node user-agent, and NCBI asks unauthenticated
// callers to identify themselves and stay under 3 requests/second.
const USER_AGENT = `it5007-variant-explorer/0.1 (${CONTACT_EMAIL})`;
const NCBI_TOOL = "it5007-variant-explorer";

const TIMEOUT_MS = 20000;
const MAX_ATTEMPTS = 3;

async function request(url, options = {}) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        headers: { "user-agent": USER_AGENT, ...options.headers },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} <- ${url}`);
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  throw lastError;
}

async function getJson(url, options = {}) {
  const response = await request(url, {
    ...options,
    headers: { accept: "application/json", ...options.headers },
  });
  return response.json();
}

async function sizeOf(url) {
  const response = await request(url, { method: "HEAD" });
  return Number(response.headers.get("content-length") || 0);
}

async function checkUniProt() {
  const params = new URLSearchParams({
    fields: ["accession", "protein_name", "sequence", "ft_binding"].join(","),
    format: "json",
  });
  const entry = await getJson(
    `https://rest.uniprot.org/uniprotkb/${SAMPLE_UNIPROT_ID}?${params}`
  );

  const sequence = entry.sequence?.value;
  if (entry.primaryAccession !== SAMPLE_UNIPROT_ID) throw new Error("unexpected accession");
  if (!sequence) throw new Error("no canonical sequence returned");

  return `${entry.primaryAccession}: ${sequence.length} aa, ${entry.features?.length ?? 0} binding features`;
}

async function checkAlphaFold() {
  const [prediction] = await getJson(
    `https://alphafold.ebi.ac.uk/api/prediction/${SAMPLE_UNIPROT_ID}`
  );
  if (!prediction) throw new Error("empty prediction list");

  // Mol* needs the coordinate file itself, not just the metadata record.
  const cifBytes = await sizeOf(prediction.cifUrl);

  return `${prediction.modelEntityId} v${prediction.latestVersion}, mean pLDDT ${prediction.globalMetricValue}, cif ${Math.round(cifBytes / 1024)} KB`;
}

async function checkClinVar() {
  const eutils = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const common = { db: "clinvar", retmode: "json", tool: NCBI_TOOL, email: CONTACT_EMAIL };

  const searchParams = new URLSearchParams({
    ...common,
    term: `${SAMPLE_GENE}[gene] AND single_gene[prop]`,
    retmax: "5",
  });
  const search = await getJson(`${eutils}/esearch.fcgi?${searchParams}`);
  const ids = search.esearchresult?.idlist ?? [];
  if (ids.length === 0) throw new Error("esearch returned no variation IDs");

  const summary = await getJson(
    `${eutils}/esummary.fcgi?${new URLSearchParams({ ...common, id: ids.join(",") })}`
  );
  const record = summary.result?.[ids[0]];
  if (!record?.title) throw new Error("esummary returned no usable record");

  const classification =
    record.germline_classification?.description ??
    record.clinical_significance?.description ??
    "unclassified";
  return `${search.esearchresult.count} ${SAMPLE_GENE} records; e.g. ${record.accession} "${record.title}" (${classification})`;
}

async function checkGnomad() {
  const query = `
    query VariantCheck($variantId: String!, $dataset: DatasetId!) {
      variant(variantId: $variantId, dataset: $dataset) {
        variant_id
        exome { ac an }
        genome { ac an }
      }
    }`;
  const body = await getJson("https://gnomad.broadinstitute.org/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query,
      variables: { variantId: SAMPLE_GNOMAD_VARIANT, dataset: "gnomad_r4" },
    }),
  });

  // GraphQL reports failures in the body with HTTP 200.
  if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join("; "));

  const variant = body.data?.variant;
  if (!variant) throw new Error(`variant ${SAMPLE_GNOMAD_VARIANT} not found`);

  const cohort = variant.exome ?? variant.genome;
  return `${variant.variant_id} (gnomAD v4): AF ${(cohort.ac / cohort.an).toExponential(2)}`;
}

const CHECKS = [
  {
    name: "UniProt REST",
    terms: "https://www.uniprot.org/help/license",
    run: checkUniProt,
  },
  {
    name: "AlphaFold DB",
    terms: "https://alphafold.ebi.ac.uk/faq",
    run: checkAlphaFold,
  },
  {
    name: "ClinVar E-utilities",
    terms: "https://www.ncbi.nlm.nih.gov/clinvar/docs/maintenance_use/",
    run: checkClinVar,
  },
  {
    name: "gnomAD GraphQL",
    terms: "https://gnomad.broadinstitute.org/policies",
    run: checkGnomad,
  },
];

async function main() {
  console.log("Checking public data sources (no API keys configured)\n");
  const failures = [];

  // Sequential: NCBI and gnomAD both rate-limit, and interleaved output is unreadable.
  for (const check of CHECKS) {
    const started = Date.now();
    try {
      const detail = await check.run();
      console.log(`PASS  ${check.name} (${Date.now() - started} ms)\n      ${detail}`);
    } catch (error) {
      failures.push(check.name);
      console.log(`FAIL  ${check.name} (${Date.now() - started} ms)\n      ${error.message}`);
    }
    console.log(`      terms: ${check.terms}\n`);
  }

  if (failures.length > 0) {
    console.error(`${failures.length}/${CHECKS.length} sources unavailable: ${failures.join(", ")}`);
    process.exitCode = 1;
    return;
  }
  console.log(`All ${CHECKS.length} sources reachable and open-access.`);
}

main();