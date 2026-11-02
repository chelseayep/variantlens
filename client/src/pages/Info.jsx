export default function Info() {
  return (
    <article className="info-page">
      <header className="info-hero">
        <p className="info-eyebrow">IT5007 · Group 4 · Mid-stage review</p>
        <h1>About this explorer</h1>
        <p className="info-lede">
          A full-stack dashboard that scores every possible amino-acid substitution
          on a protein, then overlays clinical and population evidence on the same
          residue coordinates.
        </p>
      </header>

      <section className="info-section">
        <h2>What problem it addresses</h2>
        <p>
          Variants of uncertain significance (VUS) are hard to triage. Existing
          portals either show only observed variants, or precomputed scores for a
          fixed set of human proteins. This project integrates live scoring with
          ClinVar and gnomAD on a shared UniProt coordinate system.
        </p>
      </section>

      <section className="info-section">
        <h2>What you can try now</h2>
        <ul>
          <li>
            Search a UniProt accession (try <code>Q96CV9</code> for OPTN, or{' '}
            <code>P38398</code> for BRCA1).
          </li>
          <li>
            Inspect the 20×L mutational heatmap scored by ESM-2, or compare it with AlphaMissense.
          </li>
          <li>
            Click a cell to open the evidence panel (score, percentile, ClinVar,
            gnomAD) and highlight that residue in the AlphaFold structure.
          </li>
        </ul>
      </section>

      <section className="info-section">
        <h2>Architecture</h2>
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
      </section>

      <section className="info-section">
        <h2>Data sources</h2>
        <ul>
          <li>UniProt — canonical sequence and annotations</li>
          <li>AlphaFold DB — structure (mmCIF) and pLDDT</li>
          <li>ClinVar — germline classifications (MANE Select transcript)</li>
          <li>gnomAD — allele frequencies (MANE Select transcript)</li>
        </ul>
      </section>

      <section className="info-section info-section-muted">
        <h2>Still to come</h2>
        <p>
          Placeholder for the review deck: ESM-2 scorer, URL-encoded dashboard state,
          stronger loading/error handling, and production packaging. This page will
          grow into the project write-up.
        </p>
      </section>
    </article>
  );
}
