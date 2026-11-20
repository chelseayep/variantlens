import { useState } from 'react';
import { positionAtClientX } from '../../lib/range';
import { useViewState } from '../../state/ViewState';

export default function Track({ label, from, to, height = 24, tooltip, children }) {
    const { selection, setSelection } = useViewState();
    const [hover, setHover] = useState(null);
    const span = to - from + 1;
    const x = (position) => ((position - from) / span) * 100;
    const selected = selection?.position;
    const at = (event) =>
      positionAtClientX(event.clientX, event.currentTarget.getBoundingClientRect(), from, to);
    return (
      <div className="track">
        <span className="track-label">{label}</span>
        <div
          className="track-body"
          style={{ height }}
          onPointerMove={(e) => setHover(at(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => setSelection({ position: at(e), alt: null })}
        >
          {children({ x, span })}
          {selected >= from && selected <= to && (
            <div className="seqnav-cursor" style={{ left: `${x(selected + 0.5)}%` }} />
          )}
          {hover != null && tooltip?.(hover) && (
            <div className="track-tooltip" style={{ left: `${x(hover + 0.5)}%` }}>
              {tooltip(hover)}
            </div>
          )}
        </div>
      </div>
    );
  }