import { useState } from 'react';
import Search from './components/Search';
import Heatmap from './components/Heatmap/Heatmap';
import StructureViewer from './components/StructureViewer/StructureViewer';


export default function App() {
  const [error, setError] = useState(null);
  const [protein, setProtein] = useState(null);
  const [loading, setLoading] = useState(false);
  const [predictions, setPredictions] = useState(null);
  const [structure, setStructure] = useState(null);

  async function handleSearch(accession) {
    setError(null);
    setLoading(true);
    setProtein(null);
    setPredictions(null);
    setStructure(null);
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
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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
          </p>
          <Heatmap sequence={protein.sequence} predictions={predictions} />
          {structure && <StructureViewer cifUrl={structure.cifUrl} />}
        </>
      )}
    </main>
  );
}
