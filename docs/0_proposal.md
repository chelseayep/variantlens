# 0. Project Proposal: Protein Variant Effect Explorer

> This is the original proposal from October, kept as a record of the starting scope. The current design is described in the other documents in this folder.
>
> **What changed since:**
> - The **PSSM baseline** was cut. It needed a 100 GB+ UniRef download or a dependency on a shared MMseqs2 queue, and offered scientific comparison rather than engineering value.
> - **AlphaMissense** replaced it as the second score source. It is precomputed third-party data, so the comparison view survived without running a second model.
> - **Benchmarking** (ProteinGym, ClinVar AUROC) and **search by ClinVar variant ID** were deferred.
> - **Custom user variants**, a reach goal below, were built as custom tracks.
>
> The reasons for each cut are recorded in [ROADMAP.md](../ROADMAP.md#cut-from-scope).

## Why it is interesting

- A **variant of uncertain significance (VUS)** is a genetic change found during clinical testing where scientists and clinicians cannot conclude whether it is harmful or benign.
- Computational methods can help triage VUS and provide additional evidence for clinical decision-making.
- The National Human Genome Research Institute (NHGRI) has set the goal that the clinical relevance of any encountered genomic variant should become readily predictable.

### Gaps in the current landscape

Several platforms already integrate sequence, structure and predictions:

| Existing tool | What it does | Gap |
|---|---|---|
| AlphaFold DB (AlphaMissense view) | Heatmap and 3D viewer on entry pages | Precomputed lookup; human canonical proteins only |
| ProtVar | Variant-first annotation aggregator | Shows reported variants, not the complete substitution landscape |
| Genomics 2 Proteins portal | Maps ~20M variants onto structures | Observed variants only |

Specific gaps this project addresses:

1. Many computational methods remain inaccessible without programming experience and significant compute.
2. Live inference on arbitrary sequences, rather than a precomputed table restricted to human canonical proteins, with validation performance shown alongside predictions.

The AlphaFold DB view is the most similar to what we plan to build, but this project would provide a more comprehensive view of the mutational landscape and incorporate additional information sources (ClinVar, gnomAD, a PSSM baseline) to give more evidence for triaging VUS.

## Scope

- This project does **not** develop a new computational method. It provides a platform that integrates existing ones and makes them more accessible to clinicians and researchers. No new information is generated (other than the forward pass of the ML model); existing information is integrated and visualised in a more accessible way.
- It does not aim to replace clinical decision-making. It provides additional evidence so clinicians can make more informed decisions about VUS.

### Organism scope

- Only human proteins are in scope.

### Sources of information

To triage VUS, we need to understand how variants affect protein function, which can be inferred from sequence and structure.

- **Protein sequence and structure: UniProt, AlphaFold DB**
    - A variant in a buried hydrophobic core or an active site (inferred by mapping sequence onto structure) is more likely to be pathogenic.
    - Structure also gives information about solvent accessibility.
- **Clinical annotations: ClinVar, gnomAD**
    - Known pathogenic and benign variants, and the population frequency of variants, provide additional evidence for triaging VUS.
- **Variant effect predictions: ESM-2 (650M), PSSM baseline**
    - A variant in a highly conserved region (inferred from evolutionary conservation analysis, i.e. a PSSM) is more likely to be pathogenic.
    - ESM-2 (650M) is a state-of-the-art protein language model that can predict the effect of variants on protein function. We run inference to score all 20 substitutions at every residue in a single forward pass.

### Challenges

- Bridging coordinate systems between information sources (UniProt, ClinVar, AlphaFold DB) so that variants map correctly onto sequence and structure.
- Caching and latency when running inference on arbitrary sequences, especially large proteins.

### Functionality

- **Search** by gene name, UniProt ID or ClinVar variant ID to find the protein of interest.
    - Compared with AlphaFold DB, which is restricted to ~19k human canonical proteins, any UniProt entry resolves because scores are computed on demand rather than looked up.
- **Interactive dashboard** for the protein of interest:
    - Mutational landscape: a heatmap of variant effect predictions (PSSM / ESM-2 inference).
    - 3D structure viewer (Mol\*) with AlphaFold pLDDT confidence, secondary structure and ClinVar annotations overlaid (AlphaFold DB, ClinVar).
        - AlphaFold DB shows only one predictor (AlphaMissense). Here the heatmap is switchable between ESM-2 and the PSSM baseline, with a difference view showing where they disagree.
    - Evidence panel per variant: predicted score and percentile, ClinVar classification and review status where one exists, gnomAD allele frequency, solvent accessibility.
        - AlphaFold DB gives a pathogenicity score with no supporting context.
    - Share results with collaborators through a unique URL that can be bookmarked and revisited.
        - AlphaFold DB entry pages are static and cannot be shared in a specific analysis state.
- **Reach goal:** let users add their own variants of interest to the dashboard, even if they are not in ClinVar, and see how they score in the context of the mutational landscape.

## APIs and tools

| API | Information retrieved |
|---|---|
| [UniProt API](https://www.uniprot.org/api-documentation/uniprotkb) | Canonical protein sequence, functional annotations (domains, active sites, binding sites, PTMs), cross-references |
| [ClinVar E-utilities](https://www.ncbi.nlm.nih.gov/clinvar/docs/maintenance_use/) | Clinical classifications for variants, with HGVS expressions at genomic, cDNA and protein level |
| [gnomAD GraphQL API](https://gnomad.broadinstitute.org/api) | Population allele frequency of variants |
| [AlphaFold DB API](https://alphafold.ebi.ac.uk/api/prediction/) | Predicted structure coordinates (mmCIF/PDB), pLDDT and PAE confidence metrics |

### Tools

- [Mol\*](https://molstar.org/): 3D structure viewer, MIT licensed.
- Python libraries: [Biopython](https://biopython.org/).

## ML component: ESM-2 (650M) and PSSM baseline

- [ESM-2 (650M)](https://huggingface.co/docs/transformers/en/model_doc/esm): protein language model, MIT licensed, open weights, runs on CPU. Zero-shot variant effect scoring via wild-type marginal log-odds.
- **PSSM baseline:** a position-specific scoring matrix built from a multiple sequence alignment (MMseqs2 against UniRef). A conservation-only comparator to quantify what the language model adds.

### Evaluation plan

Predictions are only useful if their accuracy is known and shown. Proposed benchmarks:

| Benchmark | Metric | Purpose |
|---|---|---|
| ProteinGym (subset of DMS assays) | Spearman ρ | Agreement with experimentally measured variant fitness |
| ClinVar pathogenic vs benign (≥2-star review status) | AUROC | Separation of known clinical classes |
| PSSM baseline, same data | Spearman ρ / AUROC | Quantifies the gain attributable to the language model |

## Design references

Linear (sequence) variant effect viewer, UniProt:

<img src="uniprot.png" alt="UniProt variant viewer" width="400">

Secondary structure variant explorer, Protter:

<img src="protter.png" alt="Protter" width="400">

3D structure variant explorer, AlphaMissense on AlphaFold DB:

<img src="afdb.png" alt="AlphaFold DB AlphaMissense view" width="400">
