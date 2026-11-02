// Protein-change notation shared by the custom-track upload and (later) the
// variant search. Mirrors server/src/services/hgvs.js for the p.Glu50Lys form.

export const THREE_TO_ONE = {
  ALA: 'A', ARG: 'R', ASN: 'N', ASP: 'D', CYS: 'C', GLN: 'Q', GLU: 'E',
  GLY: 'G', HIS: 'H', ILE: 'I', LEU: 'L', LYS: 'K', MET: 'M', PHE: 'F',
  PRO: 'P', SER: 'S', THR: 'T', TRP: 'W', TYR: 'Y', VAL: 'V',
};

const ONE_LETTER = new Set(Object.values(THREE_TO_ONE));

function residueCode(code) {
  if (code.length === 1) return ONE_LETTER.has(code.toUpperCase()) ? code.toUpperCase() : null;
  return THREE_TO_ONE[code.toUpperCase()] ?? null;
}

/**
 * Parses one residue reference:
 *   98            a position
 *   120-180       a range (also 120..180)
 *   E50K          a substitution, one-letter codes
 *   p.Glu50Lys    a substitution, HGVS three-letter codes (the "p." is optional)
 * Returns { item } or { error } with a message fit for the user.
 */
export function parseResidueRef(text) {
  const token = text.trim();

  if (/^\d+$/.test(token)) {
    const position = Number(token);
    return { item: { kind: 'position', from: position, to: position } };
  }

  const range = /^(\d+)\s*(?:-|\.\.)\s*(\d+)$/.exec(token);
  if (range) {
    const from = Number(range[1]);
    const to = Number(range[2]);
    if (from > to) return { error: `range ${token} runs backwards` };
    return { item: { kind: 'range', from, to } };
  }

  const change = /^(?:p\.)?([A-Za-z]{1}|[A-Za-z]{3})(\d+)([A-Za-z]{1}|[A-Za-z]{3})$/.exec(token);
  if (change) {
    const ref = residueCode(change[1]);
    const alt = residueCode(change[3]);
    if (!ref) return { error: `unknown amino acid "${change[1]}"` };
    if (!alt) return { error: `unknown amino acid "${change[3]}"` };
    if (ref === alt) return { error: `${token} does not change the residue` };
    const position = Number(change[2]);
    return { item: { kind: 'substitution', from: position, to: position, ref, alt } };
  }

  return { error: `cannot read "${token}" as a position, range or substitution` };
}

/**
 * Parses an uploaded list, one item per line, with an optional label after a
 * comma, tab or space. Every line is checked against `sequence`; bad lines are
 * reported with their line number and the good ones are kept.
 * Blank lines and lines starting with # are ignored, as is a header row.
 */
export function parseResidueList(text, sequence) {
  const items = [];
  const errors = [];
  const length = sequence.length;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const content = raw.trim();
    if (!content || content.startsWith('#')) return;

    const [first, ...rest] = content.split(/\s*[,\t]\s*|\s+/);
    const label = rest.join(' ').trim() || null;
    const parsed = parseResidueRef(first);

    if (parsed.error) {
      // A first line with no digits at all is a column header, not a mistake.
      if (items.length === 0 && errors.length === 0 && !/\d/.test(content)) return;
      errors.push({ line, text: content, message: parsed.error });
      return;
    }

    const { item } = parsed;
    if (item.from < 1 || item.to > length) {
      errors.push({
        line,
        text: content,
        message: `position ${item.from < 1 ? item.from : item.to} is outside 1–${length}`,
      });
      return;
    }
    if (item.kind === 'substitution' && sequence[item.from - 1] !== item.ref) {
      errors.push({
        line,
        text: content,
        message: `position ${item.from} is ${sequence[item.from - 1]}, not ${item.ref}`,
      });
      return;
    }

    items.push({ ...item, label, line });
  });

  return { items, errors };
}
