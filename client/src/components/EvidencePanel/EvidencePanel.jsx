import { useMemo } from 'react';
import { useViewState } from '../../state/ViewState';
import './styles.css';

function percentileRank(sorted, value) {
  let count = 0;
  for (const s of sorted) {
    if (s <= value) count++;
    else break;
  }
  return sorted.length === 0 ? 0 : count / sorted.length;
}

function clinvarUrl(accession) {
  const id = accession?.match(/\d+/)?.[0];
  return id ? `https://www.ncbi.nlm.nih.gov/clinvar/variation/${id}/` : null;
}

function formatFrequency(freq) {
  if (freq == null) return null;
  if (freq === 0) return '0';
  if (freq < 0.0001) return freq.toExponential(2);
  return freq.toPrecision(3);
}

// Render only while a cell is selected; the explorer shows a placeholder otherwise.
export default function EvidencePanel({
  sequence,
  predictions,
  variantByKey,
  clinvarTruncated,
  clinvarTotal,
}) {
  const { position, alt } = useViewState().selection;
  const ref = sequence[position - 1];
  const label = `${ref}${position}${alt}`;

  const row = predictions.alphabet.indexOf(alt);
  const score = row === -1 ? null : predictions.scores[row][position - 1];

  const sortedScores = useMemo(() => {
    const values = [];
    const { alphabet, scores } = predictions;
    for (let col = 0; col < sequence.length; col++) {
      const wt = sequence[col];
      for (let r = 0; r < alphabet.length; r++) {
        if (alphabet[r] === wt) continue;
        values.push(scores[r][col]);
      }
    }
    values.sort((a, b) => a - b);
    return values;
  }, [predictions, sequence]);

  const percentile = score == null ? null : percentileRank(sortedScores, score);
  const evidence = variantByKey.get(`${position}${alt}`);

  return (
    <aside className="evidence-panel">
      <h2>{label}</h2>

      <dl>
        <dt>Score</dt>
        <dd>{score == null ? '—' : score.toFixed(2)}</dd>
        <dt>Percentile</dt>
        <dd>
          {percentile == null ? '—' : `${(percentile * 100).toFixed(1)}%`}
          <span className="evidence-hint"> of non-wild-type scores ≤ this one</span>
        </dd>
      </dl>

      <h3>ClinVar</h3>
      {!evidence || evidence.clinvarRecords.length === 0 ? (
        <p>No ClinVar record for this substitution.</p>
      ) : (
        <>
          <dl>
            <dt>Classification</dt>
            <dd>{evidence.classification ?? '—'}</dd>
            <dt>Review status</dt>
            <dd>{evidence.reviewStatus ?? '—'}</dd>
          </dl>
          <ul className="evidence-clinvar-list">
            {evidence.clinvarRecords.map((record) => {
              const href = clinvarUrl(record.accession);
              return (
                <li key={record.accession}>
                  {href ? (
                    <a href={href} target="_blank" rel="noreferrer">
                      {record.accession}
                    </a>
                  ) : (
                    record.accession
                  )}
                  {': '}
                  {record.classification ?? 'unclassified'}
                  {record.reviewStatus ? ` (${record.reviewStatus})` : ''}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <h3>gnomAD</h3>
      {evidence?.alleleFrequency == null ? (
        <p>No gnomAD allele frequency for this substitution.</p>
      ) : (
        <dl>
          <dt>Allele frequency</dt>
          <dd>{formatFrequency(evidence.alleleFrequency)}</dd>
          <dt>Allele count</dt>
          <dd>
            {evidence.alleleCount} / {evidence.alleleNumber}
          </dd>
        </dl>
      )}

      {clinvarTruncated && (
        <p className="evidence-truncated">
          ClinVar list is truncated ({clinvarTotal?.toLocaleString()} records for this gene;
          only the first batch was fetched).
        </p>
      )}
    </aside>
  );
}
