import { useMemo, useState } from 'react';
import Search from '../components/Search';
import Heatmap from '../components/Heatmap/Heatmap';
import StructureViewer from '../components/StructureViewer/StructureViewer';
import EvidencePanel from '../components/EvidencePanel/EvidencePanel';
import useProtein from '../hooks/useProtein';
import { ViewStateProvider, useViewState } from '../state/ViewState';

export default function Explorer() {
  const [accession, setAccession] = useState(null);
  const { protein, predictions, structure, variants, clinvarMeta, status, error, reload } =
    useProtein(accession);

  function handleSearch(next) {
    if (!next) return;
    // Searching the same accession again retries it, e.g. after a timeout.
    if (next === accession) reload();
    else setAccession(next);
  }

  const loadingMessage =
    status.protein === 'loading'
      ? 'Loading protein…'
      : status.predictions === 'loading'
        ? 'Scoring sequence…'
        : null;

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
      {loadingMessage && (
        <p className="status status-loading" role="status">
          <span className="spinner" aria-hidden="true" /> {loadingMessage}
        </p>
      )}

      {!loadingMessage && !protein && !error && (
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
        <ViewStateProvider key={accession}>
          <ProteinView
            protein={protein}
            predictions={predictions}
            structure={structure}
            variants={variants}
            clinvarMeta={clinvarMeta}
            status={status}
          />
        </ViewStateProvider>
      )}
    </div>
  );
}

function ProteinView({ protein, predictions, structure, variants, clinvarMeta, status }) {
  const { selection } = useViewState();

  const variantByKey = useMemo(() => {
    const byKey = new Map();
    for (const variant of variants ?? []) {
      byKey.set(`${variant.position}${variant.alt}`, variant);
    }
    return byKey;
  }, [variants]);

  return (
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
          {status.variants === 'loading' && <span className="flag flag-muted">loading variants…</span>}
          {status.variants === 'error' && <span className="flag flag-muted">variants unavailable</span>}
          {status.variants === 'ready' && (
            <span className="flag flag-muted">{variants.length} known variants</span>
          )}
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <h2>Mutational landscape</h2>
          <p>Click a cell to select a substitution. Outlined cells have ClinVar or gnomAD data.</p>
        </div>
        <Heatmap sequence={protein.sequence} predictions={predictions} variantByKey={variantByKey} />
      </section>

      <div className="explorer-split">
        <section className="panel">
          <div className="panel-heading">
            <h2>Evidence</h2>
            <p>
              {selection?.alt
                ? 'Predicted score plus ClinVar / gnomAD for the selected cell.'
                : 'Select a heatmap cell to inspect evidence.'}
            </p>
          </div>
          {selection && !selection.alt && (
            <p className="panel-placeholder">
              Residue {protein.sequence[selection.position - 1]}
              {selection.position} selected. Pick a substitution in its highlighted heatmap
              column.
            </p>
          )}
          {selection?.alt ? (
            <EvidencePanel
              sequence={protein.sequence}
              predictions={predictions}
              variantByKey={variantByKey}
              clinvarTruncated={clinvarMeta.truncated}
              clinvarTotal={clinvarMeta.total}
            />
          ) : (
            !selection && <p className="panel-placeholder">No residue selected.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <h2>Structure</h2>
            <p>AlphaFold model coloured by pLDDT. Click a residue to find it in the heatmap.</p>
          </div>
          {structure ? (
            <StructureViewer cifUrl={structure.cifUrl} />
          ) : (
            <p className="panel-placeholder">
              {status.structure === 'loading'
                ? 'Loading structure…'
                : 'No AlphaFold structure for this accession.'}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
