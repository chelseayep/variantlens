# 2. Solution Architecture

## System overview

VariantLens is split into three services plus a database, each in its own Docker container:

![System overview: client, server, inference and MongoDB, with the external data APIs](diagrams/system_overview.png)

### Modularisation principle

Each layer has a hard boundary:

| Layer | Owns | Must not do |
|---|---|---|
| `client/` | UI, shared view state, URL deep links, client-side filtering, browser-local saved views and custom tracks | Call UniProt, ClinVar or gnomAD directly |
| `server/` | Every external API client, coordinate mapping, HGVS parsing, merging, MongoDB caching, orchestration | Load or run ML models |
| `inference/` | Scoring only: a sequence goes in, a 20 × L score matrix comes out | Know what a UniProt accession or a ClinVar record is |

Keeping `inference/` ignorant of biological metadata means scorers stay unit-testable on synthetic sequences and can be swapped (for example, for a successor to ESM-2) without touching any integration logic. The integration logic is the project's core contribution.

**Third-party APIs are called from the back end**, because:
- results can be cached in MongoDB and shared between users, so the slow and rate-limited sources (ClinVar, ESM-2) are paid for once per protein;
- NCBI requires callers to identify themselves with a tool name and contact email and to stay under 3 requests/second, which is only enforceable server-side;
- the five sources return very different formats (JSON, GraphQL, CSV, mmCIF), and the server normalises them into one residue-indexed shape so the client only has one shape to handle.

The one exception is the structure file itself. The server returns the AlphaFold mmCIF URL, and the Mol\* viewer downloads that static file directly from AlphaFold DB. It is a large file that needs no transformation, so routing it through Express would only add latency.

## Request flow
Opening `/protein/P38398` triggers this sequence. The protein comes first because every other call depends on its sequence and gene symbol; the remaining calls run in parallel, and each panel renders as soon as its own data arrives.

![Request flow when opening /protein/P38398](diagrams/request_flow.png)

## Back-end API

The full contract, with example responses, is in [`api.yaml`](api.yaml) (OpenAPI 3).

| Endpoint | Returns | Back-end technologies involved |
|---|---|---|
| `GET /api/health` | Status of the server, MongoDB and the inference service | MongoDB, inference |
| `GET /api/search?q=BRCA1` | UniProt entries matching a gene symbol, protein name or accession | UniProt, MongoDB |
| `GET /api/proteins/:accession` | Canonical sequence, gene, taxon, UniProt features | UniProt, MongoDB |
| `GET /api/proteins/:accession/predictions?model=esm2` | Live ESM-2 20 × L matrix | UniProt, inference (PyTorch), MongoDB |
| `GET /api/proteins/:accession/predictions?model=alphamissense` | AlphaMissense 20 × L matrix, parsed from AlphaFold DB's CSV | UniProt, AlphaFold DB, MongoDB |
| `GET /api/proteins/:accession/structure` | AlphaFold mmCIF URL, mean pLDDT, per-residue pLDDT | AlphaFold DB |
| `GET /api/proteins/:accession/variants` | ClinVar and gnomAD records merged per substitution, on the MANE Select transcript | UniProt, gnomAD, ClinVar, MongoDB |

All errors use one shape, `{ type, title, status }`: `404` when the source has no data and `502` when an upstream call fails. The client's `api/client.js` turns these into thrown errors, so components never check `response.ok` themselves.

The inference service exposes `POST /score` (`{ sequence, model }` in, `{ alphabet, scores, unscoredPositions }` out) and `GET /health`. Only the Express server can reach it.

## Data model and caching
| Collection | Key | Contents | Expiry |
|---|---|---|---|
| `proteins` | `accession` (unique) | Sequence, gene, taxon ID, UniProt features | None (refetched if the schema gains a field) |
| `predictionmatrices` | `sha256(sequence) + model + modelVersion` (unique) | 20 × L score matrix and unscored positions | None. Changing `ESM_MODEL` or the AlphaMissense version string invalidates it naturally |
| `variantsets` | `accession` (unique) | MANE transcript, merged ClinVar + gnomAD variants, ClinVar total and truncation flag | 7 days (TTL index), matching ClinVar's weekly release cycle |

Design choices:
- **Hash the sequence, not the accession.** If UniProt updates a sequence, the old matrix is no longer found, rather than being silently reused on the wrong residues.
- **Race-safe inserts.** Two first-time requests for the same protein can both miss the cache. Unique indexes plus a retry on duplicate-key errors make the second one read the first one's result.
- **One matrix shape for every scorer.** AlphaMissense is stored in the same `PredictionMatrix` model as ESM-2, so the heatmap, filters and colouring code treat any scorer the same way.

## Front-end information architecture

### Screens

| Route | Purpose |
|---|---|
| `/` | Landing: pitch, search box, example proteins (OPTN, BRCA1), use cases, data sources |
| `/protein/:accession` | Explorer dashboard. Query parameters restore the view state (see below) |
| `/about` | Background, feature guide, how to read each data source, references, architecture summary |
| `/info` | Redirects to `/about` |
| `*` | 404 page with a link back to search |

The navigation bar (Home, About) and brand link are on every page, so no page is a dead end.

### Shared view state

All panels read from and write to one React context (`client/src/state/ViewState.jsx`), so a click anywhere updates everything:

| State | Written by | Read by |
|---|---|---|
| `selection` (position, alternative residue) | Heatmap, tracks, 3D viewer, scatter, custom tracks | Every panel |
| `filters` | Filters panel | Heatmap, scatter, pass-count badge |
| `visibleRange` | Sequence navigator | Tracks, heatmap, 3D camera |
| `customTracks` | Custom-track panel | Heatmap outlines, 3D overpaint (persisted to `localStorage`) |

The scorer, selection, filters, visible range and 3D colour mode are mirrored into the URL, for example `/protein/P38398?pos=1699&alt=W&from=1640&to=1863&stars=2`. Only non-default values are written, so links stay short, and invalid values are dropped when a link is read.

### Design references

The layout borrows interaction patterns from three existing viewers, which were used as wireframe references during design:

| Reference | Pattern we adopted |
|---|---|
| UniProt linear variant viewer | Feature and variant tracks stacked on a shared residue axis |
| Protter | Residue-level annotation of a single protein |
| AlphaFold DB (AlphaMissense view) | Heatmap beside a 3D viewer, with a draggable range navigator |

<img src="uniprot.png" alt="UniProt linear variant viewer" width="32%"> <img src="protter.png" alt="Protter" width="32%"> <img src="afdb.png" alt="AlphaFold DB AlphaMissense view" width="32%">

### UI kit

Colours, fonts and controls are defined once and reused:

- **Colour scales** live in `client/src/lib/colors.js` (score, AlphaMissense, pLDDT and ClinVar class). The heatmap, tracks, legends, scatter plot and 3D colouring all import them, so a legend can never drift from the cells it describes.
- **Typography:** Mulish throughout.
- **Controls:** one in-house `RangeSlider`, one segmented-button style (scorer, data source) and one popover component (Save, Share) are reused wherever that kind of control appears.

## Module map

### Server (`server/src/`)

| Module | Responsibility |
|---|---|
| `routes/proteins.js` | The four `/api/proteins` routes and the shared error shape |
| `routes/search.js` | `/api/search`: validates the query and returns matching entries |
| `services/proteins.js` | Protein cache: MongoDB first, then UniProt |
| `services/search.js` | Search cache: MongoDB first (keyed by the lower-cased query), then UniProt |
| `services/uniprot.js` | UniProt REST client: canonical sequence, gene, taxon, features; name search (exact human gene first, then gene or protein name) |
| `services/predictions.js` | Matrix cache; dispatches to the inference service (ESM-2) or the AlphaMissense parser |
| `services/alphafold.js` | AlphaFold DB client: structure metadata and per-residue pLDDT |
| `services/alphamissense.js` | Downloads and parses the AlphaMissense CSV into a 20 × L matrix, rejecting sequence-version mismatches |
| `services/gnomad.js` | gnomAD GraphQL client: MANE Select transcript lookup and transcript-scoped variants |
| `services/clinvar.js` | NCBI E-utilities client: esearch + batched esummary, paced under 3 requests/second |
| `services/variants.js` | Merges ClinVar and gnomAD per substitution, ranks ClinVar records by review status, caches the result |
| `services/hgvs.js` | Parses HGVS protein changes (`p.Arg1699Trp`) into residue coordinates |
| `models/` | Mongoose schemas: `Protein`, `PredictionMatrix`, `VariantSet`, `SearchResult` |

### Inference (`inference/app/`)

| Module | Responsibility |
|---|---|
| `main.py` | FastAPI app; loads ESM-2 at start-up via the lifespan hook |
| `scorers/esm2.py` | Wild-type marginal scoring: one forward pass, log p(alt) − log p(wild type) at every position |
| `scorers/blosum.py` | BLOSUM62 substitution scores; a development stand-in that needs no model download |

### Client (`client/src/`)

| Folder | Contents |
|---|---|
| `pages/` | `Landing`, `Explorer`, `About`, `NotFound` |
| `components/` | One folder per panel: `Heatmap`, `Tracks`, `StructureViewer`, `Filters`, `EvidencePanel`, `ScoreComparison`, `CustomTracks`, `SaveShare`, `ScorerToggle` |
| `hooks/` | `useProtein` (staged data loading), `usePredictionMatrix`, `useFilteredVariants` |
| `state/` | `ViewState` context and reducer |
| `lib/` | Pure helpers: colour scales, filter evaluation, HGVS parsing, view-link encoding, saved views, range maths, statistics |
| `api/` | `client.js`, the single fetch wrapper with timeouts and cancellation |

## Deployment

`docker compose up --build` starts four services:

| Service | Image | Port | Notes |
|---|---|---|---|
| `mongo` | `mongo:7` | 27017 | Health-checked; data in the `mongo-data` volume |
| `inference` | Python 3.11 + CPU-only PyTorch | 8000 | ESM-2 weights cached in the `hf-cache` volume, so only the first boot downloads them (~2.5 GB) |
| `server` | Node 20 | 4000 | Waits for a healthy MongoDB |
| `client` | Node 20 (Vite dev server) | 5173 | Proxies `/api` to the server |

Each Dockerfile also has a `prod` stage: the client builds to static files served by nginx (with an SPA fallback so deep links survive a refresh, and `/api` proxied to the server), and the inference service runs a single worker as a non-root user, since each worker would hold its own copy of the model in memory.
