from fastapi import FastAPI

app = FastAPI(title="Variant effect inference")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
