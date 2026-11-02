import os

# Must be set before app.core.config is imported. The 8M model is ~30 MB, so
# tests never pull the 2.5 GB weights the service runs with.
os.environ["ESM_MODEL"] = "facebook/esm2_t6_8M_UR50D"
