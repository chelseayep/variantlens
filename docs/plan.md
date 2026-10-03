# Topic: Protein variant effect explorer/ visualiser

## Why it is interesting
- Variant of uncertain significance (VUS) = genetic change found during clinical testing where scientists/clinicians cannot conclude whether they are harmful or benign
- Computational methods can help triage VUS and provide additional evidence for clinical decision making
- National Human Genome Research Institute (NHGRI) predicted that the clinical relevance of all encountered genomic variants would become readily predictable

### Gaps in current landscape
Several platforms already integrate sequence, structure and predictions: ProtVar, Genomics 2, AlphaMissense 
| Existing tool | What it does | Gap |
|---|---|---|
| **AlphaFold DB (AlphaMissense view) | Heatmap + 3D viewer on entry pages | Precomputed lookup; human canonical proteins only |
| ProtVar | Variant-first annotation aggregator | Shows reported variants, not the complete substitution landscape |
| Genomics 2 Proteins portal | Maps ~20M variants onto structures | Observed variants only |

Specific gaps this project addresses:
1. Many computational methods remain inaccessible without programming experience and significant compute
2. Live inference on arbitrary sequences: not a precomputed table restricted to human canonical proteins
    - Validation performance shown alongside predictions

** most similar to what i plan to build, but this project would provide a more comprehensive view of mutational landscape and incorporate additional information sources (ClinVar, gnomAD, PSSM baseline) to provide more evidence for triaging VUS

## Scope
- this is NOT developing a new computational method, but rather to provide a platform that integrates them and makes them more accessible to clinicians and researchers --> there is NO new information being generated (other than the forward pass of ML models), but rather existing information is being integrated and visualised in a more accessible way
- this also does not aim to replace clinical decision making, but rather to provide additional evidence for clinicians to make more informed decisions about VUS

### Organism scope
- only human proteins in scope

### Sources of information
To triage VUS, we need to understand how variants affect protein function, which can be inferred from sequence and structure information.
- Protein sequence and structure: UniProt, AlphaFold DB
    - if a variant is in a buried hydrophobic core/ active site (inferred from sequence <> structure mapping), it is more likely to be pathogenic
    - information about solvent accessibility

- Clinical annotations: ClinVar, gnomAD
    - known pathogenic variants, benign variants, and population frequency of variants can provide additional evidence for triaging VUS

- Variant effect predictions: ESM-2 (650M), PSSM baseline
    - if a variant is in a highly conserved region (inferred from evolutionary conservation analysis i.e. PSSM), it is more likely to be pathogenic
    - ESM-2 (650M) is a state-of-the-art protein language model that can predict the effect of variants on protein function, which can provide additional evidence for triaging VUS -> run inference to score all 20 substitutions at every residue position in a single forward pass

### Challenges
- bridging coordinate systems between information sources (UniProt, ClinVar, AlphaFold DB) to ensure correct mapping of variants to sequence and structure
- caching and latency for running inference on arbitrary sequences, especially for large proteins

### Functionality
- Search by gene name, UniProt ID, or ClinVar variant ID to find the protein of interest
    - vs AFDB: restricted to ~19k human canonical proteins; for ours any UniProt entry resolves because scores are computed on demand rather than looked up

- Interactive dashboard for the protein of interest:
    - mutational landscape (heatmap of variant effect predictions) -> PSSM / ESM-2 inference
    - 3D structure viewer (Mol*) with overlay of AlphaFold pLDDT confidence, secondary structure, and ClinVar clinical annotations -> AlphaFold DB, ClinVar
        - vs AFDB: shows only one predictor (AlphaMissense); here the heatmap is switchable between ESM-2 and the PSSM baseline, with a difference view showing where they disagree 
    - Evidence panel per variant: predicted score and percentile, ClinVar classification and review status where one exists, gnomAD allele frequency, solvent accessibility...
        - vs AFDB: gives a pathogenicity score with no supporting context 

    - Share results with collaborators via a unique URL that can be bookmarked and revisited later
        - vs AFDB: entry pages are static and not shareable in a specific analysis state

- Reach goals: 
    - to allow users to add their own variants of interest to the dashboard, even if they are not in ClinVar, and see how they score in the context of the mutational landscape/ visualisation?

## APIs and tools
| API | information retrieved |
|-----|----------------------|
| [UniProt API](https://www.uniprot.org/api-documentation/uniprotkb) | canonical protein sequence, functional annotations (domains, active sites, binding sites, PTMs), cross-references |
| [ClinVar E-utilities](https://www.ncbi.nlm.nih.gov/clinvar/docs/maintenance_use/) | clinical classifications for variants, with HGVS expressions at genomic/cDNA/protein level |
| [gnomAD GraphQL API](https://gnomad.broadinstitute.org/api) | population allele frequency of variants |
| [AlphaFold DB API](https://alphafold.ebi.ac.uk/api/prediction/) | predicted structure coordinates (mmCIF/PDB), pLDDT and PAE confidence metrics |

### Tools
- [Mol*](https://molstar.org/) — 3D structure viewer, MIT licensed, open weights, runs on CPU. 
- Python libraries: [Biopython](https://biopython.org/)

## ML component - ESM-2 (650M) and PSSM baseline
- [ESM-2 (650M)](https://huggingface.co/docs/transformers/en/model_doc/esm) — protein language model, MIT licensed, open weights, runs on CPU. Zero-shot variant effect scoring via wild-type marginal log-odds
- **PSSM baseline** — position-specific scoring matrix built from an MSA (MMseqs2 against UniRef). Conservation-only comparator to quantify what the language model adds

### Evaluation plan
Predictions are only useful if their accuracy is known and shown. Proposed benchmarks:
| Benchmark | Metric | Purpose |
|---|---|---|
| ProteinGym (subset of DMS assays) | Spearman ρ | Agreement with experimentally measured variant fitness |
| ClinVar pathogenic vs benign (≥2-star review status) | AUROC | Separation of known clinical classes |
| PSSM baseline, same data | Spearman ρ / AUROC | Quantifies the gain attributable to the language model |


## References
- Linear (sequence) variant effect viewer (Uniprot):

<img src="uniprot.png" alt="Uniprot" width="400">

- Secondary structure variant explorer (Protter):

<img src="protter.png" alt="Protter" width="400">

- 3D structure variant explorer (AlphaMissense):

<img src="afdb.png" alt="AlphaMissense" width="400">