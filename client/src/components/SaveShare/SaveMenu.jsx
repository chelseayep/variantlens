import { useEffect, useState } from 'react';
import Popover from './Popover';
import { BookmarkIcon, CheckIcon, TrashIcon } from './icons';
import { decodeView, encodeView } from '../../lib/viewLink';
import { loadSavedViews, storeSavedViews } from '../../lib/savedViews';

const MAX_SAVED = 50;

const dateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function defaultName(view, gene, sequence) {
  const selection = view.selection;
  if (!selection) return `${gene} view`;
  const ref = sequence?.[selection.position - 1] ?? '';
  return `${gene} ${ref}${selection.position}${selection.alt ?? ''}`;
}

function SaveContent({ view, gene, sequence, onOpen, close }) {
  const [saved, setSaved] = useState(loadSavedViews);
  const [name, setName] = useState(() => defaultName(view, gene, sequence));
  const [justSaved, setJustSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  // A changed view is a new thing to save.
  const query = encodeView(view);
  useEffect(() => setJustSaved(false), [query]);

  function update(next) {
    setSaved(next);
    setFailed(!storeSavedViews(next));
  }

  function save(event) {
    event.preventDefault();
    const entry = {
      id: crypto.randomUUID(),
      name: name.trim() || defaultName(view, gene, sequence),
      gene,
      query,
      savedAt: new Date().toISOString(),
    };
    update([entry, ...saved].slice(0, MAX_SAVED));
    setJustSaved(true);
  }

  return (
    <>
      <p className="popover-title">Save this view</p>
      <form className="save-form" onSubmit={save}>
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setJustSaved(false);
          }}
          aria-label="Name for this view"
          maxLength={80}
          autoFocus
        />
        <button type="submit" className="button-primary" disabled={justSaved}>
          {justSaved ? (
            <>
              <CheckIcon size={14} /> Saved
            </>
          ) : (
            'Save'
          )}
        </button>
      </form>
      {failed && (
        <p className="save-error" role="alert">
          Couldn&apos;t save: this browser is blocking local storage.
        </p>
      )}

      <p className="popover-subtitle">Saved views</p>
      {saved.length === 0 ? (
        <p className="popover-hint">Nothing saved yet.</p>
      ) : (
        <ul className="saved-list">
          {saved.map((entry) => {
            const entryView = decodeView(entry.query);
            if (!entryView) return null;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  className="saved-open"
                  onClick={() => {
                    onOpen(entryView);
                    close();
                  }}
                >
                  <span className="saved-name">{entry.name}</span>
                  <span className="saved-meta">
                    {entry.gene ?? entryView.accession} · {entryView.accession} ·{' '}
                    {dateFormat.format(new Date(entry.savedAt))}
                  </span>
                </button>
                <button
                  type="button"
                  className="saved-delete"
                  aria-label={`Delete ${entry.name}`}
                  title="Delete"
                  onClick={() => update(saved.filter((s) => s.id !== entry.id))}
                >
                  <TrashIcon size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="popover-footnote">
        Saved in this browser only. To open a view somewhere else, use Share.
      </p>
    </>
  );
}

export default function SaveMenu({ view, gene, sequence, onOpen }) {
  return (
    <Popover icon={<BookmarkIcon />} label="Save" className="popover-align-end">
      {(close) => (
        <SaveContent view={view} gene={gene} sequence={sequence} onOpen={onOpen} close={close} />
      )}
    </Popover>
  );
}
