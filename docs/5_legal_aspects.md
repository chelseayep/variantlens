# 5. Legal and Other Aspects

## Open-source components we use

VariantLens is built entirely on open-source libraries, open model weights and public data. Every package is listed with its licence in [Features: borrowed code and libraries](3_features.md#borrowed-code-and-libraries). In summary:

| Category | Components | Licence family | Obligation |
|---|---|---|---|
| Front end | React, React Router, Mol\*, Vite | MIT | Keep copyright notices |
| Back end | Express, Mongoose, cors | MIT | Keep copyright notices |
| Inference | PyTorch, NumPy, Uvicorn | BSD-3-Clause | Keep copyright notices; no endorsement implied |
| Inference | Hugging Face Transformers | Apache-2.0 | Keep notices; state changes if modified |
| Inference | FastAPI, Pydantic | MIT | Keep copyright notices |
| Model | ESM-2 weights (Meta AI) | MIT | Keep copyright notice; cite Lin et al. (2023) |
| Infrastructure | MongoDB Community | SSPL | Applies only if we offered MongoDB itself as a service; using it as an internal cache is unaffected |
| Infrastructure | nginx | BSD-2-Clause | Keep copyright notices |

All of these are permissive, so they place no copyleft obligation on our own code. Mol\* additionally asks users to cite its paper.

### Public data sources

The data is fetched through each provider's public API at request time. Only small test fixtures under `fixtures/` are committed to the repository; no database is redistributed wholesale.

| Source | Terms | What we must do |
|---|---|---|
| UniProt | CC BY 4.0 | Attribute UniProt |
| AlphaFold DB structures | CC BY 4.0 | Attribute AlphaFold DB and cite Jumper et al. (2021) and Varadi et al. (2024) |
| AlphaMissense predictions | CC BY 4.0 ([AlphaMissense repository](https://github.com/google-deepmind/alphamissense#alphamissense-predictions-license)) | Attribute DeepMind and cite Cheng et al. (2023). DeepMind states the predictions are not validated or approved for any clinical use, which we repeat in our own disclaimer |
| ClinVar (NCBI) | Public, no restrictions on use | Identify the tool and a contact email on every request, stay under 3 requests/second, cite ClinVar |
| gnomAD | Released without restriction (CC0) | Cite gnomAD in publications |

AlphaMissense has two separate licences: its model code is Apache-2.0 and its precomputed predictions are CC BY 4.0. VariantLens uses only the predictions, downloaded per protein from AlphaFold DB. We do not use the AlphaMissense code, and DeepMind has not released the trained weights, so the Apache-2.0 terms do not apply to us.

The About page in the app already lists the academic reference for every source.

## Open-sourcing this project

The project is a strong candidate for open source:

- It mostly **orchestrates** models and data that are already open, so keeping our integration layer closed would protect little.
- Research and teaching reuse aligns with the course's goals and with how the academic tools it competes with are distributed.
- Every dependency is permissively licensed, so nothing prevents it.

**Recommended licence: Apache-2.0** for our application code. Compared with MIT, it adds an explicit patent grant and a `NOTICE` file convention, which suits a project whose main obligation is attributing several upstream sources.

Before a public release we would need to:

1. Add a `LICENSE` file and a `NOTICE` file attributing Mol\*, ESM-2, AlphaFold DB, AlphaMissense, UniProt, ClinVar and gnomAD.
2. Carry DeepMind's AlphaMissense disclaimer (not validated for clinical use) next to its scores in the app.
3. Document the NCBI contact-email requirement and rate limits for anyone deploying their own instance (already enforced by `docker-compose.yaml` and `.env.example`).
4. Show a visible research-and-education-only disclaimer in the app, not just in the README.
5. Keep model weights downloaded at runtime from Hugging Face, as now, rather than committing them to the repository.
