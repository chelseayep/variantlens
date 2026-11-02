import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

const IDLE_STATUS = { protein: 'idle', predictions: 'idle', structure: 'idle', variants: 'idle' };

const EMPTY = {
  protein: null,
  predictions: null,
  structure: null,
  variants: null,
  clinvarMeta: { truncated: false, total: 0 },
  // Per call: 'idle' | 'loading' | 'ready' | 'error'.
  status: IDLE_STATUS,
  // Only set when the page cannot render at all (protein or predictions failed).
  error: null,
};

function messageFor(err) {
  return err.type === 'timeout'
    ? 'Scoring is taking longer than expected. Try again in a moment.'
    : err.message;
}

/**
 * Loads everything the explorer shows for one accession. The protein comes first
 * because the other calls are meaningless without it; predictions, structure and
 * variants then load in parallel. A missing structure or variant list is not fatal.
 *
 * Changing `model` refetches only the predictions, and keeps the previous matrix
 * on screen until the new one arrives. Changing `accession` starts over.
 */
export default function useProtein(accession, model = 'esm2') {
  const [state, setState] = useState(EMPTY);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accession) {
      setState(EMPTY);
      return undefined;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const update = updaterFor(setState, signal);

    setState({ ...EMPTY, status: { ...IDLE_STATUS, protein: 'loading' } });

    (async () => {
      let protein;
      try {
        protein = await api.getProtein(accession, { signal });
      } catch (err) {
        update({ error: messageFor(err), status: { protein: 'error' } });
        return;
      }
      update({
        protein,
        status: { protein: 'ready', structure: 'loading', variants: 'loading' },
      });

      api
        .getStructure(accession, { signal })
        .then((structure) => update({ structure, status: { structure: 'ready' } }))
        .catch(() => update({ status: { structure: 'error' } }));

      api
        .getVariants(accession, { signal })
        .then((body) =>
          update({
            variants: body.variants,
            clinvarMeta: { truncated: Boolean(body.clinvarTruncated), total: body.clinvarTotal ?? 0 },
            status: { variants: 'ready' },
          }),
        )
        .catch(() => update({ variants: [], status: { variants: 'error' } }));
    })();

    return () => controller.abort();
  }, [accession, attempt]);

  const proteinReady = state.status.protein === 'ready';

  useEffect(() => {
    if (!accession || !proteinReady) return undefined;

    const controller = new AbortController();
    const { signal } = controller;
    const update = updaterFor(setState, signal);

    update({ error: null, status: { predictions: 'loading' } });
    api
      .getPredictions(accession, model, { signal })
      .then((predictions) => update({ predictions, status: { predictions: 'ready' } }))
      .catch((err) => update({ error: messageFor(err), status: { predictions: 'error' } }));

    return () => controller.abort();
  }, [accession, model, attempt, proteinReady]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, reload };
}

// Merges a partial state (including a partial `status`) unless the request it
// belongs to has been cancelled.
function updaterFor(setState, signal) {
  return (patch) => {
    if (signal.aborted) return;
    setState((prev) => ({ ...prev, ...patch, status: { ...prev.status, ...patch.status } }));
  };
}
