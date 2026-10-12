"""
Scoring convention, shared by all scorers so they are interchangeable:
the wild-type cell at each position is exactly 0.0, and lower scores mean less tolerated, higher scores mean preferred.

"""

from dataclasses import dataclass, field
from typing import Any, Callable

# Row order of every score matrix. Fixed, because the client indexes into it.
ALPHABET = "ACDEFGHIKLMNPQRSTVWY"
ALPHABET_INDEX = {residue: i for i, residue in enumerate(ALPHABET)}


@dataclass
class ScoreResult:
    # scores[alphabet_index][position], so scores[ALPHABET_INDEX["K"]][41] is the
    # score for substituting lysine at residue 42 (0-based here; the API converts
    # to 1-based for display).
    scores: list[list[float]]
    metadata: dict[str, Any] = field(default_factory=dict)


Scorer = Callable[[str], ScoreResult]

AVAILABLE = ("blosum62",)


def get_scorer(name: str) -> Scorer:
    # Imported lazily so that adding the ESM-2 scorer later does not make every
    # request pay for loading a 2.5 GB model.
    if name == "blosum62":
        from .blosum import score

        return score
    raise KeyError(name)
