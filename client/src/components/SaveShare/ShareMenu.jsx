import { useEffect, useRef, useState } from 'react';
import Popover from './Popover';
import { CheckIcon, CopyIcon, ShareIcon } from './icons';
import { describeView } from './describeView';
import { viewUrl } from '../../lib/viewLink';

async function copyText(text, input) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API needs a secure context; fall back to selecting the text.
    input?.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

function ShareContent({ view, sequence }) {
  const url = viewUrl(view);
  const inputRef = useRef(null);
  // null, 'copied' or 'failed'.
  const [copyState, setCopyState] = useState(null);
  const copied = copyState === 'copied';

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopyState(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  // The link changes with the view, so an old "Copied" would be misleading.
  useEffect(() => setCopyState(null), [url]);

  async function copy() {
    const ok = await copyText(url, inputRef.current);
    setCopyState(ok ? 'copied' : 'failed');
    if (!ok) inputRef.current?.select();
  }

  return (
    <>
      <p className="popover-title">Share this view</p>
      <p className="popover-hint">Anyone with the link opens the same protein, selection and filters.</p>
      <div className="share-link">
        <input
          ref={inputRef}
          readOnly
          value={url}
          aria-label="Link to this view"
          onFocus={(event) => event.target.select()}
        />
        <button
          type="button"
          className="button-primary share-copy"
          onClick={copy}
        >
          {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {copyState === 'failed' && (
        <p className="save-error" role="status">
          Couldn&apos;t copy automatically. The link is selected: press Ctrl+C (⌘C on Mac).
        </p>
      )}
      <ul className="view-chips" aria-label="Included in the link">
        {describeView(view, sequence).map((part) => (
          <li key={part}>{part}</li>
        ))}
      </ul>
      <p className="popover-footnote">Custom tracks aren&apos;t included; they stay in this browser.</p>
    </>
  );
}

export default function ShareMenu({ view, sequence }) {
  return (
    <Popover icon={<ShareIcon />} label="Share" className="popover-align-end">
      {() => <ShareContent view={view} sequence={sequence} />}
    </Popover>
  );
}
