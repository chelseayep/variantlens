import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Search from '../components/Search';
import { IS_DEMO, demoProteins } from '../api/demo';

const EXAMPLES = [
  { accession: 'Q96CV9', gene: 'OPTN' },
  { accession: 'P38398', gene: 'BRCA1' },
];

// The live site offers a couple of examples; the demo offers every bundled protein.
function useExamples() {
  const [examples, setExamples] = useState(IS_DEMO ? [] : EXAMPLES);
  useEffect(() => {
    if (!IS_DEMO) return undefined;
    const controller = new AbortController();
    demoProteins({ signal: controller.signal }).then(setExamples, () => {});
    return () => controller.abort();
  }, []);
  return examples;
}

const USE_CASES = [
  {
    title: 'Triage variants of uncertain significance',
    body: 'Given a list of variants, a clinician or curator would use the explorer to prioritise variants of uncertain significance (VUS) for follow-up.',
  },  
  {
    title: 'Plan mutagenesis experiments',
    body: 'Researchers could use the explorer to pick residues and substitutions worth testing in the lab.',
  },
  {
    title: 'Connect sequence, structure and clinical evidence',
    body: 'Students can use the explorer to connect sequence, structure and clinical evidence in one view.',
  },
];

const SOURCES = [
  {
    name: 'ESM-2',
    role: 'Predicted variant effect scores',
    body: 'A protein language model that scores every substitution live.',
  },
  {
    name: 'AlphaMissense',
    role: 'Precomputed pathogenicity',
    body: 'A comparison scorer for human missense variants.',
  },
  {
    name: 'UniProt',
    role: 'Sequence & annotations',
    body: 'The canonical sequence, domains and functional sites.',
  },
  {
    name: 'AlphaFold DB',
    role: '3D structure & confidence',
    body: 'Predicted 3D structures and per-residue pLDDT.',
  },
  {
    name: 'ClinVar',
    role: 'Clinical classifications',
    body: 'Reported germline classifications on the MANE Select transcript.',
  },
  {
    name: 'gnomAD',
    role: 'Population frequencies',
    body: 'Stated frequencies of each variant in the general population.',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const examples = useExamples();

  return (
    <div className="home">
      <section className="home-hero">
        <p className="info-eyebrow">Protein variant explorer</p>
        <h1>See what a single amino-acid change could mean.</h1>
        <p className="home-lede">
          Explore the effects of protein variants through sequence, structure and clinical evidence.
        </p>
        <div className="home-search">
          <Search onSearch={(acc) => acc && navigate(`/protein/${acc.toUpperCase()}`)} />
          <p className="home-examples">
            {IS_DEMO ? 'Preloaded in this demo:' : 'Try an example:'}{' '}
            {examples.map(({ accession, gene, why }, i) => (
              <span key={accession}>
                {i > 0 && ' · '}
                <Link to={`/protein/${accession}`} className="text-button" title={why}>
                  {gene} ({accession})
                </Link>
              </span>
            ))}
          </p>
        </div>
      </section>

      <section className="home-section">
        <h2>What you can use it for</h2>
        <div className="home-grid home-grid-3">
          {USE_CASES.map(({ title, body }) => (
            <div key={title} className="home-card">
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section">
        <div className="home-section-heading">
          <h2>Where the data comes from</h2>
          <Link to="/about" className="text-button">
            Read more on the About page
          </Link>
        </div>
        <div className="home-grid home-grid-3">
          {SOURCES.map(({ name, role, body }) => (
            <div key={name} className="home-card">
              <p className="home-card-tag">{role}</p>
              <h3>{name}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
