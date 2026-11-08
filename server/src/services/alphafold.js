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

const USER_AGENT = 'it5007-variant-explorer/0.1 (group4@example.com)';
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

async function getStructure(accession) {
  const entry = await fetchEntry(accession);
  return entry ? toStructure(entry) : null;
}

module.exports = { getStructure, fetchEntry, USER_AGENT };