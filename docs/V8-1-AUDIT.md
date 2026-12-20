# V8.1 acceptance record — 2026-12-19

Development branch only. Baseline a6c6fc5d6fd3675b9cc537ff68937a38db909f48. Seraphina remains the sole registered persona. Client status filters selection and provides no authorization.

## Verified

- Baseline with a 300 ms test limit passed 18 of 22 checks. Unknown registry and entry keys were accepted. Two stalled reads reached the test limit.
- After the fix, all 22 passed locally and on AV-MINI-T1. Run `node --test tests/registry.test.mjs` from the repository root. Each fetch has an independent eight-second deadline including body decoding. Callers can set timeoutMs from 1 to 60000.
- Studio uses studio/persona-package.js for import and export. The registry preview is separate. It never automatically applies a selection or changes the active Oracle.
- Edge on AV-MINI-T1 passed at 390 × 844 and 1280 × 844 with no page errors. Checks cover keyboard selection, draft preservation, cancel and confirm, export contents, import, HTTP 503 recovery and default on reload. Run `node tests/studio-registry.cjs` with Playwright installed and BROWSER_CHANNEL set to msedge. The test serves local sources through request interception, adds a synthetic persona and substitutes an empty asset catalog. It does not verify deployed hosting, artwork or persistence.

## Remaining work in order

1. P0 — Review persona storage keys and verify independent drafts, conversations and journals across switching and reload before activating another identity. Current editor drafts are transient.
2. P0 — Run full Studio with the real asset catalog, scene restore and PNG export. Repeat V7 tarot, journal and story smoke checks with the candidate served over HTTP. Verify module MIME types.
3. P1 — Reconcile historical changelog, README and Notion. Record release and rollback evidence. Revert this development commit to remove the preview and restore the prior loader.
4. Follow with knowledge manifests and voice profiles. Lenora, inference, AVCC and public deployment remain deferred.
