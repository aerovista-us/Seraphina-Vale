# Local AI preview

## Shared character gallery (V8.8 development)

From the repository root, run `node runtime/platform-server.mjs` using Node 22+. Open http://127.0.0.1:8766/characters/. The preview is scripted-only by default. Optionally set PERSONA_MODEL to the exact name of an already installed local Ollama model. No model is installed automatically. This adapter is loopback-only and is not authenticated or production-ready. Do not expose through a reverse proxy. See [V8.7 acceptance and operator guide](../docs/V8-7-INFERENCE.md).

Optional local conversation snapshots are managed by the browser, with explicit save, resume, inspection, export/import and deletion. No new backend endpoint or storage. See [V8.8 operator guide](../docs/V8-8-MEMORY.md).

## Historical Seraphina gateway (unchanged)

Install Python 3 and Ollama locally, select an already installed local model, set SERAPHINA_MODEL to its exact name, then run `python runtime/server.py` from the repository root. Open http://127.0.0.1:8765 and explicitly enable local AI. No model is installed automatically. Do not select cloud-backed models if offline privacy is required. The gateway is loopback-only, not production-ready; no authentication or public deployment is provided. It sends at most eight recent chat messages, not journals or reading history. Model responses are not guaranteed safe or accurate. Browser and live inference acceptance remain pending.
