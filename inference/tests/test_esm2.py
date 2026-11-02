from app.scorers import ALPHABET, ALPHABET_INDEX
from app.scorers.esm2 import score

SEQUENCE = "MSHQPLSCLTEKEDSPSESTGNGPPU"


def test_matrix_is_20_by_length():
    result = score(SEQUENCE)
    assert len(result.scores) == len(ALPHABET)
    assert all(len(row) == len(SEQUENCE) for row in result.scores)


def test_wild_type_cells_are_zero():
    result = score(SEQUENCE)
    for pos, wild_type in enumerate(SEQUENCE):
        if wild_type in ALPHABET_INDEX:
            assert result.scores[ALPHABET_INDEX[wild_type]][pos] == 0.0


def test_scores_are_position_specific():
    # Unlike BLOSUM62, two serines at different positions should not score alike.
    result = score(SEQUENCE)
    first, second = SEQUENCE.index("S"), SEQUENCE.rindex("S")
    column = lambda pos: [row[pos] for row in result.scores]
    assert column(first) != column(second)


def test_unknown_residues_are_reported_and_zeroed():
    result = score(SEQUENCE)
    last = len(SEQUENCE) - 1
    assert result.metadata["unscored_positions"] == [last]
    assert all(row[last] == 0.0 for row in result.scores)
