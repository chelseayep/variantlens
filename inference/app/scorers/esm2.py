"""ESM-2 wild-type marginal scorer.

One forward pass over the unmasked sequence gives logits for every position at
once, so the whole 20xL matrix costs a single pass.
"""

import torch
from transformers import AutoTokenizer, EsmForMaskedLM

from ..core.config import ESM_MODEL, TORCH_NUM_THREADS
from . import ALPHABET, ALPHABET_INDEX, ScoreResult

torch.set_num_threads(TORCH_NUM_THREADS)

# Loaded at import time; main.py imports this module during startup.
_tokenizer = AutoTokenizer.from_pretrained(ESM_MODEL)
_model = EsmForMaskedLM.from_pretrained(ESM_MODEL).eval()
# Vocabulary ids of our 20 residues, in ALPHABET order.
_ALPHABET_IDS = torch.tensor(_tokenizer.convert_tokens_to_ids(list(ALPHABET)))


def score(sequence: str) -> ScoreResult:
    inputs = _tokenizer(sequence, return_tensors="pt")
    with torch.inference_mode():
        # Drop the <cls> and <eos> tokens so row i is residue i.
        logits = _model(**inputs).logits[0, 1:-1]
    log_probs = torch.log_softmax(logits, dim=-1)[:, _ALPHABET_IDS]  # L x 20

    known = [i for i, aa in enumerate(sequence) if aa in ALPHABET_INDEX]
    unknown = [i for i, aa in enumerate(sequence) if aa not in ALPHABET_INDEX]

    scores = torch.zeros(len(sequence), len(ALPHABET))
    if known:
        wt_idx = torch.tensor([ALPHABET_INDEX[sequence[i]] for i in known])
        rows = log_probs[known]
        scores[known] = rows - rows.gather(1, wt_idx[:, None])

    return ScoreResult(
        scores=scores.T.round(decimals=4).tolist(),
        metadata={
            "model": ESM_MODEL,
            "position_specific": True,
            "unscored_positions": unknown,
        },
    )