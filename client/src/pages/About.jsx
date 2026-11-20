const FEATURES = [
  {
    name: 'Mutational heatmap',
    body: 'The 20×L grid scoring every possible substitution at every residue. Use the scorer toggle to switch between live ESM-2 scores and precomputed AlphaMissense scores.',
  },
  {
    name: 'Evidence panel',
    body: 'Click a cell to see its score, percentile, ClinVar classification and gnomAD frequency.',
  },
  {
    name: '3D structure viewer',
    body: 'The AlphaFold structure displayed in Mol* with the selected residue highlighted. The structure can be coloured by pLDDT or variant effect.',
  },
  {
    name: 'Zoom to region',
    body: 'Zoom to a region of the sequence by clicking and dragging on the sequence tracks. This will also zoom the 3D structure viewer to the same region.',
  },
  {
    name: 'Sequence tracks',
    body: 'Placeholder: UniProt features, pLDDT, ClinVar and gnomAD aligned along the sequence, with a navigator to zoom in.',
  },
  {
    name: 'Filters',
    body: 'Narrow the view by score range, ClinVar class and other criteria.',
  },
  {
    name: 'Score comparison',
    body: 'A scatter plot of ESM-2 against AlphaMissense, highlighting where the two prediction models disagree.',
  },
  {
    name: 'Custom tracks',
    body: 'Upload your own per-residue annotations and overlay them on the tracks and structure.',
  },
  {
    name: 'Save & share',
    body: 'Save a view or share a link that restores the exact dashboard state.',
  },
];

const TOOLS = [
  {
    id: 'esm2',
    name: 'ESM-2',
    what: 'A protein language model from Meta AI, trained on millions of natural protein sequences. It learns evolutionary constraints directly from sequence, so it needs no alignment or structure as input.',
    how: 'For each substitution we score the variant with the log-likelihood ratio, log p(mutant) − log p(wild-type), using the masked-marginal approach: the position is masked and the model predicts the amino-acid probabilities in that context. The score is unsupervised and was never trained on clinical labels.',
    read: 'More negative scores mean the substitution is less likely to be tolerated, and so more likely to be disruptive. Scores near zero or positive suggest the change is compatible with the sequence context. Scores are relative, not calibrated probabilities, so compare variants within the same protein.',
    refs: [
      'Lin Z. et al. Evolutionary-scale prediction of atomic-level protein structure with a language model. Science 379, 1123–1130 (2023). DOI: 10.1126/science.ade2574',
      'Meier J. et al. Language models enable zero-shot prediction of the effects of mutations on protein function. NeurIPS 34 (2021).',
    ],
  },
  {
    id: 'alphamissense',
    name: 'AlphaMissense',
    what: 'A deep-learning model from Google DeepMind that predicts how likely a human missense variant is to be pathogenic. Precomputed predictions cover essentially every possible single amino-acid substitution across the human proteome.',
    how: 'It adapts the AlphaFold architecture and is fine-tuned on population frequency data from humans and closely related primates, rather than on clinical labels. Raw outputs are then calibrated against ClinVar so that scores map to an approximate probability of pathogenicity.',
    read: 'Scores range from 0 to 1. Below 0.34 is likely benign, above 0.564 is likely pathogenic, and values in between are ambiguous. Treat it as supporting computational evidence, not a diagnosis.',
    refs: [
      'Cheng J. et al. Accurate proteome-wide missense variant effect prediction with AlphaMissense. Science 381, eadg7492 (2023). DOI: 10.1126/science.adg7492',
    ],
  },
  {
    id: 'uniprot',
    name: 'UniProt',
    what: 'The reference knowledgebase for protein sequences and functional annotation. We use it as the canonical coordinate system, so every other data source is mapped to the same residue numbering.',
    how: 'We retrieve the canonical (reviewed, Swiss-Prot where available) sequence plus curated feature annotations: domains, active and binding sites, post-translational modifications, and transmembrane or signal regions.',
    read: 'Features appear as coloured tracks aligned to the sequence. A selected variant that falls inside a feature, such as an active site or a domain, may be more likely to affect function. Absence of an annotation does not mean absence of function.',
    refs: [
      'The UniProt Consortium. UniProt: the Universal Protein Knowledgebase in 2025. Nucleic Acids Research 53(D1), D609–D617 (2025). DOI: 10.1093/nar/gkae1010',
    ],
  },
  {
    id: 'alphafold',
    name: 'AlphaFold DB & pLDDT',
    what: 'A database of protein 3D structures predicted by AlphaFold, used here to show where a variant sits in the folded protein. These are computational predictions, not experimentally determined structures.',
    how: 'The model for the UniProt accession is fetched from AlphaFold DB. Because AlphaFold DB is indexed by UniProt, residue numbers line up directly with our sequence tracks. Each residue is coloured by its pLDDT confidence score.',
    read: 'pLDDT bands: above 90 is very high confidence, 70–90 is confident, 50–70 is low, and below 50 is very low. Very low regions are often intrinsically disordered, so a variant there should be interpreted cautiously from a structural standpoint.',
    refs: [
      'Jumper J. et al. Highly accurate protein structure prediction with AlphaFold. Nature 596, 583–589 (2021). DOI: 10.1038/s41586-021-03819-2',
      'Varadi M. et al. AlphaFold Protein Structure Database in 2024. Nucleic Acids Research 52(D1), D368–D375 (2024). DOI: 10.1093/nar/gkad1011',
    ],
  },
  {
    id: 'clinvar',
    name: 'ClinVar',
    what: 'A public NCBI archive of reported relationships between human genetic variants and conditions, with the clinical significance assigned by submitting laboratories and expert panels.',
    how: 'Variants are matched to the protein change through the MANE Select transcript, the single transcript agreed on by NCBI and EMBL-EBI for each gene. We show the aggregate classification, the associated conditions and the review status.',
    read: 'Classifications range from benign through variant of uncertain significance (VUS) to pathogenic. A VUS means the evidence is insufficient either way. Review stars (0–4) reflect the level of evidence and agreement: more stars means more reliable, and conflicting interpretations lower confidence.',
    refs: [
      'Landrum M.J. et al. ClinVar: improving access to variant interpretations and supporting evidence. Nucleic Acids Research 46(D1), D1062–D1067 (2018). DOI: 10.1093/nar/gkx1153',
      'Morales J. et al. A joint NCBI and EMBL-EBI transcript set for clinical genomics and research. Nature 604, 310–315 (2022). DOI: 10.1038/s41586-022-04558-8',
    ],
  },
  {
    id: 'gnomad',
    name: 'gnomAD',
    what: 'The Genome Aggregation Database, which reports allele frequencies from large-scale exome and genome sequencing of unrelated individuals, mostly without severe early-onset disease.',
    how: 'We query gnomAD v4 for the same MANE Select transcript and report the overall allele frequency, allele count and, where available, the maximum frequency across genetic ancestry groups.',
    read: 'Variants that are common in the population are unlikely to cause rare, severe disease, while very rare or absent variants carry no such reassurance. Frequency is one line of evidence and does not by itself prove a variant is benign, particularly for late-onset or recessive conditions.',
    refs: [
      'Chen S. et al. A genomic mutational constraint map using variation in 76,156 human genomes. Nature 625, 92–100 (2024). DOI: 10.1038/s41586-023-06045-0',
      'Karczewski K.J. et al. The mutational constraint spectrum quantified from variation in 141,456 humans. Nature 581, 434–443 (2020). DOI: 10.1038/s41586-020-2308-7',
    ],
  },
];

export default function About() {
  return (
    <article className="info-page">
      <header className="info-hero">
        <h1>About VariantLens</h1>
        <p className="info-lede">
          A full-stack dashboard that scores every possible amino-acid substitution
          on a protein, then overlays clinical and population evidence on the same
          residue coordinates.
        </p>
      </header>

      <details className="info-section info-dropdown" open>
        <summary>
          <h2>Background</h2>
          <span className="info-dropdown-hint">Why variant interpretation needs better tools</span>
        </summary>
        <div className="info-dropdown-body">
          <h3>The problem</h3>
          <p>
            Clinical genetic testing often turns up <strong>variants of uncertain significance
            (VUS)</strong>: changes where there is not enough evidence to say whether they are
            harmful or benign. These results are hard to act on, for patients and clinicians alike.
          </p>
          <p>
            Computational predictors can help triage VUS by adding another line of evidence
            alongside clinical reports and population data. The National Human Genome Research
            Institute has set the goal of making the clinical relevance of any genomic variant
            readily predictable.
          </p>

          <h3>What already exists</h3>
          <p>
            Several platforms already bring sequence, structure and predictions together, but each
            leaves part of the picture out:
          </p>
          <table className="info-table">
            <thead>
              <tr>
                <th>Tool</th>
                <th>What it does</th>
                <th>Gap</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>AlphaFold DB (AlphaMissense view)</td>
                <td>Heatmap and 3D viewer on each entry page</td>
                <td>Precomputed lookup, limited to human canonical proteins</td>
              </tr>
              <tr>
                <td>ProtVar</td>
                <td>Variant-first annotation aggregator</td>
                <td>Shows reported variants, not every possible substitution</td>
              </tr>
              <tr>
                <td>Genomics 2 Proteins portal</td>
                <td>Maps around 20 million variants onto structures</td>
                <td>Observed variants only</td>
              </tr>
            </tbody>
          </table>

          <h3>What VariantLens adds</h3>
          <ul>
            <li>
              <strong>No programming or compute needed.</strong> Many prediction methods are only
              usable with coding experience and significant hardware; VariantLens runs them behind
              a search bar.
            </li>
            <li>
              <strong>Live scoring of any sequence.</strong> Scores are computed on demand rather
              than looked up from a table restricted to human canonical proteins, with validation
              performance shown alongside the predictions.
            </li>
            <li>
              <strong>The full mutational landscape, with evidence.</strong> Closest in spirit to
              the AlphaFold DB view, but every substitution is shown together with ClinVar, gnomAD
              and a PSSM baseline to give more evidence for triaging VUS.
            </li>
          </ul>
        </div>
      </details>

      <details className="info-section info-dropdown">
        <summary>
          <h2>Features</h2>
          <span className="info-dropdown-hint">What you can do in the explorer</span>
        </summary>
        <div className="info-dropdown-body">
          <ul className="info-feature-list">
            {FEATURES.map(({ name, body }) => (
              <li key={name}>
                <strong>{name}</strong> — {body}
              </li>
            ))}
          </ul>
        </div>
      </details>

      <details className="info-section info-dropdown">
        <summary>
          <h2>Data</h2>
          <span className="info-dropdown-hint">Sources, how to read them, and references</span>
        </summary>
        <div className="info-dropdown-body">
          {TOOLS.map(({ id, name, what, how, read, refs }) => (
            <div key={id} className="info-tool">
              <h3 className="info-tool-name">{name}</h3>
              <h4>What it is</h4>
              <p>{what}</p>
              <h4>How we use it</h4>
              <p>{how}</p>
              <h4>How to read it</h4>
              <p>{read}</p>
              <h4>References</h4>
              <ul className="info-refs">
                {refs.map((ref) => (
                  <li key={ref}>{ref}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>

      <details className="info-section info-dropdown">
        <summary>
          <h2>Architecture</h2>
          <span className="info-dropdown-hint">How the app is built</span>
        </summary>
        <div className="info-dropdown-body">
          <div className="info-grid">
            <div>
              <h3>Client</h3>
              <p>Search, heatmap, Mol* viewer, evidence panel, shared selection state.</p>
            </div>
            <div>
              <h3>Server</h3>
              <p>UniProt, AlphaFold, ClinVar, gnomAD, coordinate mapping, Mongo cache.</p>
            </div>
            <div>
              <h3>Inference</h3>
              <p>Sequence in → 20×L score matrix out. Scorers are interchangeable.</p>
            </div>
          </div>
        </div>
      </details>
    </article>
  );
}
