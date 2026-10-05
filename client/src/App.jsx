import { useEffect, useState } from 'react';

// Placeholder: confirms the browser -> vite proxy -> express -> mongo/inference
// chain is wired up. Replace with the search page and dashboard.
export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main>
      <h1>Protein Variant Effect Explorer</h1>
      {error && <p>server unreachable: {error}</p>}
      {health && <pre>{JSON.stringify(health, null, 2)}</pre>}
    </main>
  );
}
