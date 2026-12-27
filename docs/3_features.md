# 3. Features

This page lists what has been built, split into front-end and back-end features, followed by software-engineering aspects, features that were planned but not built, and all borrowed code and libraries.

---

## Front-end features

### Navigation and routing

| Feature | Details | Code |
|---|---|---|
| Client-side routing (React Router 7) | Landing (`/`), Explorer (`/protein/:accession`), About (`/about`), a redirect from the old `/info` route, and a 404 page with a link back to search. The active page is highlighted in the navigation bar. | `App.jsx`, `pages/` |
| Deep-linkable view state | The scorer, selected substitution, visible range, 3D colour mode and all six filter values are written to the URL as the user works, for example `/protein/P38398?pos=1699&alt=W&from=1640&to=1863&stars=2`. Opening that link in a fresh tab restores the same view. Only non-default values are written, and malformed values are dropped on read. | `lib/viewLink.js` |
| History-friendly updates | Frequent changes (slider drags) replace the current history entry so the back button stays useful; a new protein or opening a saved view pushes a new entry. | `pages/Explorer.jsx` |
| Refresh-safe deep links | The production nginx config falls back to `index.html`, so refreshing `/protein/...` works. | `client/nginx.conf` |

### Search and loading

| Feature | Details | Code |
|---|---|---|
| Accession search | Search from the landing page or the explorer header. Input is trimmed and upper-cased; empty input is ignored. Searching the current protein again retries it (for example after a timeout). | `components/Search.jsx` |
| Name search | A gene symbol (`brca1`) or protein name (`optineurin`) is resolved through UniProt. An exact human gene opens straight away; otherwise a list of reviewed matches appears, human first, with accession, organism and length. No match shows an inline message. Results are cached in MongoDB for a week. | `components/Search.jsx`, `services/search.js` |
| Example proteins | One-click links to OPTN (small, well-folded) and BRCA1 (large, heavily annotated in ClinVar). | `pages/Landing.jsx` |
| Staged, cancellable loading | The protein loads first, then predictions, structure and variants load in parallel, each with its own status. Panels appear as their data arrives. Navigating away cancels in-flight requests (`AbortController`), so a slow response for an old protein can never overwrite a new one. | `hooks/useProtein.js` |
| Timeouts and errors | A 90 s client timeout on scoring with a clear "try again" message. A missing structure or variant list shows an explanatory placeholder instead of breaking the page. | `api/client.js` |

### Mutational landscape

| Feature | Details | Code |
|---|---|---|
| 20 × L heatmap | One row per alternative amino acid, one column per residue. The colour scale and legend follow the active scorer (diverging for ESM-2, benign-to-pathogenic for AlphaMissense). Substitutions that have a ClinVar or gnomAD record are outlined. | `components/Heatmap/` |
| Cell and column selection | Clicking a cell selects that substitution; clicking a residue letter selects the whole position. A selection made elsewhere (3D, scatter, tracks) scrolls the heatmap horizontally to the selected column. | `components/Heatmap/` |
| Scorer toggle | Switch between live ESM-2 and precomputed AlphaMissense. The previous heatmap stays on screen with a spinner while the new matrix loads. AlphaMissense is disabled for proteins it does not cover, and a shared link that asks for it on such a protein falls back to ESM-2. | `components/ScorerToggle/` |
| Zoomable sequence navigator | A ruler over the whole sequence with a window over the visible range. Drag the window to pan, drag its edges to resize, click outside it to jump, and Ctrl/⌘ + scroll (or trackpad pinch) to zoom around the cursor. It is keyboard-operable (arrow keys, Shift for steps of 10) and exposed as an ARIA slider. The heatmap, tracks and 3D camera all follow the visible range. | `components/Tracks/SequenceNavigator.jsx`, `lib/range.js` |
| Annotation tracks | Five tracks on the same residue axis: **pLDDT** (AlphaFold confidence bands), **Features** (UniProt domains packed into non-overlapping lanes, single-residue sites as ticks), **ClinVar** (lollipops coloured by the most severe class, height by record count), **gnomAD AF** (log-scale bars) and **mean predicted score**. Each has hover tooltips and click-to-select. | `components/Tracks/`, `lib/tracks.js` |

### 3D structure

| Feature | Details | Code |
|---|---|---|
| Embedded Mol\* viewer | The AlphaFold model, coloured by pLDDT by default. | `components/StructureViewer/` |
| Two-way linking | Clicking a residue in 3D selects it everywhere; selecting a residue anywhere else highlights it in 3D and moves the camera to it. Zooming the sequence navigator frames that segment of the structure. | `StructureViewer.jsx` |
| Colour-by modes | Five modes, implemented as a custom Mol\* colour theme: pLDDT, mean of the 19 substitutions, worst substitution, fraction of substitutions predicted damaging, and "substitution to X at every residue" for the currently selected amino acid. Each mode shows its own legend. | `lib/residueColoring.js`, `residueColorTheme.js`, `ColorBy.jsx` |
| Custom-track overpaint | Residues in a user's custom tracks are painted in the track's colour on top of the base colouring. | `StructureViewer.jsx` |

### Filters

| Feature | Details | Code |
|---|---|---|
| Six linked filters | Predicted score range; AlphaMissense pathogenicity; gnomAD allele frequency (log scale); data source (All, ClinVar, gnomAD, Both, Prediction only); ClinVar classification; minimum ClinVar review stars (0 to 4). | `components/Filters/` |
| In-house dual-handle slider | One reusable `RangeSlider` component drives every range filter. | `components/Filters/RangeSlider.jsx` |
| Preset bands | One-click bands per scorer: Likely damaging / Uncertain / Likely tolerated for ESM-2, and the published Likely benign / Ambiguous / Likely pathogenic classes for AlphaMissense. | `lib/filters.js` |
| Applied everywhere at once | Substitutions that fail are dimmed in the heatmap and faded in the scatter plot. A badge shows the pass count (for example "42 of 35,397 substitutions"), with a Reset button. Filtering runs client-side in one memoised pass, so no request is sent per slider movement. | `hooks/useFilteredVariants.js` |

### Evidence and comparison

| Feature | Details | Code |
|---|---|---|
| Evidence panel | For the selected substitution: predicted score, percentile among all substitutions in the protein, ClinVar headline classification and review status, every ClinVar record with a link to its NCBI page, and gnomAD allele frequency with allele count. It warns when the ClinVar list for a very large gene was truncated. | `components/EvidencePanel/` |
| ESM-2 vs AlphaMissense scatter | One dot per substitution, drawn on a high-DPI canvas that resizes with the window. Dots are coloured by ClinVar class, and the regions where the two models disagree are shaded. It reports Spearman ρ, the number of disagreeing substitutions and counts per ClinVar class. Hovering shows the nearest point; clicking selects it everywhere. | `components/ScoreComparison/`, `lib/stats.js` |

### Custom tracks ("map your residues")

| Feature | Details | Code |
|---|---|---|
| Upload form | A modal where the user pastes a list or uploads a `.csv`, `.tsv` or `.txt` file (up to 1 MB), names the track and picks a colour (preset swatches or a free colour picker). | `components/CustomTracks/AddTrackModal.jsx` |
| Flexible input | Positions (`98`), ranges (`120-180`), one-letter substitutions (`E50K`) and HGVS three-letter substitutions (`p.Glu50Lys`), each with an optional label. Header rows, blank lines and `#` comments are skipped. | `lib/hgvs.js` |
| Line-by-line JavaScript validation | Each line is checked as the user types, against the loaded sequence: unreadable syntax, unknown amino acid codes, backwards ranges, positions outside 1 to L, and reference mismatches (for example "position 50 is Q, not E"). Errors are listed with line numbers, and the valid lines can still be kept. The track name is required. A "Load example" button generates a sample that includes two deliberately bad lines. | `lib/hgvs.js`, `lib/customTracks.js` |
| Mirrored on every view | Tracks are drawn on their own strip, outlined on heatmap cells and columns, and painted onto the 3D structure. They can be hidden, shown or deleted, and they persist per protein in `localStorage`. | `components/CustomTracks/` |

### Save and share

| Feature | Details | Code |
|---|---|---|
| Share menu | The deep link for the current view, a Copy button with a manual-copy fallback for browsers that block the clipboard, and chips listing what the link includes. | `components/SaveShare/ShareMenu.jsx` |
| Saved views | Name and save the current view, then reopen or delete it later, across proteins. Up to 50 views are stored in `localStorage`, with an error message if the browser blocks storage. | `components/SaveShare/SaveMenu.jsx`, `lib/savedViews.js` |

### Content and accessibility

| Feature | Details |
|---|---|
| Landing page | Pitch, search, examples, use cases and data-source cards. |
| About page | Collapsible sections covering background, a feature guide, what each data source is, how we use it, how to read it, academic references, and an architecture summary. |
| Accessibility | ARIA roles on custom controls (radio groups, sliders, dialog), labelled inputs, Escape closes the modal, focus moves into forms when they open, and visible status and alert regions for loading and errors. |
| Consistent UI kit | One set of colour scales (`lib/colors.js`), one typeface (Mulish), and shared button, popover and slider components. |

---

## Back-end features

### Multi-service architecture

| Feature | Details | Code |
|---|---|---|
| REST API (Express) | Four protein endpoints plus a health check, with one error shape (`{ type, title, status }`): 404 when a source has no data, 502 when an upstream call fails. Documented in OpenAPI. | `server/src/routes/`, [`api.yaml`](api.yaml) |
| Live ML inference service (FastAPI + PyTorch) | ESM-2 650M (`facebook/esm2_t33_650M_UR50D`) scores the full 20 × L matrix in one forward pass using wild-type marginal log-likelihood ratios. Weights load once at start-up. The model is configurable through `ESM_MODEL`, so development can use the 35M model. | `inference/app/` |
| Routing through several back-end technologies | One prediction request goes browser → Express → MongoDB (cache check) → FastAPI → PyTorch → back to MongoDB → browser. | `services/predictions.js` |
| Health endpoint | Reports whether MongoDB and the inference service are up, which is useful during the first-boot model download. | `server/src/index.js` |

### Third-party API integration

| Source | Protocol | What we retrieve | Code |
|---|---|---|---|
| UniProt | REST (JSON) | Canonical sequence, gene, taxon, 9 feature types (domains, regions, sites, PTMs, transmembrane, coiled coils, motifs) | `services/uniprot.js` |
| AlphaFold DB | REST (JSON) | Model metadata, mmCIF URL, per-residue pLDDT | `services/alphafold.js` |
| AlphaMissense | CSV via AlphaFold DB | Precomputed pathogenicity for every substitution, parsed into a 20 × L matrix | `services/alphamissense.js` |
| gnomAD v4 | GraphQL | MANE Select transcript for the gene, then allele counts and frequencies on that transcript | `services/gnomad.js` |
| NCBI ClinVar | E-utilities (esearch + esummary) | Clinical classifications and review status, with HGVS protein changes | `services/clinvar.js` |

### Data integration and mapping

| Feature | Details | Code |
|---|---|---|
| MANE Select coordinate alignment | ClinVar and gnomAD are both scoped to the gene's MANE Select transcript, and gnomAD is queried by transcript rather than by gene. Verified at 100% residue agreement with UniProt for ClinVar and gnomAD on both test genes. | `services/gnomad.js`, `services/clinvar.js`, `scripts/check_mapping.js` |
| HGVS parsing and reference checks | Protein changes such as `p.Arg1699Trp` are parsed into residue coordinates. Synonymous and non-protein changes are dropped, and records whose reference residue does not match the UniProt sequence are rejected. | `services/hgvs.js` |
| Sequence-version guard | AlphaMissense scores are discarded if AlphaFold DB's sequence differs from UniProt's current one, so scores never land on the wrong residues. | `services/alphamissense.js` |
| Evidence merging | ClinVar and gnomAD records are merged into one row per substitution and tagged by source (ClinVar, gnomAD or both). Conflicting ClinVar records for the same change are all kept and ranked by review status, and the best-reviewed one becomes the headline classification. | `services/variants.js` |
| Species guard | ClinVar and gnomAD are human-only and are queried by gene symbol, so non-human proteins skip them rather than picking up a human namesake's variants. | `services/variants.js` |

### Caching and performance

| Feature | Details | Code |
|---|---|---|
| MongoDB cache, three collections | `proteins` (by accession), `predictionmatrices` (by `sha256(sequence) + model + version`) and `variantsets` (by accession, 7-day TTL to match ClinVar's weekly releases). A repeat visit is served without any external calls or inference. | `server/src/models/` |
| Sequence-hash keys | Matrices are keyed on the sequence, not the accession, so a UniProt sequence update or a changed model version can never return stale scores. | `services/predictions.js` |
| Race-safe inserts | Unique indexes plus a duplicate-key retry, so two simultaneous first requests for a protein do not fail or duplicate work. | `services/*.js` |
| Parallel upstream calls | gnomAD and ClinVar are fetched concurrently once the MANE transcript is known. | `services/variants.js` |
| Synchronous inference | Measured at about 3 s for 577 residues and about 10 s for 1863 residues on CPU, so no job queue is needed. The server allows 60 s and the client 90 s. | `services/predictions.js` |

### Resilience and API etiquette

| Feature | Details |
|---|---|
| NCBI rate limiting | ClinVar requests are paced 400 ms apart (under NCBI's 3 requests/second limit), summaries are batched 100 at a time, every call identifies the tool and a contact email, and very large genes are capped (`CLINVAR_MAX`) with the truncation reported to the UI. |
| Graceful degradation | A missing structure, pLDDT file, AlphaMissense entry or MANE transcript returns empty data or a 404 rather than an error, so the rest of the page still renders. A failed MongoDB connection at start-up is logged rather than crashing the server. |

### Setup automation

| Feature | Details |
|---|---|
| One-command start-up | `docker compose up --build` builds and starts MongoDB, the inference service, the server and the client, in dependency order with health checks. |
| Fail-fast configuration | Compose refuses to start if `NCBI_EMAIL` is not set in `.env`, with a message saying how to fix it. `.env.example` documents every variable. |
| Persistent volumes | The MongoDB data and the ~2.5 GB Hugging Face model cache survive restarts, so only the first boot downloads the model. |
| Development and production stages | Development containers bind-mount the source with hot reload (Vite, nodemon, uvicorn `--reload`). Production stages build a static nginx client, prune development dependencies, use a CPU-only PyTorch wheel and run as non-root users. |

### Authentication

There is no user authentication. Accounts and server-side workspaces were deliberately cut (see [ROADMAP.md](../ROADMAP.md#cut-from-scope)); saving and sharing are covered without them by browser-local saved views and shareable links.

---

## Software engineering

| Aspect | What we did |
|---|---|
| Documentation | Function-level comments on components, hooks and services; an OpenAPI contract ([`api.yaml`](api.yaml)); these design docs; a build roadmap; and a fixtures README explaining the coordinate-mapping findings. |
| Modularisation | Hard service boundaries (client / server / inference); one service module per external source; reusable library components (`RangeSlider`, `Popover`, `Track`); pure helper modules in `client/src/lib/`; one shared view-state context instead of prop drilling. |
| Testing | 36 server unit tests (`node --test`) covering all seven integration services against captured real API responses, and pytest tests for the ESM-2 scorer. |
| Fixtures | `scripts/capture_fixtures.js` records real UniProt, AlphaFold, AlphaMissense, ClinVar and gnomAD responses for OPTN and BRCA1, so tests and UI work do not depend on live APIs. |
| Usability | Validation on every free-text input, explanatory empty states instead of blank panels, and invalid URL parameters dropped rather than crashing the page. |

---

## Planned but not built

These were scoped in the [roadmap](../ROADMAP.md) but are not in the current build:

- Search by protein change (for example `p.Arg1699Trp`); search currently takes accessions, gene symbols and protein names only.
- Export of the heatmap, 3D view or filtered variant table.
- Keyboard navigation inside the heatmap, dark mode, a first-visit guided tour, and per-panel error boundaries.
- Server-side rate-limiting middleware and CI workflows.
- Custom tracks inside share links (they would need a server-side link store).

---

## Borrowed code and libraries

All application code in this repository was written from scratch. Third-party code is used only through the packages below, installed from npm or PyPI.

### Client

| Package | Use | Licence |
|---|---|---|
| React, React DOM 18 | UI framework | MIT |
| React Router 7 (`react-router-dom`) | Client-side routing and URL state | MIT |
| Mol\* (`molstar`) | 3D structure viewer | MIT |
| Vite, `@vitejs/plugin-react` | Dev server and build | MIT |
| Mulish, Newsreader (Google Fonts) | Typefaces | SIL Open Font License 1.1 |

### Server

| Package | Use | Licence |
|---|---|---|
| Express 4 | HTTP API | MIT |
| Mongoose 8 | MongoDB object modelling | MIT |
| cors | Cross-origin headers | MIT |
| nodemon (dev only) | Auto-restart in development | MIT |

### Inference

| Package | Use | Licence |
|---|---|---|
| PyTorch (CPU build) | Model runtime | BSD-3-Clause |
| Hugging Face Transformers | ESM-2 model and tokenizer loading | Apache-2.0 |
| FastAPI, Pydantic | HTTP API and request validation | MIT |
| Uvicorn | ASGI server | BSD-3-Clause |
| NumPy | Numerics | BSD-3-Clause |
| Biopython | BLOSUM62 matrix for the development scorer | Biopython License / BSD-3-Clause |
| pytest | Tests | MIT |

### Models, data and infrastructure

| Item | Use | Licence or terms |
|---|---|---|
| ESM-2 650M weights (Meta AI) | Live variant-effect scoring | MIT |
| AlphaMissense predictions (Google DeepMind) | Comparison scorer | See [Legal Aspects](5_legal_aspects.md) |
| UniProt, AlphaFold DB, ClinVar, gnomAD | Evidence sources, accessed through their public APIs | See [Legal Aspects](5_legal_aspects.md) |
| MongoDB 7 (Community) | Cache database | SSPL |
| nginx | Production static server and API proxy | BSD-2-Clause |

Licence implications and attribution requirements are discussed in [Legal Aspects](5_legal_aspects.md).
