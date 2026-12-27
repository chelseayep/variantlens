// AlphaFold DB prediction endpoint. The body is a one-element list, same
// shape as fixtures/alphafold/*.prediction.json.

function toStructure(entry) {
  const { entryId, cifUrl, globalMetricValue } = entry;
  if (!entryId || !cifUrl || globalMetricValue == null) {
    throw new Error(`AlphaFold entry ${entryId || ''} is missing required fields`);
  }

  return {
    entryId,
    cifUrl,
    meanPlddt: globalMetricValue,
  };
}

// Confidence file (plddtDocUrl) to per-residue pLDDT, where plddt[i] is
// residue i + 1. Same shape as fixtures/alphafold/*.confidence.json.
function toPlddt(doc) {
  const { residueNumber, confidenceScore } = doc ?? {};
  if (
    !Array.isArray(residueNumber) ||
    residueNumber.length === 0 ||
    residueNumber.length !== confidenceScore?.length
  ) {
    throw new Error('AlphaFold confidence file is malformed');
  }
  const plddt = new Array(Math.max(...residueNumber)).fill(null);
  residueNumber.forEach((n, i) => { plddt[n - 1] = confidenceScore[i]; });
  return plddt;
}

const USER_AGENT = 'variantlens/0.1 (https://github.com/chelseayep/variantlens)';

async function fetchEntry(accession) {
  const url = `https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(accession)}`;
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
  });
  // 404: no structure. 400: not a valid accession (AlphaFold rejects before lookup).
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) {
    throw new Error(`AlphaFold responded ${response.status}`);
  }
  const [entry] = await response.json();
  return entry ?? null;
}

// Null rather than an error: the structure is still usable without the track.
async function fetchPlddt(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json', 'user-agent': USER_AGENT },
    });
    if (!response.ok) throw new Error(`AlphaFold responded ${response.status}`);
    return toPlddt(await response.json());
  } catch (err) {
    console.error(`pLDDT unavailable: ${err.message}`);
    return null;
  }
}

async function getStructure(accession) {
  const entry = await fetchEntry(accession);
  if (!entry) return null;
  const structure = toStructure(entry);
  return { ...structure, plddt: await fetchPlddt(entry.plddtDocUrl) };
}

module.exports = { getStructure, fetchEntry, toPlddt, USER_AGENT };
