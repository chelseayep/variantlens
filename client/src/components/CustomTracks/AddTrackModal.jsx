import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { parseResidueList } from '../../lib/hgvs';
import { TRACK_COLORS, exampleUpload } from '../../lib/customTracks';

const MAX_FILE_BYTES = 1_000_000;
const MAX_ERRORS_SHOWN = 30;

/**
 * Form for a new custom track: paste or upload residues, see each line
 * validated against the sequence as you type, then keep the valid lines.
 */
export default function AddTrackModal({ sequence, defaultColor, onAdd, onClose }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(defaultColor);
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const nameRef = useRef(null);
  const ids = useId();

  const deferredText = useDeferredValue(text);
  const result = useMemo(() => parseResidueList(deferredText, sequence), [deferredText, sequence]);
  const nameMissing = name.trim() === '';
  const canAdd = !nameMissing && result.items.length > 0;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function readFile(file) {
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setFileError(`${file.name} is larger than 1 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result));
      if (nameMissing) setName(file.name.replace(/\.(csv|tsv|txt)$/i, ''));
    };
    reader.onerror = () => setFileError(`Could not read ${file.name}.`);
    reader.readAsText(file);
  }

  function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!canAdd) return;
    onAdd({ name: name.trim(), color, items: parseResidueList(text, sequence).items });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ids}-title`}
        onSubmit={submit}
        noValidate
      >
        <header className="modal-head">
          <h2 id={`${ids}-title`}>Map your residues</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="modal-body">
          <div className="track-form-row">
            <label className="track-field track-field-grow">
              <span>Track name</span>
              <input
                ref={nameRef}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Patient cohort A"
                maxLength={60}
                aria-invalid={submitted && nameMissing}
              />
              {submitted && nameMissing && <em className="track-field-error">Give the track a name.</em>}
            </label>
            <fieldset className="track-field">
              <legend>Colour</legend>
              <div className="track-colors">
                {TRACK_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={c === color ? 'track-color is-on' : 'track-color'}
                    style={{ background: c }}
                    aria-label={`Colour ${c}`}
                    aria-pressed={c === color}
                    onClick={() => setColor(c)}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  aria-label="Custom colour"
                />
              </div>
            </fieldset>
          </div>

          <div className="track-field">
            <div className="track-input-head">
              <label htmlFor={`${ids}-text`}>Residues, one per line</label>
              <div className="track-input-actions">
                <button type="button" className="text-button" onClick={() => setText(exampleUpload(sequence))}>
                  Load example
                </button>
                <label className="track-file">
                  Upload .csv / .tsv / .txt
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,text/plain,text/csv"
                    onChange={(e) => readFile(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <textarea
              id={`${ids}-text`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder={'98\nE50K, patient variant\np.Glu50Lys\n120-180, binding region'}
            />
            <p className="track-hint">
              Accepts a position (<code>98</code>), a range (<code>120-180</code>), or a substitution
              (<code>E50K</code> or <code>p.Glu50Lys</code>), each with an optional label after a
              comma or tab.
            </p>
            {fileError && <p className="track-field-error">{fileError}</p>}
          </div>

          {text.trim() && (
            <div className="track-validation" aria-live="polite">
              <p className="track-validation-summary">
                <span className="track-ok">✓ {result.items.length} valid</span>
                {result.errors.length > 0 && (
                  <span className="track-bad">
                    ⚠ {result.errors.length} {result.errors.length === 1 ? 'line' : 'lines'} skipped
                  </span>
                )}
              </p>
              {result.errors.length > 0 && (
                <ul className="track-errors">
                  {result.errors.slice(0, MAX_ERRORS_SHOWN).map((err) => (
                    <li key={err.line}>
                      <span className="track-error-line">Line {err.line}</span>
                      <code>{err.text}</code>
                      <span>{err.message}</span>
                    </li>
                  ))}
                  {result.errors.length > MAX_ERRORS_SHOWN && (
                    <li>…and {result.errors.length - MAX_ERRORS_SHOWN} more.</li>
                  )}
                </ul>
              )}
            </div>
          )}
          {submitted && result.items.length === 0 && (
            <p className="track-field-error">Add at least one valid line.</p>
          )}
        </div>

        <footer className="modal-foot">
          <button type="button" className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={submitted && !canAdd}>
            {result.items.length > 0
              ? `Add track (${result.items.length} ${result.items.length === 1 ? 'item' : 'items'})`
              : 'Add track'}
          </button>
        </footer>
      </form>
    </div>
  );
}
