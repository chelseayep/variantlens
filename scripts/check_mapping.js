// Checks whether each source's residue numbering agrees with the UniProt
// canonical sequence, using the fixtures captured by capture_fixtures.js.
//
// every source reports a wild-type residue alongside a position. If it disagrees with UniProt at that position, the two
// are not on the same coordinate system and the position cannot be trusted.
//
// Usage:  node scripts/check_mapping.js
//         FIXTURE_ACCESSION=P38398 FIXTURE_GENE=BRCA1 node scripts/check_mapping.js

const fs = require("node:fs");
const path = require("node:path");

const ACCESSION = process.env.FIXTURE_ACCESSION || "Q96CV9";
const GENE = process.env.FIXTURE_GENE || "OPTN";
const FIXTURES = path.join(__dirname, "..", "fixtures");

const THREE_TO_ONE = {
  ALA: "A", ARG: "R", ASN: "N", ASP: "D", CYS: "C", GLN: "Q", GLU: "E",
  GLY: "G", HIS: "H", ILE: "I", LEU: "L", LYS: "K", MET: "M", PHE: "F",
  PRO: "P", SER: "S", THR: "T", TRP: "W", TYR: "Y", VAL: "V",
};

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(FIXTURES, rel), "utf8"));
const readText = (rel) => fs.readFileSync(path.join(FIXTURES, rel), "utf8");

const sequence = readJson(`uniprot/${ACCESSION}.json`).sequence.value;

// "p.Leu254Val" / "p.Leu254=" / "p.Glu79LysfsTer27" -> { wt: "L", pos: 254 }
function parseThreeLetter(hgvsp) {
  const match = /p\.([A-Z][a-z]{2})(\d+)/.exec(hgvsp || "");
  if (!match) return null;
  const wt = THREE_TO_ONE[match[1].toUpperCase()];
  return wt ? { wt, pos: Number(match[2]) } : null;
}

function score(changes) {
  let agree = 0;
  let mismatch = 0;
  let outOfRange = 0;
  const examples = [];

  for (const { wt, pos } of changes) {
    if (pos < 1 || pos > sequence.length) {
      outOfRange++;
    } else if (sequence[pos - 1] === wt) {
      agree++;
    } else {
      mismatch++;
      if (examples.length < 3) {
        examples.push(`${wt}${pos} but UniProt has ${sequence[pos - 1]}`);
      }
    }
  }

  const total = agree + mismatch + outOfRange;
  const rate = total === 0 ? 0 : (100 * agree) / total;
  return { total, agree, mismatch, outOfRange, rate, examples };
}

function report(label, result) {
  const verdict = result.rate === 100 ? "USABLE" : result.rate >= 99 ? "NEARLY" : "DO NOT USE";
  console.log(
    `${verdict.padEnd(11)} ${label}\n` +
      `            ${result.agree}/${result.total} agree (${result.rate.toFixed(1)}%), ` +
      `${result.mismatch} mismatch, ${result.outOfRange} out of range`
  );
  for (const example of result.examples) console.log(`            e.g. ${example}`);
}

function checkClinVar() {
  const { records } = readJson(`clinvar/${GENE}.variants.json`);
  // Group by transcript. Records numbered against different transcripts can sit
  // on different coordinate systems, so the per-transcript split is what tells
  // you whether ClinVar positions are usable wholesale or need filtering.
  const byTranscript = new Map();

  for (const record of Object.values(records)) {
    const title = record.title || "";
    const transcript = /^(N[MP]_\d+\.\d+)/.exec(title)?.[1] ?? "(no transcript in title)";
    if (!byTranscript.has(transcript)) byTranscript.set(transcript, { changes: [], records: 0 });
    const group = byTranscript.get(transcript);
    group.records++;
    const change = parseThreeLetter(/\(p\.[^)]+\)/.exec(title)?.[0]);
    if (change) group.changes.push(change);
  }

  const groups = [...byTranscript].sort((a, b) => b[1].records - a[1].records);
  const all = groups.flatMap(([, g]) => g.changes);
  const totalRecords = Object.keys(records).length;

  console.log(
    `ClinVar: ${totalRecords} records, ${all.length} carry a protein-level change ` +
      `(${totalRecords - all.length} are non-coding or structural)`
  );
  for (const [transcript, group] of groups) {
    console.log(`  ${transcript.padEnd(24)} ${String(group.records).padStart(5)} records, ` +
      `${String(group.changes.length).padStart(5)} with protein change`);
  }
  report("ClinVar, protein-level changes", score(all));
}

function checkGnomad() {
  const { transcriptId, variants } = readJson(`gnomad/${GENE}.variants.json`);
  const changes = variants.map((v) => parseThreeLetter(v.hgvsp)).filter(Boolean);
  console.log(
    `gnomAD: ${variants.length} variants on ${transcriptId}, ` +
      `${changes.length} carry a protein-level change`
  );
  report(`gnomAD, transcript ${transcriptId}`, score(changes));
}

function checkAlphaMissense() {
  const file = `alphafold/${ACCESSION}.alphamissense.csv`;
  if (!fs.existsSync(path.join(FIXTURES, file))) {
    console.log("SKIP        AlphaMissense: not captured for this entry");
    return;
  }
  // protein_variant is column 0, in one-letter form, e.g. "M1A"
  const changes = readText(file)
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => /^([A-Z])(\d+)([A-Z])$/.exec(line.split(",")[0]))
    .filter(Boolean)
    .map((m) => ({ wt: m[1], pos: Number(m[2]) }));
  report("AlphaMissense", score(changes));
}

console.log(`${GENE} (${ACCESSION}), UniProt canonical is ${sequence.length} aa\n`);
checkClinVar();
checkGnomad();
checkAlphaMissense();
