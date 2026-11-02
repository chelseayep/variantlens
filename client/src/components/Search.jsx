import { useState } from 'react';

// Search.jsx — report the typed accession, do not fetch here
function Search({ onSearch }) {
  const [accession, setAccession] = useState('');

  return (
    <form
      className="search-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(accession.trim());
      }}
    >
      <input
        type="text"
        placeholder="UniProt accession, e.g. Q96CV9"
        value={accession}
        onChange={(e) => setAccession(e.target.value)}
        aria-label="UniProt accession"
      />
      <button type="submit">Search</button>
    </form>
  );
}

export default Search;
