# V8.7 shared inference adapter — development acceptance

2026-12-21. Baseline 48a2dc7a701370fa8f7e39f74e68318fa5f3fbbe, branch upgrade/v4-6-convergence. Public main observed at 6e559b18b999b19cc33ab6ed0b289d718c2d03f2.

## Operator quick start

The new Node preview is separate from the historical Python/V7 gateway. Use Node 22+ from a trusted local checkout. No npm packages are required to run the preview. In PowerShell:

```powershell
# Scripted-only preview (default)
Remove-Item Env:PERSONA_MODEL -ErrorAction SilentlyContinue
node runtime/platform-server.mjs
```

Open http://127.0.0.1:8766/characters/ on that computer. Stop with Ctrl+C. The server intentionally serves only the gallery, its modules, registered persona content and registered gallery artwork. Studio and V7 remain in their existing separate preview/hosting environments.

When Ollama is already running on the same computer, an operator can configure an exact, installed local model name:

```powershell
$env:PERSONA_MODEL = 'replace-with-exact-installed-local-model-tag'
node runtime/platform-server.mjs
```

No automatic model pull, package installation or background service creation. The adapter targets only http://127.0.0.1:11434 and checks the exact model's local inventory before use. The availability badge is an inventory check, not a successful generation check. Explicitly enable AI and send a message to verify generation. A missing model, missing provider or failed inference leaves scripted topics available. PERSONA_PORT optionally selects another loopback port (1024–65535).

## Contracts and boundaries

- Browser: same-origin GET /api/persona/status returns disabled, unavailable or ready. POST /api/persona/chat accepts exactly personaId and messages; each message contains only role and content. Replies contain personaId and reply. Errors contain a bounded error code, never provider error text.
- Engine: server-owned active identity, validates registered bundle plus all sibling profiles, and builds one system instruction from the selected character and up to three matched curated reference entries. Sends up to nine alternating turns ending with a user message, with individual and total text limits. No tools, model selection by browser, prompt URL, imported draft, operational access or server memory. Model output is displayed as text; prompt adherence and accuracy are not guaranteed.
- Browser: explicit opt-in per character. Recent successful AI turns stay in session memory; switch, reset availability, disable or reload clears them. Journals and scripted topics never enter inference requests. Failed requests preserve the typed input for retry; stopped requests are not added to history. Aborting a request is best effort; the provider may finish already-started computation.
- Transport: loopback bind, strict Host, Origin checks for POST, cross-site rejection, bounded request and provider response, deadlines, concurrency of one inference, no redirects, no-cache responses, restrictive content policy and allowlisted static resources. This is not authentication or a multi-user security boundary. Do not proxy or publish the endpoint. Any trusted local process can contact it. Protect the host and independently ensure Ollama is configured for offline/local inference if required; inventory/name checks do not attest the provider's network behavior. The model provider may retain its own logs; the adapter does not intentionally log or persist conversation content.

## Acceptance

Verified on AV-MINI-T1 in a fresh isolated checkout; Node and installed Edge via Playwright. The existing Ollama endpoint on 127.0.0.1:11434 did not respond. No service or model was installed. The inference suite uses a deterministic, explicitly simulated Ollama-compatible loopback HTTP fixture; it is not evidence of language-model quality, real inference speed or offline provider operation.

```sh
node --test tests/*.test.mjs
node tests/inference-browser.cjs
node tests/platform-browser.cjs
node tests/wizard.cjs
node tests/voice-browser.cjs
node tests/studio-registry.cjs
node tests/isolation.cjs
```

Set BROWSER_CHANNEL=msedge for the installed Edge channel. Node coverage: original 78 checks plus seven shared inference tests (85 total), including exact request shape, selected identity and bounded reference, disabled/cloud-tag rejection, three persona routing, unknown or mismatched package, failure/timeout/busy handling, HTTP origin/host restrictions and static allowlist. Edge acceptance at 390 × 844 and 1280 × 844 used the actual new HTTP preview server plus the simulated provider. Checks covered all three registered personas, explicit consent, contextual follow-up, local journal isolation, failure and retry, stop, selection during pending inference, reload, no page errors and responsive layout.

All five prior Edge suites passed at both widths: gallery, Wizard, voice, Studio registry and isolation (238 catalog entries, artwork decode, scene restore and PNG export, tarot, independent records and journal handoff). The real default preview also returned disabled and gallery HTTP 200 with no provider configured. Staged diff whitespace validation passed.

## Next release gates

1. V8.7 live-model acceptance: approve and identify an already installed local model, confirm resource headroom and provider configuration, verify each persona from the UI, measure latency, review factual and character fidelity, and confirm cancellation behavior. No actual model presently verified.
2. V8.8: design versioned, explicit opt-in portable conversation memory with per-character isolation, export, delete and retention controls. Preserve scripted mode. Threat-model access and separate user identity before any shared or remote memory service.
3. Future admission: continue reviewed persona packages through V8.5 Wizard and the registered sibling contracts. Keep operational Byte and Lenora/VCLIQ separate until a separately approved authenticated integration is available.

No changes to public V7, its Python gateway, Lenora's canonical source or Byte's operational permissions. No deployment or production activation. Roll back by reverting this development change; existing character records and V7 remain unaffected.
