import { useState } from 'react';
import Search from '../components/Search';
import Heatmap from '../components/Heatmap/Heatmap';
import StructureViewer from '../components/StructureViewer/StructureViewer';
import EvidencePanel from '../components/EvidencePanel/EvidencePanel';

export default function Explorer() {
  const [error, setError] = useState(null);
  const [protein, setProtein] = useState(null);
  const [loading, setLoading] = useState(false);
  const [predictions, setPredictions] = useState(null);
  const [structure, setStructure] = useState(null);
  const [variants, setVariants] = useState(null);
  const [clinvarMeta, setClinvarMeta] = useState({ truncated: false, total: 0 });
  const [selected, setSelected] = useState(null);

  async function handleSearch(accession) {
    setError(null);
    setLoading(true);
    setProtein(null);
    setPredictions(null);
    setStructure(null);
    setVariants(null);
    setClinvarMeta({ truncated: false, total: 0 });
    setSelected(null);
    try {
      const proteinResult = await fetch(`/api/proteins/${encodeURIComponent(accession)}`);
      if (!proteinResult.ok) {
        const body = await proteinResult.json();
        setError(body.title ?? body.error ?? 'Protein not found');
        return;
      }
      const proteinJson = await proteinResult.json();
      setProtein(proteinJson);

      const predictionResult = await fetch(
        `/api/proteins/${encodeURIComponent(accession)}/predictions?model=esm2`,
        // Longer than the server's 60 s, so the server's own error arrives first.
        { signal: AbortSignal.timeout(90_000) },
      );
      if (!predictionResult.ok) {
        const body = await predictionResult.json();
        setError(body.title ?? body.error ?? 'Prediction not found');
        return;
      }
      setPredictions(await predictionResult.json());

      const structureResult = await fetch(
        `/api/proteins/${encodeURIComponent(accession)}/structure`,
      );
      if (structureResult.ok) {
        setStructure(await structureResult.json());
      }

      fetch(`/api/proteins/${encodeURIComponent(accession)}/variants`)
        .then(async (res) => {
          if (!res.ok) throw new Error('Variants unavailable');
          return res.json();
        })
        .then((body) => {
          setVariants(body.variants);
          setClinvarMeta({
            truncated: Boolean(body.clinvarTruncated),
            total: body.clinvarTotal ?? 0,
          });
        })
        .catch(() => {
          setVariants([]);
          setClinvarMeta({ truncated: false, total: 0 });
        });
    } catch (err) {
      setError(
        err.name === 'TimeoutError'
          ? 'Scoring is taking longer than expected. Try again in a moment.'
          : err.message,
      );
    } finally {
      setLoading(false);
    }
  }

  const variantByKey = new Map();
  if (variants) {
    for (const variant of variants) {
      variantByKey.set(`${variant.position}${variant.alt}`, variant);
    }
  }

  return (
    <div className="explorer">
      <header className="explorer-header">
        <div>
          <h1>Explorer</h1>
          <p className="explorer-subtitle">
            Search a UniProt accession to score substitutions and inspect evidence.
          </p>
        </div>
        <Search onSearch={handleSearch} />
      </header>

      {error && <p className="status status-error" role="alert">{error}</p>}
      {loading && (
        <p className="status status-loading" role="status">
          <span className="spinner" aria-hidden="true" /> Scoring sequence…
        </p>
      )}

      {!loading && !protein && !error && (
        <div className="explorer-empty">
          <p>No protein loaded yet.</p>
          <p className="explorer-empty-hint">
            Examples: <button type="button" className="text-button" onClick={() => handleSearch('Q96CV9')}>Q96CV9</button>
            {' · '}
            <button type="button" className="text-button" onClick={() => handleSearch('P38398')}>P38398</button>
          </p>
        </div>
      )}

      {protein && predictions && (
        <div className="explorer-body">
          <div className="protein-meta">
            <div>
              <span className="protein-gene">{protein.gene}</span>
              <span className="protein-id">
                {protein.accession} · {protein.length} aa
              </span>
            </div>
            <div className="protein-flags">
              <span className="flag">{predictions.model}</span>
              {predictions.cached && <span className="flag flag-muted">cached</span>}
              {variants === null && <span className="flag flag-muted">loading variants…</span>}
              {variants && (
                <span className="flag flag-muted">{variants.length} known variants</span>
              )}
            </div>
          </div>

          <section className="panel">
            <div className="panel-heading">
              <h2>Mutational landscape</h2>
              <p>Click a cell to select a substitution. Outlined cells have ClinVar or gnomAD data.</p>
            </div>
            <Heatmap
              sequence={protein.sequence}
              predictions={predictions}
              variantByKey={variantByKey}
              selected={selected}
              setSelected={setSelected}
            />
          </section>

          <div className="explorer-split">
            <section className="panel">
              <div className="panel-heading">
                <h2>Evidence</h2>
                <p>
                  {selected
                    ? 'Predicted score plus ClinVar / gnomAD for the selected cell.'
                    : 'Select a heatmap cell to inspect evidence.'}
                </p>
              </div>
              {selected ? (
                <EvidencePanel
                  selected={selected}
                  sequence={protein.sequence}
                  predictions={predictions}
                  variantByKey={variantByKey}
                  clinvarTruncated={clinvarMeta.truncated}
                  clinvarTotal={clinvarMeta.total}
                />
              ) : (
                <p className="panel-placeholder">No residue selected.</p>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Structure</h2>
                <p>AlphaFold model coloured by pLDDT. Selection follows the heatmap.</p>
              </div>
              {structure ? (
                <StructureViewer
                  cifUrl={structure.cifUrl}
                  selectedPosition={selected?.position ?? null}
                />
              ) : (
                <p className="panel-placeholder">No AlphaFold structure for this accession.</p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
