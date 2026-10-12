import { useEffect, useState } from 'react';
import Search from './components/Search';

// Placeholder: confirms the browser -> vite proxy -> express -> mongo/inference
// chain is wired up. Replace with the search page and dashboard.
export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);
  const [protein, setProtein] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, []);

  async function handleSearch(accession) {
    setError(null);
    setLoading(true);
    setProtein(null);
    setPrediction(null);
    try {
      const proteinResult = await fetch(`/api/proteins/${encodeURIComponent(accession)}`);
      if (!proteinResult.ok) {
        const body = await proteinResult.json();
        setError(body.title ?? 'Protein not found');
        return;
      }
      const proteinJson = await proteinResult.json();
      
      const predictionResult = await fetch(`/api/proteins/${encodeURIComponent(accession)}/predictions?model=blosum62`,
      );
      if (!predictionResult.ok) {
        const body = await predictionResult.json();
        setError(body.title ?? 'Prediction not found');
        return;
      }
      const predictionJson = await predictionResult.json();
      setPrediction(predictionJson);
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
      {error && <p>server unreachable: {error}</p>}
      {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
      {loading && <p>Scoring...</p>}
      {protein && predictions && (
        <Heatmap sequence={protein.sequence} predictions={predictions} />
      )}
    </main>
  );
}
