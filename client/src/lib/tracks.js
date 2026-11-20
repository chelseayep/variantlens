import {CLINVAR_CLASSES, clinvarClass, plddtColor} from './colors';
import {SCORER_SCALES} from './residueColoring';

const SEVERITY = CLINVAR_CLASSES.map((c) => c.id);


export function bandRuns(plddt) {
    const runs = [];
    plddt.forEach((value, i) => {
      const color = value == null ? null : plddtColor(value);
      const last = runs.at(-1);
      if (last && last.color === color) last.to = i + 1;
      else runs.push({ from: i + 1, to: i + 1, color });
    });
    return runs.filter((run) => run.color);
  }

/** Features packed into lanes so overlapping ones don't draw on top of each other. */
export function featureLanes(features) {
    const lanes = [];
    for (const f of [...features].sort((a, b) => a.start - b.start || b.end - a.end)) {
      const lane = lanes.find((l) => l.at(-1).end < f.start);
      if (lane) lane.push(f);
      else lanes.push([f]);
    }
    return lanes;
  }

/** One entry per residue with ClinVar records; classId is the most severe there. */
export function clinvarByPosition(variants) {
    const byPosition = new Map();
    for (const v of variants) {
      const classId = clinvarClass(v.classification);
      if (!classId) continue;
      const entry = byPosition.get(v.position) ?? { position: v.position, count: 0, classId };
      entry.count += v.clinvarRecords.length;
      if (SEVERITY.indexOf(classId) < SEVERITY.indexOf(entry.classId)) entry.classId = classId;
      byPosition.set(v.position, entry);
    }
    return [...byPosition.values()];
  }

  /** Highest gnomAD allele frequency at each residue: [{ position, af }]. */
export function maxAlleleFrequency(variants) {
    const byPosition = new Map();
    for (const v of variants) {
      if (!(v.alleleFrequency > 0)) continue;
      byPosition.set(v.position, Math.max(byPosition.get(v.position) ?? 0, v.alleleFrequency));
    }
    return [...byPosition].map(([position, af]) => ({ position, af }));
  }

  
/*Mean score of the 19 substitutions at each residue, scaled 0 (tolerant) to 1 (intolerant) like the 3D "mean" colouring. Null for scorers with no scale.
 */
export function meanSensitivity(matrix, sequence) {
    const scale = SCORER_SCALES[matrix.model]?.mean;
    if (!scale) return null;
    const alphabet = [...matrix.alphabet];
    const unscored = new Set(matrix.unscoredPositions ?? []);
    return Array.from(sequence, (wildType, i) => {
      if (unscored.has(i + 1)) return null;
      let sum = 0;
      let n = 0;
      alphabet.forEach((aa, row) => {
        const score = matrix.scores[row][i];
        if (aa !== wildType && score != null) { sum += score; n += 1; }
      });
      if (!n) return null;
      const t = (sum / n - scale.tolerant) / (scale.intolerant - scale.tolerant);
      return Math.min(1, Math.max(0, t));
    });
  }