# 1. Problem Statement

## Background: variants of uncertain significance

Clinical genome and exome sequencing routinely returns **variants of uncertain significance (VUS)**: sequence changes where the available evidence is not strong enough to classify them as pathogenic or benign. Most VUS are missense variants, where one amino acid in a protein is replaced by another. A VUS result cannot be acted on, so the patient, the clinician and the testing laboratory are left waiting for more evidence.

Under the ACMG/AMP variant-classification guidelines, that evidence comes from several independent lines:

| Line of evidence | Question it answers | Typical source |
|---|---|---|
| Population frequency | Is this variant too common in healthy people to cause a rare disease? | gnomAD |
| Prior clinical reports | Has a laboratory or expert panel already classified it? | ClinVar |
| Protein context | Does it hit a domain, active site or binding site? | UniProt |
| Structural context | Is the residue buried in a well-folded core, or in a disordered loop? | AlphaFold DB |
| Computational prediction | Do sequence models predict that the substitution is damaging? | ESM-2, AlphaMissense |

Each source has its own website, identifiers and coordinate system. A curator triaging one VUS today opens five or more tabs and lines the results up by hand.

## Who it is for

| User | What they want to do |
|---|---|
| Clinical curator or genetic counsellor | Prioritise a list of VUS for follow-up, with all the evidence for each variant in one place |
| Researcher | Choose residues and substitutions worth testing experimentally (mutagenesis planning) |
| Student or educator | Connect sequence, structure and clinical evidence while learning how variants are interpreted |

## Novelty of the problem

Existing portals tend to fall into one of two groups:
- **Precomputed lookups.** Scores are read from a fixed table built for a fixed set of human canonical proteins. Nothing is computed live, so a new sequence version, an isoform or a non-canonical entry has no scores.
- **Observed-variant annotators.** They annotate variants that have already been reported, without exposing the full substitution landscape at every residue.

VariantLens closes that gap. For any UniProt entry it runs ESM-2 live and scores all 19 possible substitutions at every residue (the full 20 × L matrix) in a single forward pass. It then places those scores beside AlphaMissense, ClinVar, gnomAD, UniProt features and the AlphaFold structure, all on the same residue coordinates and all linked in one interface.

The novelty lies in the integration and accessibility: VariantLens makes state-of-the-art variant-effect models and multi-source clinical evidence usable without programming experience or local GPU infrastructure. A detailed comparison with existing tools is in [Competition Analysis](4_competition_analysis.md).

## Challenges involved

| Challenge | Why it matters | How we approached it |
|---|---|---|
| **Coordinate system alignment** | UniProt, ClinVar, gnomAD, AlphaFold and AlphaMissense use different identifiers, transcripts and isoforms. A one-residue offset silently attaches evidence to the wrong variant. | The canonical UniProt sequence is the single residue index. ClinVar and gnomAD are scoped to the **MANE Select** transcript, and gnomAD is queried by transcript rather than by gene (which raised agreement from 87% to 100%). `scripts/check_mapping.js` verified 100% residue agreement for ClinVar and gnomAD on both OPTN and BRCA1. |
| **Inference latency** | ESM-2 650M is a large model, and we run it on CPU. | The model is loaded once at process start-up. One forward pass yields the whole matrix (about 3 s for OPTN at 577 aa, about 10 s for BRCA1 at 1863 aa), so requests stay synchronous with no job queue. Results are cached in MongoDB keyed by `sha256(sequence) + model + version`, so only the first request for a sequence pays the cost. |
| **Multi-source orchestration** | External APIs rate-limit, go down, and return very different schemas (REST JSON, GraphQL, CSV, mmCIF). | A dedicated server layer owns every external call, the HGVS parsing, the merging and the caching. The browser never talks to a third-party API directly. ClinVar calls are paced under NCBI's 3 requests/second limit. |
| **Partial data** | Not every protein has a structure, AlphaMissense scores, ClinVar records or a MANE transcript. | Only the protein and its predictions are required to render. Every other panel degrades on its own with an explanatory message, and non-human proteins skip the human-only sources rather than picking up a human namesake's variants. |
| **Linked multi-view UI** | The heatmap, sequence tracks, 3D viewer, filters, evidence panel and scatter plot must stay consistent as the user clicks around. | One shared React view-state context (selection, filters, visible range, custom tracks), mirrored into the URL so any view can be shared as a link. |
| **Interpretability** | A raw log-likelihood ratio is hard to act on clinically. | An evidence panel per variant (score, percentile, ClinVar classification and review status, gnomAD frequency), preset score bands, and an ESM-2 vs AlphaMissense scatter plot that highlights where the two models disagree. |

## Is the problem relevant in 2, 5 and 10 years?

**Yes, and likely more so over time.**

- **In 2 years:** clinical sequencing keeps expanding and VUS rates remain high for many genes. The ACMG/AMP guidelines already accept computational predictors as supporting evidence, so a tool that makes those predictors interpretable alongside population and clinical data is useful immediately.
- **In 5 years:** NHGRI's strategic vision aims for the clinical relevance of any genomic variant to become readily predictable. Newer models will replace ESM-2 and AlphaMissense, but the hard engineering problem (mapping, caching and visualisation) stays the same. Our inference service is deliberately swappable: a new scorer only has to turn a sequence into a 20 × L matrix.
- **In 10 years:** even if pathogenicity prediction improves dramatically, clinicians will still need **transparent, multi-evidence views** (structural context, allele frequency, expert classifications) rather than a single opaque score. Open, modular explorers also remain useful for teaching and mutagenesis planning long after any one model is obsolete.

## Complexity of the solution and problem domain

The solution spans three domains at once:

1. **Clinical genomics:** VUS triage, HGVS protein nomenclature, MANE Select transcripts, ClinVar review status and its 0 to 4 star scale, gnomAD allele frequencies.
2. **Structural and sequence biology:** UniProt feature annotations, AlphaFold pLDDT confidence, and how residue-level context (domains, disorder) bears on a variant's effect.
3. **Full-stack ML systems:** a FastAPI inference service running a 650M-parameter protein language model, an Express API orchestrating four external services with a MongoDB cache, and a React dashboard with linked views and an embedded Mol\* 3D viewer.

## Scope boundaries

These are deliberate:

- **Human proteins are the primary target.** Any UniProt entry gets ESM-2 scores and, where one exists, an AlphaFold structure. ClinVar, gnomAD and AlphaMissense are human-only, so those panels are empty for other species.
- **Evidence aggregation only.** VariantLens does not replace clinical decision-making and does not output a final classification.
- **No new trained model.** We run and display existing open models and public datasets.

The original proposal, including ideas that were later cut (the PSSM baseline and benchmarking), is in [0_proposal.md](0_proposal.md). The reasons for each cut are recorded in [ROADMAP.md](../ROADMAP.md#cut-from-scope).
