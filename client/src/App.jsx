import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Explorer from './pages/Explorer';
import Info from './pages/Info';
import NotFound from './pages/NotFound';

export default function App() {
  const { pathname } = useLocation();
  const onExplorer = pathname === '/' || pathname.startsWith('/protein/');

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <p className="brand-name">VariantLens</p>
          </div>
        </Link>
        <nav className="app-nav" aria-label="Primary">
          <Link
            to="/"
            className={onExplorer ? 'nav-link is-active' : 'nav-link'}
            aria-current={onExplorer ? 'page' : undefined}
          >
            Explorer
          </Link>
          <NavLink to="/info" className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}>
            Info
          </NavLink>
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/protein/:accession" element={<Explorer />} />
          <Route path="/info" element={<Info />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="app-footer">
        <span>IT5007 course project · Group 4</span>
      </footer>
    </div>
  );
}