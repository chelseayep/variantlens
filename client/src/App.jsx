import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import Explorer from './pages/Explorer';
import About from './pages/About';
import NotFound from './pages/NotFound';
import { IS_DEMO } from './api/demo';

const REPO_URL = 'https://github.com/chelseayep/variantlens';

const navClass = ({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link');

export default function App() {
  return (
    <div className="app-shell">
      {IS_DEMO && (
        <div className="demo-banner" role="note">
          Static demo: TP53, BRCA1, KRAS, PTEN and CFTR are preloaded with real ESM-2, AlphaMissense, ClinVar and
          gnomAD data. <a href={REPO_URL}>Run it locally with Docker</a> to score any protein live.
        </div>
      )}
      <header className="app-header">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <p className="brand-name">VariantLens</p>
          </div>
        </Link>
        <nav className="app-nav" aria-label="Primary">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <NavLink to="/about" className={navClass}>
            About
          </NavLink>
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/protein/:accession" element={<Explorer />} />
          <Route path="/about" element={<About />} />
          <Route path="/info" element={<Navigate to="/about" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <span>VariantLens · <a href={REPO_URL}>GitHub</a> · Apache-2.0</span>
      </footer>
    </div>
  );
}
