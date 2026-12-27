import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { IS_DEMO } from './api/demo';

// GitHub Pages serves only real files, so the static demo routes with #/paths.
const Router = IS_DEMO ? HashRouter : BrowserRouter;


createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
);