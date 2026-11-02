import { useState } from 'react';
import Explorer from './pages/Explorer';
import Info from './pages/Info';

const PAGES = [
  { id: 'explorer', label: 'Explorer' },
  { id: 'info', label: 'Info' },
];

export default function App() {
  const [page, setPage] = useState('explorer');

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <p className="brand-name">Variant Effect Explorer</p>
            <p className="brand-tag">Sequence · structure · clinical evidence</p>
          </div>
        </div>
        <nav className="app-nav" aria-label="Primary">
          {PAGES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={page === id ? 'nav-link is-active' : 'nav-link'}
              onClick={() => setPage(id)}
              aria-current={page === id ? 'page' : undefined}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {page === 'explorer' ? <Explorer /> : <Info />}
      </main>

      <footer className="app-footer">
        <span>IT5007 course project · Group 4</span>
        <span>Phase 3 complete · mid-stage review</span>
      </footer>
    </div>
  );
}
