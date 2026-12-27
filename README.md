
# VariantLens: Protein Variant Effect Explorer
Originally built by Chelsea Yep as a course project for IT5007.

A full-stack web platform that helps clinicians and researchers triage **variants of uncertain significance (VUS)** by bringing sequence, structure, clinical annotations and live machine-learning predictions into one interactive dashboard.

Search a protein by UniProt accession, explore every possible amino-acid substitution as a mutational heatmap scored live by ESM-2, compare it with AlphaMissense, overlay ClinVar and gnomAD evidence, inspect the AlphaFold structure in 3D, and share the exact view with a collaborator as a link.

**Live demo:** https://chelseayep.github.io/variantlens/ (static, with five clinically important proteins preloaded)  
**Video demo:** https://youtu.be/UPlmtq_GgKk

---

## Documentation

The project report is split into one document per rubric section:

| # | Document | Contents |
|---|---|---|
| 0 | [Project proposal](docs/0_proposal.md) | Original scope and ideas, with a note on what changed since |
| 1 | [Problem statement](docs/1_problem_statement.md) | VUS background, target users, novelty, challenges, relevance in 2, 5 and 10 years, scope |
| 2 | [Solution architecture](docs/2_solution_architecture.md) | System and request-flow diagrams, API, data model and caching, screens and layout, module map, deployment |
| 3 | [Features](docs/3_features.md) | **Full front-end and back-end feature lists**, software-engineering aspects, borrowed code and libraries |
| 4 | [Competition analysis](docs/4_competition_analysis.md) | Nearest products, positioning, where competitors are stronger, differentiation |
| 5 | [Legal and other aspects](docs/5_legal_aspects.md) | Open-source components and data licences, open-sourcing plan, business model, copy protection, ethics |

Also in this repository:

- [`docs/api.yaml`](docs/api.yaml): OpenAPI contract for the Express API.
- [`ROADMAP.md`](ROADMAP.md): build order, measured inference timings, and what was cut from scope and why.
- [`fixtures/README.md`](fixtures/README.md): captured API responses and the coordinate-mapping verification.

---

## Feature highlights

The complete list, with the code location of each feature, is in [docs/3_features.md](docs/3_features.md).

**Front end** (React 18, React Router 7, Mol\*)

- Mutational heatmap of all 20 × L substitutions, switchable between live ESM-2 and AlphaMissense.
- Zoomable sequence navigator with five aligned annotation tracks: pLDDT, UniProt features, ClinVar, gnomAD and mean score.
- Mol\* 3D structure with five colour-by modes, linked selection in both directions, and camera framing that follows the zoomed range.
- Six filters, built on an in-house range slider, that apply to every view at once.
- Evidence panel per substitution, and an ESM-2 vs AlphaMissense scatter plot that highlights disagreements.
- Custom tracks: upload your own residues, with line-by-line validation against the sequence.
- Deep-linkable URL state, a share menu and browser-saved views.

**Back end** (Express, MongoDB, FastAPI, PyTorch)

- Live ESM-2 650M inference service: one forward pass scores the whole protein.
- Integration with five external sources (UniProt, AlphaFold DB, AlphaMissense, ClinVar, gnomAD), aligned on MANE Select transcript coordinates.
- Evidence merging per substitution, with ClinVar records ranked by review status.
- MongoDB cache keyed by sequence hash, with a 7-day TTL on clinical data and race-safe inserts.
- NCBI-compliant rate pacing, graceful degradation when a source has no data, and one-command Docker Compose setup.

---

## Architecture at a glance

```
Browser ──REST──► Express server ──► MongoDB (cache)
  (React)              │
                       ├──► FastAPI inference (ESM-2 on PyTorch)
                       └──► UniProt · AlphaFold DB · AlphaMissense · ClinVar · gnomAD
```

The browser only talks to our own API (apart from Mol\* downloading the structure file). The server owns every external call, all coordinate mapping and all caching. The inference service only turns a sequence into a score matrix. Details and diagrams are in [docs/2_solution_architecture.md](docs/2_solution_architecture.md).

---

## Quick start

### Prerequisites

- Docker and Docker Compose
- A real contact email address for NCBI E-utilities (ClinVar requires one)

### Run

```bash
cp .env.example .env
# edit .env and set NCBI_EMAIL to a real address

docker compose up --build
```

| Service | URL |
|---|---|
| Client | http://localhost:5173 |
| Server API | http://localhost:4000 (health check: `/api/health`) |
| Inference | http://localhost:8000 |

Try the example proteins **OPTN** (`Q96CV9`) and **BRCA1** (`P38398`) from the landing page.

The first start downloads the ESM-2 weights (~2.5 GB) into a Docker volume, which takes a few minutes; `/api/health` reports the inference service as down until the download finishes. Later starts reuse the cache and load in about 2 seconds. To develop with a much smaller model, set `ESM_MODEL=facebook/esm2_t12_35M_UR50D` in `.env`.

### Static demo

The client can also be built as a static site that needs no server, using real API responses saved for five proteins: **TP53**, **BRCA1**, **KRAS**, **PTEN** and **CFTR**. This is what runs on GitHub Pages; `.github/workflows/deploy-demo.yml` rebuilds it on every push to `main` that touches `client/`.

```bash
# with the stack running, refresh the snapshots in client/public/demo/
node scripts/build_demo_data.js

# build and preview the demo
cd client
VITE_DEMO=1 VITE_BASE=/variantlens/ npm run build
VITE_BASE=/variantlens/ npx vite preview   # http://localhost:4173/variantlens/
```

In demo mode the API client (`client/src/api/demo.js`) reads the saved JSON instead of calling the server, search only finds the bundled proteins, and routes use `#/` so they work on static hosting. Edit `PROTEINS` in `scripts/build_demo_data.js` to change which proteins are included.

### Tests

```bash
docker compose exec server npm test     # server unit tests, against captured fixtures
docker compose exec inference pytest    # ESM-2 scorer tests
```

---

## Repository layout

```
client/          React + Vite front end
  src/pages/       Landing, Explorer, About, NotFound
  src/components/  One folder per dashboard panel
  src/hooks/       Data loading and filtering hooks
  src/lib/         Pure helpers: colours, filters, HGVS parsing, view links
  src/state/       Shared view-state context
server/          Express API
  src/routes/      HTTP routes
  src/services/    One module per external source, plus caching and merging
  src/models/      Mongoose schemas
  tests/           Unit tests against fixtures
inference/       FastAPI scoring service (ESM-2, BLOSUM62 for development)
fixtures/        Captured real API responses for OPTN and BRCA1
scripts/         Fixture capture and coordinate-mapping checks
docs/            Project report, OpenAPI contract, design references
```

---

## Disclaimer

This software is provided for **research and educational purposes only**. It is not a medical device and must not be used as the sole basis for clinical decisions.

---

## License

VariantLens is released under the [Apache License 2.0](LICENSE). Third-party software, model and data attributions are listed in [NOTICE](NOTICE).
