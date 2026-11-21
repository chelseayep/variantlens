# 4. Competition Analysis

## The market
Tools that help interpret missense variants fall into three groups:

1. **Free academic portals** run by large institutes (EMBL-EBI, the Broad Institute), which show precomputed predictions and annotations for one protein or variant at a time.
2. **Commercial clinical interpreters**, which wrap many evidence sources into an ACMG/AMP classification workflow for diagnostic laboratories.
3. **Raw predictors and datasets** (ESM-2, AlphaMissense, dbNSFP), which are powerful but need programming and often a GPU to use.

VariantLens sits between groups 1 and 3: it runs a predictor live like group 3, but behind an interface as approachable as group 1.

## Nearest products

| Product | What it does well | Gap relative to VariantLens |
|---|---|---|
| [**AlphaFold DB, AlphaMissense view**](https://alphafold.ebi.ac.uk/)  (EMBL-EBI / DeepMind)| Polished heatmap and 3D viewer on every human protein entry; proteome-wide AlphaMissense coverage; trusted brand | Precomputed lookup, limited to human canonical sequences. One predictor only. No clinical (ClinVar) or population (gnomAD) evidence beside the scores. Entry pages are static, so a filtered, zoomed analysis cannot be shared as a link. |
| (**ProtVar**)[https://www.ebi.ac.uk/ProtVar/] (EMBL-EBI) | Strong variant-first annotation aggregator: functional, structural and population context for submitted variants | Starts from variants the user already has, rather than exposing the complete 20 × L landscape for discovery. Predictions are precomputed, not run live on the current sequence. |
| (**Genomics 2 Proteins portal**)[https://g2p.broadinstitute.org/] (Broad Institute) | Maps millions of observed variants onto protein structures, with rich residue-level features | Focused on observed variants, not exhaustive on-demand scoring of every possible substitution. |
| (**UniProt variant viewer**)[https://www.uniprot.org/] | Authoritative sequence, feature and variant display; the reference for protein annotation | Little integrated pathogenicity prediction, and no interactive model comparison or linked 3D view. |
| **VarSome, Franklin** (commercial) | Clinical-grade ACMG/AMP classification workflows, reporting, broad database coverage, institutional support | Closed and subscription-based for full features. Aimed at producing a clinical report rather than exploring a protein's mutational landscape. Not self-hostable with a swappable model. |

## Positioning summary

| Dimension | Typical competitor | VariantLens |
|---|---|---|
| Score source | Precomputed tables | **Live ESM-2** on the current sequence, plus AlphaMissense for comparison |
| Variant coverage | Observed or submitted variants | **Full 20 × L** substitution matrix |
| Evidence | Score-centric or annotation-centric | **Scores + ClinVar + gnomAD + UniProt features + structure** in linked views |
| Model transparency | One score per variant | **Side-by-side models** with a disagreement scatter plot and Spearman ρ |
| Analysis | Browse a static page | **Filters that drive every view at once**, plus user-uploaded custom tracks |
| Shareability | Static entry pages | **URL-encoded view state** and browser-saved views |
| Deployability | Hosted only | **Docker Compose** stack a lab can run on its own hardware |
| Extensibility | Closed predictors | **Swappable `inference/` scorers** behind one interface |

## Where competitors are stronger

- **Scale and coverage.** AlphaFold DB and the Broad and EMBL-EBI portals cover the whole proteome instantly. VariantLens computes on first request (about 10 s for a large protein on CPU) and depends on the same public APIs for its evidence.
- **Clinical workflow.** VarSome and Franklin produce ACMG/AMP classifications and reports and are used in diagnostic labs. VariantLens deliberately stops at evidence aggregation and makes no classification.
- **Breadth of evidence.** Commercial tools integrate literature, many more predictors and segregation data.
- **Trust and validation.** Institutional portals carry the weight of peer-reviewed publications. VariantLens does not yet display benchmark performance (ProteinGym, ClinVar AUROC) next to its predictions; that was cut from scope and is the most valuable next step.

## Differentiation

The closest conceptual neighbour is **AlphaFold DB's AlphaMissense view**. VariantLens complements it rather than replacing it, and differs in four ways:

1. **Live inference.** Scores are computed for whatever sequence UniProt currently holds, so new sequence versions and non-canonical entries are not left without scores.
2. **More evidence streams.** ClinVar, gnomAD and UniProt features sit on the same residue axis as the scores.
3. **Cross-model comparison.** Seeing where ESM-2 and AlphaMissense disagree is itself useful evidence for a VUS.
4. **Shareable, multi-panel analysis.** A curator can filter to "ClinVar pathogenic, 2+ stars" on one domain, then send the exact view to a colleague as a link.

The target users who benefit most are those the free portals underserve: research groups planning mutagenesis, curators comparing evidence across models, and teaching settings where students need to see sequence, structure and clinical data together.

How this positioning translates into an open-source and business model is discussed in [Legal Aspects](5_legal_aspects.md#business-model).
