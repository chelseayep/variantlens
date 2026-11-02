from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from .scorers import ALPHABET, get_scorer


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_scorer("esm2")  # imports esm2.py, which loads the weights
    yield


app = FastAPI(title="Variant effect inference", lifespan=lifespan)


class ScoreRequest(BaseModel):
    sequence: str
    model: str


@app.post("/score")
def score(body: ScoreRequest) -> dict:
    try:
        scorer = get_scorer(body.model)
    except KeyError:
        raise HTTPException(status_code=400, detail=f"unknown model: {body.model}")

    result = scorer(body.sequence)
    return {
        "model": body.model,
        "alphabet": ALPHABET,
        "scores": result.scores,
        # 0-based. The Express route adds 1 before it stores or returns them.
        "unscoredPositions": result.metadata["unscored_positions"],
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
