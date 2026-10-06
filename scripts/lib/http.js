// Shared HTTP helpers for the scripts in this directory.

const CONTACT_EMAIL = process.env.NCBI_EMAIL || "group4@example.com";
const USER_AGENT = `it5007-variant-explorer/0.1 (${CONTACT_EMAIL})`;
const NCBI_TOOL = "it5007-variant-explorer";

const TIMEOUT_MS = 30000;
const MAX_ATTEMPTS = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      if (attempt < MAX_ATTEMPTS) await sleep(1000 * attempt);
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

async function getText(url, options = {}) {
  const response = await request(url, options);
  return response.text();
}

async function sizeOf(url) {
  const response = await request(url, { method: "HEAD" });
  return Number(response.headers.get("content-length") || 0);
}

module.exports = {
  CONTACT_EMAIL,
  NCBI_TOOL,
  USER_AGENT,
  getJson,
  getText,
  request,
  sizeOf,
  sleep,
};
