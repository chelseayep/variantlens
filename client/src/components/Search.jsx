import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

// UniProt's documented accession format. Mirrors server/src/services/uniprot.js.
const ACCESSION = /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})$/;

// Search.jsx — resolve a gene or protein name to an accession, then report it.
// Loading the protein itself is the page's job.
function Search({ onSearch }) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('idle');
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState(null);
  const controllerRef = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const open = message !== null;

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (e) => {
      if (!rootRef.current?.contains(e.target)) close();
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, [open]);

  function close() {
    setResults([]);
    setMessage(null);
  }

  function choose(accession) {
    close();
    onSearch(accession);
  }

  async function submit(e) {
    e.preventDefault();
    const query = text.trim();
    controllerRef.current?.abort();
    close();
    if (!query) return;
    if (ACCESSION.test(query.toUpperCase())) {
      onSearch(query.toUpperCase());
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus('loading');
    try {
      const { results: found } = await api.searchProteins(query, { signal: controller.signal });
      if (found.length === 1) choose(found[0].accession);
      else if (found.length === 0) setMessage(`No UniProt entry matches “${query}”.`);
      else {
        setResults(found);
        setMessage(`${found.length} matches for “${query}”. Pick one:`);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setMessage(err.message);
    } finally {
      if (controllerRef.current === controller) setStatus('idle');
    }
  }

  return (
    <div className="search" ref={rootRef} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <form className="search-form" onSubmit={submit}>
        <input
          type="text"
          placeholder="Gene, protein name or accession, e.g. BRCA1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Gene, protein name or UniProt accession"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
        />
        <button type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Searching…' : 'Search'}
        </button>
      </form>

      {open && (
        <div className="search-popover" id="search-results">
          <p className="search-message" role="status">
            {message}
          </p>
          {results.length > 0 && (
            <ul className="search-results">
                {results.map((r) => (
                  <li key={r.accession}>
                    <button type="button" onClick={() => choose(r.accession)}>
                      <span className="search-result-title">
                        {r.gene ?? r.accession}
                        <span className="search-result-meta">
                          {r.accession}
                          {r.organism && ` · ${r.organism}`}
                          {r.length != null && ` · ${r.length} aa`}
                        </span>
                      </span>
                      {r.name && <span className="search-result-name">{r.name}</span>}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default Search;
