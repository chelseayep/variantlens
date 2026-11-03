import { PLDDT_BANDS } from '../../lib/colors';
import { COLOR_MODES } from '../../lib/residueColoring';

export function ColorBySelect({ value, onChange, alt }) {
  return (
    <label className="color-by">
      <span>Colour by</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {COLOR_MODES.map((mode) => (
          <option key={mode.id} value={mode.id} disabled={mode.id === 'alt' && !alt}>
            {mode.id === 'alt'
              ? alt
                ? `Substitution to ${alt} at every residue`
                : 'Substitution to … (select a heatmap cell)'
              : mode.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ColorLegend({ legend }) {
  if (!legend) {
    return (
      <div className="color-legend">
        <span className="color-legend-title">AlphaFold confidence (pLDDT)</span>
        <span className="color-legend-swatches">
          {PLDDT_BANDS.map((band) => (
            <span key={band.min}>
              <span className="color-legend-swatch" style={{ background: band.color }} />
              {band.label}
            </span>
          ))}
        </span>
      </div>
    );
  }

  return (
    <div className="color-legend">
      <span className="color-legend-title">{legend.title}</span>
      <span className="color-legend-scale">
        <span>{legend.low}</span>
        <span className="color-legend-bar" style={{ background: legend.gradient }} />
        <span>{legend.high}</span>
      </span>
      {legend.note && <span className="color-legend-note">{legend.note}</span>}
    </div>
  );
}
