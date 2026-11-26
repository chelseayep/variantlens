import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Search from '../components/Search';
import Heatmap from '../components/Heatmap/Heatmap';
import StructureViewer from '../components/StructureViewer/StructureViewer';
import { ColorBySelect, ColorLegend } from '../components/StructureViewer/ColorBy';
import EvidencePanel from '../components/EvidencePanel/EvidencePanel';
import Filters from '../components/Filters/Filters';
import CustomTracks from '../components/CustomTracks/CustomTracks';
import ScorerToggle, { SCORERS } from '../components/ScorerToggle/ScorerToggle';
import ScoreComparison from '../components/ScoreComparison/ScoreComparison';
import SequenceNavigator from '../components/Tracks/SequenceNavigator';
import SaveMenu from '../components/SaveShare/SaveMenu';
import ShareMenu from '../components/SaveShare/ShareMenu';
import useProtein from '../hooks/useProtein';
import usePredictionMatrix from '../hooks/usePredictionMatrix';
import useFilteredVariants from '../hooks/useFilteredVariants';
import { residueColoring } from '../lib/residueColoring';
import { decodeViewPath, viewPath, viewQuery } from '../lib/viewLink';
import { ViewStateProvider, useViewState } from '../state/ViewState';
import SequenceTracks from '../components/Tracks/SequenceTracks'

export default function Explorer() {
  const accession = useParams().accession.toUpperCase();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // A shared link or saved view to restore once its protein has loaded.
  const [pendingView, setPendingView] = useState(() =>
    decodeViewPath(accession, searchParams.toString()),
  );
  // Bumped to remount the view state when a saved view of the same protein opens.
  const [viewKey, setViewKey] = useState(0);
  const [model, setModel] = useState(pendingView.model);

  // A new protein (search, link, back button) restores whatever view its URL
  // carries. Within one protein the URL follows the view, not the other way.
  useEffect(() => {
    const view = decodeViewPath(accession, searchParams.toString());
    setPendingView(view);
    setModel(view.model);
  }, [accession]);

  const { protein, predictions, structure, variants, clinvarMeta, status, error, reload } =
    useProtein(accession, model);

  // AlphaMissense covers human proteins only, so a link asking for it on
  // anything else falls back to ESM-2.
  useEffect(() => {
    if (model === 'alphamissense' && status.predictions === 'error') setModel('esm2');
  }, [model, status.predictions]);

  function handleSearch(next) {
    const acc = next?.trim().toUpperCase();
    if (!acc) return;
    // Searching the same accession again retries it, e.g. after a timeout.
    if (acc === accession) reload();
    else navigate(`/protein/${acc}`);
  }

  function openView(view) {
    navigate(viewPath(view));
    // Another protein is restored by the accession effect. Setting state here
    // would remount the current protein first, and its URL write would win.
    if (view.accession === accession) {
      setPendingView(view);
      setModel(view.model);
      setViewKey((k) => k + 1);
    }
  }

  const initialView =
    protein && pendingView?.accession === protein.accession.toUpperCase()
      ? {
          ...pendingView,
          selection:
            pendingView.selection?.position <= protein.length ? pendingView.selection : null,
          range: pendingView.range?.to <= protein.length ? pendingView.range : null,
        }
      : null;

  // Switching scorer keeps the old heatmap up, so only the first load needs a banner.
  const loadingMessage =
    status.protein === 'loading'
      ? 'Loading protein…'
      : status.predictions === 'loading' && !predictions
        ? 'Scoring sequence…'
        : null;

  return (
    <div className="explorer">
      <header className="explorer-header">
        <div>
          <h1>Explorer</h1>
          <p className="explorer-subtitle">
            Search a gene, protein name or UniProt accession to score substitutions and inspect
            evidence.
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

      {/* For one render after navigating, the hook still holds the previous protein. */}
      {protein && predictions && protein.accession.toUpperCase() === accession && (
        <ViewStateProvider
          key={`${accession}:${viewKey}`}
          storageKey={`ve.customTracks.${protein.accession}`}
          initial={initialView}
        >
          <ProteinView
            initialColorMode={initialView?.colorMode}
            onOpenView={openView}
            protein={protein}
            predictions={predictions}
            structure={structure}
            variants={variants}
            clinvarMeta={clinvarMeta}
            status={status}
            model={model}
            onModelChange={setModel}
          />
        </ViewStateProvider>
      )}
    </div>
  );
}

function ProteinView({
  initialColorMode,
  onOpenView,
  protein,
  predictions,
  structure,
  variants,
  clinvarMeta,
  status,
  model,
  onModelChange,
}) {
  const { selection, filters, setFilters, visibleRange } = useViewState();
  const sequence = protein.sequence;

  const variantByKey = useMemo(() => {
    const byKey = new Map();
    for (const variant of variants ?? []) {
      byKey.set(`${variant.position}${variant.alt}`, variant);
    }
    return byKey;
  }, [variants]);

  const esm2 = usePredictionMatrix(protein.accession, 'esm2', predictions).matrix;
  const am = usePredictionMatrix(protein.accession, 'alphamissense', predictions);
  const alphaMissense = am.matrix;
  // While a new scorer loads, `predictions` is still the previous one, so the
  // heatmap stays up and labels follow `predictions.model`, not `model`.
  const filter = useFilteredVariants({ matrix: predictions, alphaMissense, sequence, variantByKey });
  const scorer = SCORERS.find((s) => s.id === predictions.model);

  // The structure is always coloured from ESM-2, so it doesn't change when
  // switching scorers.
  const [colorMode, setColorMode] = useState(initialColorMode ?? 'mean');
  const selectedAlt = selection?.alt ?? null;
  const effectiveColorMode = colorMode === 'alt' && !selectedAlt ? 'mean' : colorMode;
  const coloring = useMemo(
    () => residueColoring({ matrix: esm2, sequence, mode: effectiveColorMode, alt: selectedAlt }),
    [esm2, sequence, effectiveColorMode, selectedAlt],
  );

  const view = useMemo(
    () => ({ accession: protein.accession, model, selection, filters, colorMode, range: visibleRange }),
    [protein.accession, model, selection, filters, colorMode, visibleRange],
  );

  // Keep the address bar on the current view, so a refresh or a copied URL
  // reopens it. replace, so slider drags don't fill the back history.
  const [, setSearchParams] = useSearchParams();
  const query = viewQuery(view);
  useEffect(() => {
    setSearchParams(query, { replace: true });
    // Not a dependency: setSearchParams changes identity whenever the URL does.
  }, [query]);

  function changeModel(next) {
    // Score cut-offs mean different things on different scorers.
    setFilters({ scoreRange: null });
    onModelChange(next);
  }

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
          <span className="flag">{scorer?.label ?? predictions.model}</span>
          {predictions.cached && <span className="flag flag-muted">cached</span>}
          {status.variants === 'loading' && <span className="flag flag-muted">loading variants…</span>}
          {status.variants === 'error' && <span className="flag flag-muted">variants unavailable</span>}
          {status.variants === 'ready' && (
            <span className="flag flag-muted">{variants.length} known variants</span>
          )}
        </div>
        <div className="view-actions">
          <SaveMenu view={view} gene={protein.gene} sequence={sequence} onOpen={onOpenView} />
          <ShareMenu view={view} sequence={sequence} />
        </div>
      </div>

      <section className="panel">
        <div className="panel-heading panel-heading-row">
          <div>
            <h2>Mutational landscape</h2>
            <p>Click a cell to select a substitution, or a residue letter to select the whole column.</p>
          </div>
          <ScorerToggle
            value={model}
            onChange={changeModel}
            busy={status.predictions === 'loading'}
            disabledIds={am.unavailable ? ['alphamissense'] : []}
          />
        </div>
        <SequenceNavigator length={sequence.length} />
        <SequenceTracks
        sequence={sequence}
        features={protein.features}
        plddt={structure?.plddt ?? null}
        variants={variants ?? []}
        predictions={predictions}
      />
        <Heatmap
          sequence={sequence}
          predictions={predictions}
          variantByKey={variantByKey}
          filter={filter}
        />
      </section>

      <CustomTracks sequence={sequence} />

      <Filters
        matrix={predictions}
        sequence={sequence}
        result={filter}
        alphaMissenseAvailable={Boolean(alphaMissense)}
        alphaMissenseUnavailable={am.unavailable}
      />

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
              Residue {sequence[selection.position - 1]}
              {selection.position} selected. Pick a substitution in its highlighted heatmap
              column.
            </p>
          )}
          {selection?.alt ? (
            <EvidencePanel
              sequence={sequence}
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
          <div className="panel-heading panel-heading-row">
            <div>
              <h2>Structure</h2>
              <p>
                AlphaFold model. Click a residue to find it in the heatmap.
                {coloring && model !== 'esm2' && ' Colours use ESM-2 whichever scorer is shown above.'}
              </p>
            </div>
            <ColorBySelect value={effectiveColorMode} onChange={setColorMode} alt={selectedAlt} />
          </div>
          {structure ? (
            <>
              <StructureViewer cifUrl={structure.cifUrl} residueColors={coloring?.colors ?? null} />
              <ColorLegend legend={coloring?.legend ?? null} />
            </>
          ) : (
            <p className="panel-placeholder">
              {status.structure === 'loading'
                ? 'Loading structure…'
                : 'No AlphaFold structure for this accession.'}
            </p>
          )}
        </section>
      </div>

      <section className="panel panel-spaced">
        <div className="panel-heading">
          <h2>ESM-2 vs AlphaMissense</h2>
          <p>
            One dot per substitution. Shaded corners are where the two scorers disagree. Click a dot
            to select it everywhere.
          </p>
        </div>
        {esm2 && alphaMissense ? (
          <ScoreComparison
            esm2={esm2}
            alphaMissense={alphaMissense}
            sequence={sequence}
            variantByKey={variantByKey}
            filter={filter}
          />
        ) : (
          <p className="panel-placeholder">
            {am.unavailable ? 'No AlphaMissense scores for this protein.' : 'Loading scores…'}
          </p>
        )}
      </section>
    </div>
  );
}
