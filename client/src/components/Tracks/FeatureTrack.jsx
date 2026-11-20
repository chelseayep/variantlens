import { useMemo } from 'react';
import { featureLanes } from '../../lib/tracks';
import Track from './Track';

const LANE_HEIGHT = 16;

/** UniProt features: spans (domains, regions…) in lanes, single-residue sites as ticks. */
export default function FeatureTrack({ features, from, to }) {
  const { lanes, sites } = useMemo(
    () => ({
      lanes: featureLanes(features.filter((f) => f.start !== f.end)),
      sites: features.filter((f) => f.start === f.end),
    }),
    [features],
  );
  const inView = (f) => f.end >= from && f.start <= to;
  const tooltipFor = (list) => (p) =>
    list
      .filter((f) => f.start <= p && f.end >= p)
      .map((f) => (f.start === f.end ? `${f.description} (${f.start})` : `${f.description} (${f.start}–${f.end})`))
      .join(' · ');

  return (
    <>
      {lanes.length > 0 && (
        <Track
          label="Features"
          from={from}
          to={to}
          height={lanes.length * LANE_HEIGHT}
          tooltip={tooltipFor(lanes.flat())}
        >
          {({ x }) =>
            lanes.flatMap((lane, i) =>
              lane.filter(inView).map((f, j) => {
                // Clamped to the view, so a domain that starts off-screen keeps its label visible.
                const start = Math.max(f.start, from);
                const end = Math.min(f.end, to);
                return (
                  <div
                    key={`${i}-${j}`}
                    className="track-feature"
                    style={{
                      left: `${x(start)}%`,
                      width: `${x(end + 1) - x(start)}%`,
                      top: i * LANE_HEIGHT + 1,
                      height: LANE_HEIGHT - 2,
                    }}
                  >
                    {f.description}
                  </div>
                );
              }),
            )
          }
        </Track>
      )}
      {sites.length > 0 && (
        <Track label="Sites" from={from} to={to} height={12} tooltip={tooltipFor(sites)}>
          {({ x }) =>
            sites.filter(inView).map((f, i) => (
              <div
                key={i}
                className="track-site"
                style={{ left: `${x(f.start)}%`, width: `${x(f.start + 1) - x(f.start)}%` }}
              />
            ))
          }
        </Track>
      )}
    </>
  );
}