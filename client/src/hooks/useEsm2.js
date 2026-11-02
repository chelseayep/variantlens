import { useEffect, useState } from 'react';
import { api } from '../api/client';


export default function useEsm2(accession, current) {
  const own = current?.model === 'esm2' ? current : null;
  // Keyed by the accession it was requested for, not the one in the response.
  const [fetched, setFetched] = useState({ accession: null, matrix: null });
  const haveFetched = fetched.accession === accession && fetched.matrix != null;

  useEffect(() => {
    if (own || haveFetched) return undefined;
    const controller = new AbortController();
    api
      .getPredictions(accession, 'esm2', { signal: controller.signal })
      .then((matrix) => setFetched({ accession, matrix }))
      .catch(() => {});
    return () => controller.abort();
  }, [accession, own, haveFetched]);

  return own ?? (haveFetched ? fetched.matrix : null);
}
