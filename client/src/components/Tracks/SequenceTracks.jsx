import { useViewState } from '../../state/ViewState';
import ClinVarTrack from './ClinVarTrack';
import FeatureTrack from './FeatureTrack';
import GnomadTrack from './GnomadTrack';
import PlddtTrack from './PlddtTrack';
import ScoreTrack from './ScoreTrack';

/** The annotation tracks under the navigator, all drawn over the visible range. */
export default function SequenceTracks({ sequence, features, plddt, variants, predictions }) {
  const { visibleRange } = useViewState();
  const from = visibleRange?.from ?? 1;
  const to = visibleRange?.to ?? sequence.length;
  const shared = { sequence, from, to };

  return (
    <div className="tracks">
      {plddt ? (
        <PlddtTrack plddt={plddt} {...shared} />
      ) : (
        <p className="track-empty">No AlphaFold confidence for this protein.</p>
      )}
      <FeatureTrack features={features} {...shared} />
      {variants.length > 0 ? (
        <>
          <ClinVarTrack variants={variants} {...shared} />
          <GnomadTrack variants={variants} {...shared} />
        </>
      ) : (
        <p className="track-empty">No ClinVar or gnomAD variants for this protein.</p>
      )}
      <ScoreTrack predictions={predictions} {...shared} />
    </div>
  );
}