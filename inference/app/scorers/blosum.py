"""BLOSUM62 scorer.

A development stand-in for ESM-2. It returns a full 20xL matrix instantly with no model to download and no network call, which means
the search page, the API contract and the heatmap can all be built and tested before the real scorer exists.

Position-independent by construction: the score depends only on the two residues involved, never on where in the protein they sit, so every lysine column looks
the same. Do not read anything biological into its output.
"""

import numpy as np
from Bio.Align import substitution_matrices

from . import ALPHABET, ScoreResult

_MATRIX = substitution_matrices.load("BLOSUM62")
_KNOWN = set(_MATRIX.alphabet)


def score(sequence: str) -> ScoreResult:
    scores = np.zeros((len(ALPHABET), len(sequence)), dtype=float)
    unknown = []

    for pos, wild_type in enumerate(sequence):
        if wild_type not in _KNOWN:
            # Selenocysteine, ambiguity codes and the like. Leave the column at
            # zero rather than guessing, and report it.
            unknown.append(pos)
            continue
        self_score = _MATRIX[wild_type, wild_type]
        for row, mutant in enumerate(ALPHABET):
            scores[row, pos] = _MATRIX[wild_type, mutant] - self_score

    return ScoreResult(
        scores=scores.tolist(),
        metadata={
            "matrix": "BLOSUM62",
            "position_specific": False,
            "unscored_positions": unknown,
        },
    )
