import { Link, useNavigate } from 'react-router-dom';
import Search from '../components/Search';

const EXAMPLES = [
  { accession: 'Q96CV9', gene: 'OPTN' },
  { accession: 'P38398', gene: 'BRCA1' },
];

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="explorer">
      <header className="explorer-header">
        <div>
          <h1>Explore a protein</h1>
          <p className="explorer-subtitle">
            Score every substitution live with ESM-2, then check it against ClinVar, gnomAD and
            the AlphaFold structure.
          </p>
        </div>
        <Search onSearch={(acc) => acc && navigate(`/protein/${acc.toUpperCase()}`)} />
      </header>
      <div className="explorer-empty">
        <p>Try an example:</p>
        <p className="explorer-empty-hint">
          {EXAMPLES.map(({ accession, gene }, i) => (
            <span key={accession}>
              {i > 0 && ' · '}
              <Link to={`/protein/${accession}`} className="text-button">
                {gene} ({accession})
              </Link>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}