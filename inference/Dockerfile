# syntax=docker/dockerfile:1

# ---- base: python + torch + deps --------------------------------------------
FROM python:3.11-slim AS base
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/cache/huggingface

# Torch gets its own layer: the wheel is huge and its version rarely moves, so
# it stays cached while requirements.txt churns.
#
# The /whl/cpu index matters. Plain `pip install torch` on linux/amd64 pulls
# roughly 2 GB of bundled CUDA libraries that are dead weight on a CPU-only
# deployment. The index carries both x86_64 and aarch64 wheels, so this builds
# unchanged on Intel and Apple Silicon.
ARG TORCH_INDEX_URL=https://download.pytorch.org/whl/cpu
ARG TORCH_VERSION=2.4.1
RUN pip install "torch==${TORCH_VERSION}" --index-url "${TORCH_INDEX_URL}"

COPY requirements.txt ./
RUN pip install -r requirements.txt

# ---- dev: uvicorn --reload, source bind-mounted by compose ------------------
FROM base AS dev
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]

# ---- prod --------------------------------------------------------------------
FROM base AS prod
COPY . .
# The volume mounts over /cache, but the directory must exist and be writable
# by the runtime user before the volume inherits its ownership.
RUN mkdir -p /cache && chown -R nobody:nogroup /cache
USER nobody
EXPOSE 8000
# One worker only: each would load its own ~2.5 GB copy of ESM-2 into memory.
# Scale with replicas behind the server's request queue instead.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
