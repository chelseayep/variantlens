import { useEffect, useState } from 'react';
import { api } from '../api/client';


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