import { useMemo, useState } from 'react';
import AddTrackModal from './AddTrackModal';
import { describeItem, nextTrackColor, trackPositions } from '../../lib/customTracks';
import { useViewState } from '../../state/ViewState';
import './styles.css';

const TICK_STEPS = [10, 20, 50, 100, 200, 250, 500, 1000];

function rulerTicks(length) {
  const step = TICK_STEPS.find((s) => s >= length / 8) ?? 1000;
  const ticks = [1];
  for (let p = step; p < length - step / 3; p += step) ticks.push(p);
  ticks.push(length);
  return ticks;
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `track-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * "Map your residues": user-supplied tracks drawn on the sequence axis, and
 * mirrored onto the heatmap (outlines) and the 3D structure (colour).
 */
export default function CustomTracks({ sequence }) {
  const {
    customTracks,
    addCustomTrack,
    removeCustomTrack,
    updateCustomTrack,
    selection,
    setSelection,
  } = useViewState();
  const [adding, setAdding] = useState(false);
  const length = sequence.length;
  const ticks = useMemo(() => rulerTicks(length), [length]);
  // Narrow items would vanish on a long protein, so every mark gets a minimum width.
  const minWidth = Math.max(1, length / 250);
  const percent = (position) => ((position - 0.5) / length) * 100;

  function handleAdd(track) {
    addCustomTrack({ id: newId(), visible: true, ...track });
    setAdding(false);
  }

  return (
    <section className="panel custom-tracks">
      <div className="panel-heading panel-heading-row">
        <div>
          <h2>Your residues</h2>
          <p>
            Upload your own positions, ranges or variants to see them on the sequence, heatmap and
            structure. Saved in this browser.
          </p>
        </div>
        <button type="button" className="button-primary" onClick={() => setAdding(true)}>
          + Add custom track
        </button>
      </div>

      {customTracks.length === 0 ? (
        <button type="button" className="custom-tracks-empty" onClick={() => setAdding(true)}>
          <strong>No custom tracks yet.</strong>
          <span>Paste a list like <code>E50K</code>, <code>98</code> or <code>120-180</code>, or upload a CSV.</span>
        </button>
      ) : (
        <div className="custom-tracks-grid">
          <div className="custom-track-label" aria-hidden="true" />
          <div className="custom-track-ruler" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} style={{ left: `${percent(t)}%` }}>
                {t}
              </span>
            ))}
          </div>
          <div aria-hidden="true" />

          {customTracks.map((track) => {
            const visible = track.visible !== false;
            const residues = trackPositions(track).length;
            return (
              <div className="custom-track-row" key={track.id}>
                <div className="custom-track-label">
                  <span className="custom-track-swatch" style={{ background: track.color }} />
                  <span className="custom-track-name" title={track.name}>
                    {track.name}
                  </span>
                  <span className="custom-track-count">
                    {residues} {residues === 1 ? 'residue' : 'residues'}
                  </span>
                </div>

                <svg
                  className={visible ? 'custom-track-strip' : 'custom-track-strip is-hidden'}
                  viewBox={`0 0 ${length} 1`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`${track.name}: ${track.items.map(describeItem).join(', ')}`}
                >
                  <rect x="0" y="0.45" width={length} height="0.1" className="custom-track-axis" />
                  {track.items.map((item, i) => (
                    <rect
                      key={`${item.line ?? i}-${describeItem(item)}`}
                      x={item.from - 1}
                      y={item.kind === 'range' ? 0.2 : 0}
                      width={Math.max(item.to - item.from + 1, minWidth)}
                      height={item.kind === 'range' ? 0.6 : 1}
                      fill={track.color}
                      className="custom-track-mark"
                      onClick={() => setSelection({ position: item.from, alt: item.alt ?? null })}
                    >
                      <title>
                        {describeItem(item)}
                        {item.label ? ` · ${item.label}` : ''}
                      </title>
                    </rect>
                  ))}
                  {selection && (
                    <rect
                      x={selection.position - 1}
                      y="0"
                      width={minWidth / 2}
                      height="1"
                      className="custom-track-cursor"
                    />
                  )}
                </svg>

                <div className="custom-track-actions">
                  <button
                    type="button"
                    onClick={() => updateCustomTrack(track.id, { visible: !visible })}
                    aria-pressed={visible}
                    title={visible ? 'Hide from heatmap and structure' : 'Show on heatmap and structure'}
                  >
                    {visible ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    className="custom-track-delete"
                    onClick={() => removeCustomTrack(track.id)}
                    aria-label={`Delete ${track.name}`}
                    title="Delete track"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {adding && (
        <AddTrackModal
          sequence={sequence}
          defaultColor={nextTrackColor(customTracks)}
          onAdd={handleAdd}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  );
}
