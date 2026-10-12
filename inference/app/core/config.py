import os

ESM_MODEL = os.environ.get("ESM_MODEL", "facebook/esm2_t33_650M_UR50D")
TORCH_NUM_THREADS = int(os.environ.get("TORCH_NUM_THREADS", 4))
