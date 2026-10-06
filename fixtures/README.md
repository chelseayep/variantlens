# Fixtures

Real API responses, captured so the client can be built offline and the server
tests have something concrete to assert against.

```bash
# capture
node scripts/capture_fixtures.js                                         # OPTN / Q96CV9
FIXTURE_ACCESSION=P38398 FIXTURE_GENE=BRCA1 node scripts/capture_fixtures.js

# verify residue numbering agrees across sources
node scripts/check_mapping.js
FIXTURE_ACCESSION=P38398 FIXTURE_GENE=BRCA1 node scripts/check_mapping.js
```

`manifest/<GENE>.json` records what was captured, from which URL, and when.
Total on disk is about 15 MB for the two genes below.

## Captured proteins

Two genes deliberately: OPTN is small and simple, BRCA1 is large and among the
most heavily tested in ClinVar, so between them they cover the easy and the
awkward case.

| | OPTN / Q96CV9 | BRCA1 / P38398 |
|---|---|---|
| UniProt canonical | 577 aa, 19 features | 1863 aa, 41 features |
| AlphaFold mean pLDDT | 77.25 | 41.59 (largely disordered) |
| mmCIF | 530 KB | 1.7 MB |
| AlphaMissense scores | 10,982 | 35,397 |
| ClinVar records | 487 (all) | 1,500 of 14,079 |
| gnomAD v4 variants | 2,832 | 6,113 |

BRCA1's ClinVar capture is capped by `CLINVAR_MAX` (default 1500). Uncapped it
is roughly 65 MB, which is not worth committing. Raise it if you need more.

## Residue numbering: which sources you can trust

`scripts/check_mapping.js` takes each source's reported wild-type residue and
compares it against the UniProt canonical sequence at the same position. If
they disagree, the two are not on the same coordinate system.

| Source | OPTN | BRCA1 |
|---|---|---|
| ClinVar (protein-level changes) | 318/318 (100%) | 1,184/1,184 (100%) |
| gnomAD (MANE-scoped) | 1,116/1,116 (100%) | 3,408/3,408 (100%) |
| AlphaMissense | 10,963/10,982 (99.8%) | 35,397/35,397 (100%) |

**Everything agrees, provided you work in MANE Select coordinates.** That is
the single thing to take away, and it makes the coordinate mapping that
`docs/plan.md` feared largely a non-problem.

The MANE Select transcript is the shared coordinate system, and gnomAD will
hand you both of its identifiers:

```
OPTN   ENST00000378747.8 / NM_001008212.2
BRCA1  ENST00000357654.9 / NM_007294.4
```

The RefSeq id on the right is exactly the transcript ClinVar numbers its
protein changes against, the Ensembl id on the left is what you scope a gnomAD
query to, and both are in frame with the UniProt canonical sequence. One
`mane_select_transcript { ensembl_id refseq_id }` field ties the three sources
together.

**Query gnomAD by transcript, not by gene.** This is the one real trap. The
gene-level `variants` query reports each variant's *most severe* consequence
across all transcripts, so its `hgvsp` can be numbered against a minor isoform.
Captured that way, OPTN agreed with UniProt on only 87.5% of positions and
BRCA1 on 96.2%, and no constant offset repairs the difference because it isn't
a frame shift — those rows are simply missense on a different isoform. Scoping
the query to the MANE transcript takes both genes to 100%. It also returns
fewer variants (2,832 rather than 3,230 for OPTN), which is correct: the
excluded ones have no residue on the canonical protein at all.

**Expect to discard about a third of ClinVar.** 169 of 487 OPTN records and 316
of 1,500 BRCA1 records have no protein-level change — they are intronic, splice
or structural variants. Not errors, they just have no residue to attach to a
heatmap cell. BRCA1 also looked like a multi-transcript counterexample, since
its records mention three transcripts, but the other two (`NM_007294.3`, an
older version, and `NM_001408514.1`) carry only non-coding variants.

Keep one defensive guard regardless: check the reported wild-type residue
against the UniProt sequence before trusting a position, and drop rows that
disagree. That single check would have caught every problem described above,
including the AlphaMissense quirk below.

## Known quirks

- AlphaMissense disagrees with UniProt at exactly one OPTN position: it lists
  the wild type at 322 as `K` where UniProt has `E`, which accounts for all 19
  anomalous rows. BRCA1 has no such rows. Likely a UniProt sequence revision
  after the AlphaMissense release.
- ClinVar's `protein_change` field is often empty; the protein-level change is
  more reliably parsed out of `title`, e.g.
  `NM_007294.4(BRCA1):c.2954C>T (p.Pro985Leu)`.
- gnomAD returns `exome: null` for some variants and `genome: null` for others,
  so allele frequency needs a fallback between the two cohorts.
- gnomAD's `hgvsp` uses three-letter residue codes (`p.Ser2Phe`) while
  AlphaMissense uses one-letter (`M1A`). Normalise on ingest.
- Not every gene has a MANE Select transcript. `capture_fixtures.js` falls back
  to `canonical_transcript_id`, but that fallback is unverified — run
  `check_mapping.js` before trusting such a gene.
- BRCA1's mean pLDDT is 41.59 because much of the protein is disordered. It is
  a good test case for the structure viewer: confidence colouring has to stay
  legible when most of the model is low confidence.
