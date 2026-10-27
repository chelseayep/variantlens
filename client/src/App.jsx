import { useState } from 'react';
import Search from './components/Search';
import Heatmap from './components/Heatmap/Heatmap';
import StructureViewer from './components/StructureViewer/StructureViewer';
import EvidencePanel from './components/EvidencePanel/EvidencePanel';

export default function App() {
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
        `/api/proteins/${encodeURIComponent(accession)}/predictions?model=blosum62`,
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

      // Fire-and-forget: heatmap/structure should not wait on ClinVar/gnomAD.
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
      setError(err.message);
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
    <main>
      <h1>Protein Variant Effect Explorer</h1>
      <Search onSearch={handleSearch} />
      {error && <p>{error}</p>}
      {loading && <p>Scoring...</p>}
      {protein && predictions && (
        <>
          <p>
            {protein.gene} ({protein.accession}), {protein.length} aa · {predictions.model}
            {predictions.cached ? ' · cached' : ''}
            {variants === null ? ' · loading variants…' : ''}
          </p>
          <Heatmap
            sequence={protein.sequence}
            predictions={predictions}
            variantByKey={variantByKey}
            selected={selected}
            setSelected={setSelected}
          />
          {selected && (
            <EvidencePanel
              selected={selected}
              sequence={protein.sequence}
              predictions={predictions}
              variantByKey={variantByKey}
              clinvarTruncated={clinvarMeta.truncated}
              clinvarTotal={clinvarMeta.total}
            />
          )}
          {structure 
          && <StructureViewer 
          cifUrl={structure.cifUrl}
          selectedPosition={selected?.position??null} />}
        </>
      )}
    </main>
  );
}
