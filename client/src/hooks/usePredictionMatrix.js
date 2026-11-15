import { useEffect, useState } from 'react';
import { api } from '../api/client';

/**
 * The `model` matrix for `accession`: reuses `current` when the heatmap already
 * shows that model, otherwise fetches it. `unavailable` is true once the server
 * has said there is none, e.g. AlphaMissense for a non-human protein.
 */
export default function usePredictionMatrix(accession, model, current) {
  const own = current?.model === model ? current : null;
  const key = `${accession}:${model}`;
  // Keyed by what was requested, not by what the response says.
  const [fetched, setFetched] = useState({ key: null, matrix: null });
  const haveFetched = fetched.key === key;

  useEffect(() => {
    if (own || haveFetched) return undefined;
    const controller = new AbortController();
    api
      .getPredictions(accession, model, { signal: controller.signal })
      .then((matrix) => setFetched({ key, matrix }))
      .catch((err) => {
        if (err.name !== 'AbortError') setFetched({ key, matrix: null });
      });
    return () => controller.abort();
  }, [accession, model, key, own, haveFetched]);

  if (own) return { matrix: own, unavailable: false };
  return { matrix: haveFetched ? fetched.matrix : null, unavailable: haveFetched && !fetched.matrix };
}