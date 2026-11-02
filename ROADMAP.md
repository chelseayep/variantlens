# Roadmap

Working plan for the protein variant effect explorer. See `docs/plan.md` for the
scientific rationale; this file is about build order.

## Where things live

| Layer | Owns | Must not do |
|---|---|---|
| `client/` | Everything the user sees: search, heatmap, Mol\* viewer, evidence panel, URL state | Call UniProt / ClinVar / gnomAD / AlphaFold directly |
| `server/` | All external API calls, coordinate mapping, caching, orchestration | Load or run ML models |
| `inference/` | Scoring only: sequence in, 20×L score matrix out | Know what a UniProt accession or a ClinVar record is |

The last row matters more than it looks. Keeping `inference/` ignorant of
biology metadata means it stays testable with a synthetic sequence, and ESM-2
can be swapped for another scorer without touching the integration logic — which
is the part `docs/plan.md` identifies as the project's actual contribution.

## How to sequence the work

Your supervisor's "frontend first" is right in spirit, but taken literally it
leads to components designed around invented data shapes that the real APIs
can't produce. The fix is one step in front of it: **capture real API responses
as fixtures, then build the frontend against those fixtures.** You get the fast
visual progress and the early feedback, without the rework.

Two unknowns can still invalidate a lot of UI work, so settle them in Phase 0
before committing to a design.

Build in **thin vertical slices**, not horizontal layers. One protein working
end to end beats three half-finished layers, and it gives you something
demonstrable at every checkpoint.

## Settled: inference is fast enough to be synchronous

Measured in the `inference` container, ESM-2 650M on CPU with 4 threads:

| | Time |
|---|---|
| Model load, weights cached in the volume | 2.0 s |
| Model load, first ever boot (downloads 2.5 GB) | ~107 s |
| Forward pass, OPTN (577 aa) | 2.8 s |
| Forward pass, BRCA1 (1863 aa) | 9.9 s |

A single forward pass yields the logits for every position at once, so one pass
produces the **entire** 20×L matrix — the 2.8 s above is the whole OPTN
heatmap, not one variant.

This closes the biggest architectural question: **no job queue, no polling.**
A plain synchronous `POST /api/predictions` is fine, and with the Mongo cache
in front of it only the first request for a given sequence pays the cost. Scaling
over this length range is near-linear, so even a 2000-residue protein stays
around ten seconds. Keep the request timeout generous and show a spinner.

The one hard requirement: **load the model once at process startup**, not per
request. From a warm cache that is 2 s of boot, versus 2 s added to every
single request.

---

## Phase 0 — Settle the contract

Nothing here is throwaway; it all becomes test fixtures.

- [x] ~~**Capture fixtures.**~~ Done — `scripts/capture_fixtures.js` writes
      UniProt, AlphaFold (metadata + mmCIF + AlphaMissense), ClinVar and gnomAD
      responses into `fixtures/` for both OPTN and BRCA1 (~15 MB).
- [x] ~~**Spike: coordinate mapping.**~~ Answered, and the answer is good —
      `scripts/check_mapping.js`, numbers in `fixtures/README.md`. ClinVar,
      gnomAD and AlphaMissense all agree with UniProt on **100%** of residue
      positions for both OPTN and BRCA1, provided you work in MANE Select
      coordinates. gnomAD must be queried **by transcript, not by gene**,
      because the gene-level query annotates each variant against its most
      severe consequence on any isoform; that one change took it from 87% to
      100%. Roughly a third of ClinVar records carry no protein change and get
      filtered out.
- [x] ~~**Spike: inference latency.**~~ Already measured — see below. Answer:
      synchronous, no job queue.
- [x] ~~**Spike: what baseline is affordable.**~~ Moot — the PSSM baseline is
      **cut from scope**. This module is assessed on full-stack engineering, so
      a second scorer buys marks in a currency nobody is paying in, while
      costing either a 100 GB+ UniRef download locally or a dependency on
      ColabFold's shared MMseqs2 queue. `scorers/blosum.py` stays, but purely
      as a development stand-in so the UI can be built before ESM-2 exists.
      See "Cut from scope" below.
- [x] **Write the API contract.** One markdown table or OpenAPI stub listing
      every endpoint with an example response. Once this exists, client and
      server work can proceed in parallel against it.

**Done when:** anyone on the team can describe what `GET /api/proteins/Q96CV9`
returns without reading the server code.

## Phase 1 — Walking skeleton

One protein, one scorer, no clinical data. Prove the pipeline.

- [X] `server`: `GET /api/proteins/:accession` — fetch from UniProt, cache the
      entry in Mongo, return sequence and basic metadata.
- [X ] `inference`: `POST /score` using the **BLOSUM62** scorer in
      `app/scorers/blosum.py`. Already written. It returns a full 20xL matrix
      instantly with no model to download, so the API contract and the heatmap
      can be finished before ESM-2 is involved at all.
- [x] `client`: search box, then a heatmap of the 20×L matrix.
- [X] Mongo schemas: `Protein`, `PredictionMatrix`.

**Done when:** typing `Q96CV9` into the browser renders a heatmap.

## Phase 2 — The real model

- [x] ESM-2 wild-type marginal scoring in `inference/app/scorers/esm2.py`.
- [x] Load the model once at startup, not per request.
- [x] Cache matrices in Mongo keyed by `sha256(sequence) + model + version`.
      Hash the sequence, not the accession, so isoforms and user-supplied
      sequences cache correctly too.
- [x] Spinner plus a generous client-side timeout — no queue needed, but a
      cold 2000-residue request is still a ten second wait.

**Tip:** develop against `facebook/esm2_t12_35M_UR50D` and switch to 650M once
things work. `ESM_MODEL` in `.env` already controls this.

**Done when:** the heatmap shows real ESM-2 scores and a second visit to the
same protein is served from cache.

## Phase 3 — Structure and evidence

- [X] AlphaFold mmCIF fetch and proxy through the server.
- [X] Mol\* viewer in the client, coloured by pLDDT.
- [X] ClinVar variants mapped onto residues, using the Phase 0 mapping logic.
- [X] gnomAD allele frequencies, queried by MANE Select transcript. Fall back
      between the `exome` and `genome` cohorts, since either can be `null`.
- [x] Evidence panel: click a residue, see predicted score and percentile,
      ClinVar classification and review status, gnomAD frequency.
- [x] Link the heatmap and the 3D view so selection is shared.

**Done when:** clicking a cell in the heatmap highlights the residue in 3D and
fills the evidence panel.

## Phase 4 — Sharing and polish

- [ ] Encode dashboard state (protein, scorer, selected variant) in the URL.
      Done as part of Phase 4b, feature 1 (React Router).
- [ ] Loading and error states for every external call — these APIs do go down,
      and NCBI rate-limits.
- [ ] Server-side rate limiting so you stay under NCBI's 3 req/s.
- [ ] Responsive layout.

## Phase 4b — Feature expansion

Nine features chosen against the rubric. Front-end novelty and multi-API
back-end work are what it says separate A from B, so these are aimed there.
Each feature gets its own GitHub issue and PR; the issue trail is worth 8
points on its own.

### Build order

Features 1 and 3 change how state flows through `Explorer.jsx`, and almost
everything else plugs into them, so do them first. Feature 9 (auth) touches
nothing on the client except the header, so it can run in parallel from day one.

```
1 Router ──► 3 Filters ──► 2 Tracks ──► 5 Custom track
   │            │
   │            └──► 4 AlphaMissense comparison
   ├──► 6 HGVS lookup
   └──► 7 Export, 8 Polish  (any time after 1)

9 Auth + workspaces  (parallel, server-heavy)
```

### Shared groundwork

Do this before any of the features. Without it every feature adds another
`useState` to `Explorer.jsx`, which is already managing eight of them.

- [x] Move data fetching out of `Explorer.jsx` into a `client/src/hooks/useProtein.js`
      hook that returns `{ protein, predictions, structure, variants, status, error }`.
- [x] Create `client/src/api/client.js`: one `getJson(path)` wrapper that turns the
      server's `{ type, title, status }` errors into thrown `Error`s, so components
      stop repeating the `if (!res.ok)` block.
- [x] Create a `client/src/state/` context for shared view state: selection, filter
      values, visible range, custom tracks. The heatmap, 3D viewer, tracks and
      evidence panel all read from it instead of receiving props.
- [x] Define the colour scales once in `client/src/lib/colors.js`: score, pLDDT,
      ClinVar class and AlphaMissense class. Every view imports them, so the
      legend and the cells can never drift apart.

---

### 1. React Router with deep-linkable state

**Why:** the rubric names React Routing as an example of a novel front-end
feature. It also closes the Phase 4 URL-state item.

- [ ] Add `react-router-dom` and replace the `useState` page switch in `App.jsx`.
- [ ] Routes:

      | Path | Page |
      |---|---|
      | `/` | Landing: search box, example proteins, short project pitch |
      | `/protein/:accession` | Explorer |
      | `/info` | Info / methods |
      | `/workspaces`, `/workspaces/:id` | Saved workspaces (feature 9) |
      | `*` | 404 page with a link back to search |

- [ ] Query params on `/protein/:accession` hold view state: `pos`, `alt`,
      `model`, `from`, `to` (visible range) and the filter values. Write one
      `useUrlState` hook that reads and writes them with `useSearchParams`.
- [ ] Use `replace` for frequent changes (slider drags) and `push` for meaningful
      ones (new protein, new selection), so the back button stays useful.
- [ ] Search submits by navigating to `/protein/:accession`. It no longer calls
      `handleSearch` directly.
- [ ] `nginx.conf`: add `try_files $uri /index.html` so deep links survive a
      page refresh in the production image.
- [ ] Animate page transitions. CSS view transitions are enough; no library needed.

**Done when:** pasting
`/protein/Q96CV9?pos=98&alt=P&from=50&to=200` into a fresh tab restores the
same protein, selection and zoom, and refreshing that page works on the
nginx build.

### 2. Zoomable sequence track with a brush

**Why:** this is the AFDB "Annotations viewer" interaction (`docs/afdb.png`).
It is the biggest visual piece and makes long proteins like BRCA1 usable.

- [ ] `components/SequenceTracks/`: one shared x-axis (residue 1…L) with a
      ruler and two draggable handles. The selected range goes into view state.
- [ ] Ctrl + scroll zooms around the cursor; dragging the shaded area pans.
- [ ] Tracks, each its own small component on the shared axis:
  - [ ] pLDDT bar from the AlphaFold data, using the pLDDT colour scale.
  - [ ] UniProt domains, regions and sites. `Protein.features` is already stored.
  - [ ] ClinVar lollipops, coloured by classification, with height showing the
        number of records.
  - [ ] gnomAD allele frequency on a log scale.
  - [ ] Mean predicted score per position, as a line.
- [ ] The heatmap and the 3D viewer follow the visible range: the heatmap only
      draws those columns, and Mol\* focuses the camera on that segment.
- [ ] Hovering a track shows a tooltip; clicking a position sets the selection.
- [ ] Server: if pLDDT per residue is not already in `/structure`, add it, since
      it is in the mmCIF the server already fetches.

**Done when:** dragging the handles to 1640–1863 on BRCA1 (the BRCT domains)
zooms the heatmap and the 3D view to that region, and the domain track shows
the BRCT labels.

### 3. Pathogenicity and data-source filters (sliders)

**Why:** this is your original idea. The AFDB version only filters one view;
here the filters drive all of them at once, which is the novel part.

- [ ] `components/Filters/`: a dual-handle `RangeSlider` component, written in-house
      and reused for every filter. That one component is the "library component"
      the rubric's modularization item asks for.
- [ ] Filters:
  - [ ] Predicted score range, with preset bands like the AFDB "Likely benign /
        Uncertain / Likely pathogenic" checkboxes.
  - [ ] AlphaMissense pathogenicity 0–1, available once feature 4 lands.
  - [ ] Data source checkboxes: ClinVar, gnomAD, both, prediction only.
  - [ ] ClinVar classification (pathogenic, VUS, benign …) and minimum review
        stars (0–4).
  - [ ] gnomAD allele frequency on a log scale (1e-6 … 1).
- [ ] A "Reset filters" button, and a badge showing how many variants pass
      (e.g. "42 of 10,963 substitutions").
- [ ] Effects in every view:
  - [ ] Heatmap: dim cells that fail the filter.
  - [ ] Tracks: hide lollipops that fail.
  - [ ] 3D: recolour residues by how many substitutions pass (Mol\* overpaint),
        so the hotspots stand out.
- [ ] Filtering runs client-side over data already loaded, in one memoised
      `useFilteredVariants` selector. No new endpoint.
- [ ] Filter values live in the URL (feature 1), so a filtered view can be shared.

**Done when:** setting "ClinVar pathogenic, ≥2 stars" on BRCA1 dims every
heatmap cell without a matching record, and the 3D view highlights only
those residues.

### 4. AlphaMissense comparison view

**Why:** it adds a second evidence source and a new chart type. It does not
reopen the scorer-comparison cut (see "Cut from scope"): AlphaMissense is
precomputed third-party data, not a second model we run.

- [ ] Server: `services/alphamissense.js` fetches the per-protein CSV from the
      AlphaFold DB (the URL is in the prediction JSON already fixtured) and parses
      it into a 20×L matrix in the same shape as `PredictionMatrix`.
- [ ] Cache it in Mongo. Use the existing `PredictionMatrix` model with
      `model: 'alphamissense'` so the client treats it like any other matrix.
- [ ] `GET /api/proteins/:accession/predictions?model=alphamissense`. Add it to
      `docs/api.yaml`.
- [ ] Client: a scorer toggle (BLOSUM62 / ESM-2 / AlphaMissense) above the heatmap.
- [ ] Client: a `components/ScoreComparison/` scatter plot, ESM-2 on x and
      AlphaMissense on y, one dot per substitution, coloured by ClinVar class.
      Brushing a region of the scatter selects those variants everywhere;
      clicking a dot sets the selection.
- [ ] Show the correlation (Spearman ρ) and how many substitutions the two
      sources disagree on.
- [ ] Optional: a split-cell heatmap mode, with one score in each half of a cell.
- [ ] Unit test the CSV parser against `fixtures/alphafold/*.alphamissense.csv`.

**Done when:** the scatter plot renders for OPTN and BRCA1, and clicking an
outlier dot selects that cell in the heatmap and the residue in 3D.

### 5. Map your own residues (custom track)

**Why:** this is the AFDB "+ Map your residues" feature. It also gives the app
a real form, which the rubric's form-validation check needs.

- [ ] A "+ Add custom track" button opens a modal with a textarea and a file
      picker (.csv / .tsv / .txt).
- [ ] Accepted formats: one item per line, either a bare position (`98`), a
      substitution (`E50K`, `p.Glu50Lys`), or a range (`120-180`), with an
      optional label column.
- [ ] Validate line by line in JavaScript before anything is drawn:
  - [ ] position is outside 1…L
  - [ ] reference residue does not match the sequence ("position 50 is Q, not E")
  - [ ] unknown amino acid code, or a malformed line
  - [ ] The errors are listed with line numbers, and valid lines can still be kept.
- [ ] A track name and colour picker. Several custom tracks are allowed.
- [ ] Custom residues are highlighted in 3D and outlined in the heatmap.
- [ ] Tracks persist in `localStorage` for anonymous users and are saved to a
      workspace when signed in (feature 9).
- [ ] Reuse the parser from feature 6, so both share one HGVS grammar.

**Done when:** uploading a CSV that contains one bad line shows that line's
error, draws the rest as a new track, and the track survives a refresh.

### 6. Variant lookup by HGVS

**Why:** it is the fastest way for a clinician to reach a variant, and it
reuses `services/hgvs.js`.

- [ ] Search accepts three kinds of input: an accession (`P38398`), a gene
      symbol (`BRCA1`, resolved through UniProt's search API to the human
      reviewed entry), or a protein change while a protein is loaded (`R1699W`,
      `p.Arg1699Trp`, `1699`).
- [ ] Move the HGVS parsing into a module that works in both places
      (`shared/hgvs.js`, or copy it into `client/src/lib/` and test both copies
      against the same cases).
- [ ] Validate as the user types: unknown gene, position out of range, wrong
      reference residue. Show it inline under the box, not as an alert.
- [ ] Autocomplete suggestions from the loaded protein's ClinVar variants,
      e.g. typing `R16` suggests `R1699W (Pathogenic)`.
- [ ] A match navigates to `?pos=&alt=` (feature 1), which scrolls the heatmap
      to that cell and selects it.
- [ ] Server: `GET /api/search?q=BRCA1` resolves a gene symbol to an
      accession. Cache the result.

**Done when:** typing `BRCA1` loads P38398, then typing `p.Arg1699Trp`
selects that cell; typing `R1699A` instead reports a reference mismatch.

### 7. Export

**Why:** it is cheap and useful, and the demo video can show it.

- [ ] Heatmap as PNG and SVG. Serialise the SVG directly, or for a canvas
      heatmap use `toBlob`.
- [ ] 3D view as PNG through Mol\*'s viewport screenshot helper.
- [ ] The filtered variant table as CSV: position, ref, alt, score, AlphaMissense,
      ClinVar class, review status and gnomAD AF. It respects the current
      filters (feature 3).
- [ ] "Copy link" button that copies the deep link (feature 1).
- [ ] Put it all in one "Download" dropdown in the protein header, matching
      AFDB's "Download files" button.

**Done when:** each export opens correctly in another tool (the CSV in a
spreadsheet, the SVG in a browser) and the CSV row count matches the filter
badge.

### 8. Polish

**Why:** the rubric credits "advanced animations" and checks usability. A
lazy user who gives bad input should never see a blank page.

- [ ] Staged loading: a checklist that ticks off as each call finishes
      (UniProt ✓ → Structure ✓ → Scoring… → ClinVar / gnomAD…), instead of one
      spinner. It needs per-call status from the `useProtein` hook.
- [ ] Skeleton placeholders where panels are still loading.
- [ ] Keyboard navigation: arrow keys move the heatmap selection, Enter opens
      evidence and Esc clears it, with visible focus rings and ARIA labels.
- [ ] Dark mode toggle, stored in `localStorage` and respecting
      `prefers-color-scheme`. The 3D background must follow it.
- [ ] A first-visit guided tour (5–6 steps: search, heatmap, tracks, filters,
      structure, evidence), dismissible and re-openable from the Info page.
- [ ] Error boundary around each panel, so one failing view (e.g. Mol\*)
      cannot blank the page.
- [ ] Responsive layout at tablet and phone widths. This is also on the Phase 4 list.

**Done when:** a new user can follow the tour without help, and the explorer
works with the keyboard alone.

### 9. Authentication and saved workspaces

**Why:** the rubric awards points for authentication, a session kept across
the site, and third-party login. It is also the first user-owned data, beyond
cache documents.

- [ ] Server: Google OAuth with `passport` + `passport-google-oauth20`, and
      `express-session` with `connect-mongo` so sessions live in the Mongo we
      already run. GitHub login is optional.
- [ ] Cookies: `httpOnly`, `sameSite=lax`, `secure` in production. Put the
      session secret and OAuth keys in `.env`, and add them to `.env.example`.
- [ ] Routes:

      | Method | Path | Purpose |
      |---|---|---|
      | GET | `/api/auth/google`, `/api/auth/google/callback` | OAuth flow |
      | GET | `/api/auth/me` | Current user, or 401 |
      | POST | `/api/auth/logout` | End the session |
      | GET, POST | `/api/workspaces` | List and create |
      | GET, PATCH, DELETE | `/api/workspaces/:id` | Read, update and delete one |

- [ ] A `requireAuth` middleware in `server/src/middleware/`. Workspace routes
      check ownership, not just login.
- [ ] Models:
  - [ ] `User`: provider, providerId, name, email, avatar.
  - [ ] `Workspace`: owner, name, accession, saved view state (the same params
        as the URL), bookmarked variants with notes, and custom tracks
        (feature 5).
- [ ] Validate request bodies server-side as well, not only in the browser.
- [ ] Client: a sign-in button and avatar menu in the header; an `AuthContext`
      that loads `/api/auth/me` once; "Save to workspace" and a bookmark star in
      the evidence panel; a `/workspaces` page listing saved items.
- [ ] Everything except saving works signed out. Auth must not gate the core
      explorer.
- [ ] Tests: workspace routes reject other users' IDs and unauthenticated calls.
- [ ] Add all of this to `docs/api.yaml`.

**Done when:** a user signs in with Google, bookmarks a variant with a note,
signs out and back in on another browser, and finds the bookmark there;
a second account gets 404 on the first account's workspace ID.

---

### New dependencies

Every one of these goes in the README's "borrowed code / libraries" list.

| Package | Where | For |
|---|---|---|
| `react-router-dom` | client | 1 |
| `passport`, `passport-google-oauth20`, `express-session`, `connect-mongo` | server | 9 |
| `d3-scale`, `d3-brush` (optional) | client | 2, 4. Hand-rolled SVG is fine too, and counts as original code. |

Write the range slider, the tracks and the tour in-house: they are small, and
code originality is scored.

### Checklist after each feature

- [ ] The issue is closed by a PR with a descriptive title.
- [ ] `docs/api.yaml` is updated if an endpoint changed.
- [ ] The feature is added to the README's front-end or back-end feature list.
- [ ] Function-level comments are on new components and services.

## Phase 5 — Hand-in

- [ ] Tests: `server/tests` against the Phase 0 fixtures, `inference/tests` for
      the scorers.
- [ ] CI in `.github/workflows/`.
- [ ] Production compose file, README with setup instructions.
- [ ] Optional, if time allows: ClinVar pathogenic vs benign (≥2-star) AUROC
      for ESM-2. Cheap, because the labels and the scores are already flowing
      through the pipeline — it is a few lines over data you have. Skip
      ProteinGym, which means acquiring and wrangling a separate dataset.

---

## Cut from scope

Recorded so these do not get re-litigated. The module is assessed on full-stack
engineering, which is what the cuts protect.

| Cut | Why |
|---|---|
| PSSM / MMseqs2 baseline | Needs a 100 GB+ UniRef download locally, or a dependency on ColabFold's shared MMseqs2 queue. Delivers scientific comparison, not engineering. |
| Scorer comparison and difference view | Only meaningful with a second scorer. *Partly revived in Phase 4b, feature 4*: AlphaMissense is precomputed third-party data, so it gives the comparison view a second source without running a second model. |
| ProteinGym benchmarking | Separate dataset to acquire and wrangle. |
| DeepMSA2 | Considered and rejected: hundreds of GB of metagenomic databases, some not publicly downloadable, and it runs a folding model just to rank candidate alignments. Built for structure prediction, far beyond what a conservation score needs. |

What survives from the ML side is the piece that is actually interesting and
actually cheap: **live ESM-2 inference on arbitrary sequences**, measured at
2.8 s for a 577-residue protein. That is still the claim in `docs/plan.md` that
the existing precomputed portals cannot match, and it costs one forward pass.

---

## Splitting the work across four people

Phase 0 is best done together — everyone needs to understand the data. After
the contract is written, the natural split is:

| Person | Area |
|---|---|
| 1 | `client` — heatmap, search, layout |
| 2 | `client` — Mol\* viewer, evidence panel |
| 3 | `server` — external API clients, coordinate mapping, caching |
| 4 | `inference` — ESM-2 scorer, caching, plus `server` support |

Person 3 is on the critical path. With the baseline cut and the mapping spike
already done, person 4 has the lightest load, so they should pick up server
work alongside the scorer.

For Phase 4b, keep the same areas:

| Person | Phase 4b features |
|---|---|
| 1 | Shared groundwork, 1 Router, 3 Filters, 8 Polish |
| 2 | 2 Tracks, 5 Custom track, 7 Export (the Mol\* overpaint and screenshot work sits here too) |
| 3 | 4 AlphaMissense service, 6 HGVS search endpoint, then helps with 9 |
| 4 | 9 Auth and workspaces, after ESM-2 lands; the scatter plot for 4 |

Person 1's groundwork blocks everyone else on the client, so it goes first
and should be small: a day or two, not a rewrite.

## Start here, this week

1. ~~Fixtures for OPTN and BRCA1.~~ Done.
2. ~~Confirm the mapping assumptions on a second gene.~~ Done — both hold.
3. Write the API contract from what the fixtures show you. This is the next
   thing, and it unblocks everyone else.
4. Then open the client and build against the fixtures.

The gnomAD integration is **not** this week's work. What made it urgent was the
risk of an architectural surprise, and that risk is gone: scope queries to the
MANE Select transcript and the positions line up exactly. The remaining work is
ordinary plumbing, and it belongs in Phase 3 where there is a residue-indexed
dashboard to attach allele frequencies to. Building it now means finishing the
hardest integration before anything exists that can display its output.
