// Thin wrapper over fetch for the Express API. Every call either resolves to
// parsed JSON or throws an ApiError, so components never check `res.ok`.

export class ApiError extends Error {
  constructor(message, { status = null, type = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.type = type;
  }
}

// The server reports failures as `{ type, title, status }`.
async function errorFrom(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON error page, e.g. from a proxy.
  }
  return new ApiError(body?.title ?? body?.error ?? `Request failed (${response.status})`, {
    status: response.status,
    type: body?.type ?? null,
  });
}

/**
 * GET a JSON resource. `signal` cancels the request (rejects with an AbortError);
 * `timeoutMs` gives up after that long and rejects with an ApiError of type 'timeout'.
 */
export async function getJson(path, { signal, timeoutMs } = {}) {
  const controller = new AbortController();
  const forwardAbort = () => controller.abort(signal.reason);
  if (signal?.aborted) forwardAbort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  let timedOut = false;
  const timer = timeoutMs
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
    : null;

  try {
    const response = await fetch(path, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw await errorFrom(response);
    return await response.json();
  } catch (err) {
    if (timedOut) {
      throw new ApiError(`No response after ${Math.round(timeoutMs / 1000)} s`, { type: 'timeout' });
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

const proteinPath = (accession) => `/api/proteins/${encodeURIComponent(accession)}`;

export const api = {
  getProtein: (accession, options) => getJson(proteinPath(accession), options),
  getPredictions: (accession, model, options) =>
    getJson(`${proteinPath(accession)}/predictions?model=${encodeURIComponent(model)}`, {
      // A cold ESM-2 run on a long protein takes ~10 s. Longer than the
      // server's own 60 s limit, so the server's error arrives first.
      timeoutMs: 90_000,
      ...options,
    }),
  getStructure: (accession, options) => getJson(`${proteinPath(accession)}/structure`, options),
  getVariants: (accession, options) => getJson(`${proteinPath(accession)}/variants`, options),
  searchProteins: (query, options) =>
    getJson(`/api/search?q=${encodeURIComponent(query)}`, { timeoutMs: 20_000, ...options }),
};
