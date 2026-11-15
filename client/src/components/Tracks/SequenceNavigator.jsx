import { useEffect, useMemo, useRef } from 'react';
import { centerRange, moveRange, positionAtClientX, rulerTicks, zoomRange } from '../../lib/range';
import { useViewState } from '../../state/ViewState';

import './styles.css';

/**
 * The whole sequence with a window over the visible range. Drag the window to
 * pan, drag its edges to resize, click outside it to jump there, and
 * Ctrl/⌘ + scroll to zoom around the cursor. Arrow keys work on the focused
 * window or edge, with Shift for steps of 10.
 */
export default function SequenceNavigator({ length }) {
  const { visibleRange, setVisibleRange, selection } = useViewState();
  const range = visibleRange ?? { from: 1, to: length };
  const ticks = useMemo(() => rulerTicks(length), [length]);
  const trackRef = useRef(null);
  const drag = useRef(null);
  // The wheel listener is attached once per protein, so it reads the range from here.
  const rangeRef = useRef(range);
  rangeRef.current = range;

  // Left edge of a residue, as a percentage of the track
  const percent = (position) => ((position - 1) / length) * 100;

  function commit(next) {
    setVisibleRange(next.from === 1 && next.to === length ? null : next);
  }

  function positionAt(clientX) {
    const box = trackRef.current.getBoundingClientRect();
    return positionAtClientX(clientX, trackRef.current.getBoundingClientRect(), 1, length);
  }

  function startDrag(kind) {
    return (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      let start = range;
      if (kind === 'track') {
        start = centerRange(range, positionAt(event.clientX), length);
        commit(start);
      }

      trackRef.current.setPointerCapture(event.pointerId);
      drag.current = {
        kind: kind === 'track' ? 'window' : kind,
        start,
        startX: event.clientX,
        width: trackRef.current.getBoundingClientRect().width,
      };
    };
  }

  function handlePointerMove(event) {
    const d = drag.current;
    if (!d) return;
    commit(moveRange(d.kind, d.start, ((event.clientX - d.startX) / d.width) * length, length));
  }

  function endDrag() {
    drag.current = null;
  }

  function handleKeyDown(kind) {
    return (event) => {
      const step = event.shiftKey ? 10 : 1;
      const delta = { ArrowLeft: -step, ArrowRight: step }[event.key];
      if (!delta) return;
      event.preventDefault();
      event.stopPropagation();
      commit(moveRange(kind, range, delta, length));
    };
  }

  // React's onWheel is passive and can't stop the browser zooming the page,
  // so Ctrl + scroll (and trackpad pinch) needs a native listener.
  useEffect(() => {
    const track = trackRef.current;
    function handleWheel(event) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      commit(zoomRange(rangeRef.current, positionAt(event.clientX), Math.exp(event.deltaY * 0.01), length));
    }
    track.addEventListener('wheel', handleWheel, { passive: false });
    return () => track.removeEventListener('wheel', handleWheel);
  }, [length]);

  // A selection made elsewhere (e.g. the 3D viewer) pans the window to it.
  const selected = selection?.position ?? null;
  useEffect(() => {
    if (selected == null || !visibleRange) return;
    if (selected < visibleRange.from || selected > visibleRange.to) {
      commit(centerRange(visibleRange, selected, length));
    }
  }, [selected]);

  return (
    <div className="seqnav">
      <div className="seqnav-ruler" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ left: `${percent(t + 0.5)}%` }}>{t}</span>
        ))}
      </div>

      <div
        className="seqnav-track"
        ref={trackRef}
        onPointerDown={startDrag('track')}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="seqnav-axis" />
        {selected != null && (
          <div className="seqnav-cursor" style={{ left: `${percent(selected + 0.5)}%` }} />
        )}
        <div
          className="seqnav-window"
          style={{ left: `${percent(range.from)}%`, width: `${percent(range.to + 1) - percent(range.from)}%` }}
          onPointerDown={startDrag('window')}
          onKeyDown={handleKeyDown('window')}
          tabIndex={0}
          aria-label={`Visible residues ${range.from} to ${range.to}. Arrow keys pan.`}
        >
          {['from', 'to'].map((edge) => (
            <div
              key={edge}
              className={`seqnav-handle seqnav-handle-${edge}`}
              onPointerDown={startDrag(edge)}
              onKeyDown={handleKeyDown(edge)}
              tabIndex={0}
              role="slider"
              aria-label={edge === 'from' ? 'Start of visible range' : 'End of visible range'}
              aria-valuemin={1}
              aria-valuemax={length}
              aria-valuenow={range[edge]}
            />
          ))}
        </div>
      </div>

      <div className="seqnav-readout">
        <span>
          Residues {range.from}–{range.to} of {length}
        </span>
        {visibleRange && (
          <button type="button" className="text-button" onClick={() => setVisibleRange(null)}>
            Show all
          </button>
        )}
        <span className="seqnav-hint">Drag to pan · drag edges to resize · Ctrl/⌘ + scroll to zoom</span>
      </div>
    </div>
  );
}