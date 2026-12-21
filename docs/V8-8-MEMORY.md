# V8.8 portable character memory — development acceptance

2026-12-21. Baseline cf5112ed35cce2369b6aacb8e3e645b432e69377 on upgrade/v4-6-convergence. Public main observed at 6e559b18b999b19cc33ab6ed0b289d718c2d03f2.

## Operator flow

Start the existing Node loopback preview: `node runtime/platform-server.mjs` from the repository root, then open http://127.0.0.1:8766/characters/. The optional local provider setup remains in [V8.7](V8-7-INFERENCE.md). No model installation or new server storage required.

1. Select an active character. Conversation memory is available only on the actual loopback gallery preview, including when the model is disabled/unavailable.
2. To create a new memory, explicitly enable AI, complete an exchange, select one, seven (default) or thirty days, and choose **Save current conversation**. Replacing an existing saved snapshot requires confirmation. There is no autosave.
3. **Inspect saved conversation** lists completed pairs and expiry. Local snapshots survive reload and character switches within the same browser profile and origin (scheme, host and port). A saved record does not activate AI or populate the current session.
4. To continue using saved context, explicitly enable AI and select **Resume saved conversation**. If a current conversation exists, replacement requires confirmation. Only a later explicit send reaches the model; recent context remains bounded by V8.7's nine-message / 12,000-character request limit.
5. Export the saved record as `<persona-id>.conversation-memory.json`. To move it to another browser or local preview, select its matching character, choose the file, select **Review and import memory** and confirm. A valid import replaces the saved copy, not the active conversation. Imports preserve original timestamps and expiry and never activate AI.
6. **Delete saved memory** removes only the selected character's saved conversation and clears its active AI session after confirmation. Scripted topics, voice, journal records, Wizard drafts, other characters and V7 records remain separate. Exported files and any copies are not removed by this action.

## Portable contract and lifecycle

`aerovista.conversation-memory.v1` has exactly six fields: schema, personaId, savedAt (Unix milliseconds), expiresAt (Unix milliseconds), retentionDays (1, 7 or 30), and messages (complete alternating user/assistant pairs). The portable snapshot has no system-prompt, policy, tool-call or credential fields, and the application only saves the selected persona's active conversation. Message text can contain sensitive user-entered data. The matching persona ID is a compatibility check, not a signature or proof of provenance; files can be edited externally. Validation checks the selected identity, exact keys, timestamps, expiry, content role/order and length; at most 40 messages, 2,000 UTF-16 code units per message, 24,000 total and 256,000 bytes per serialized file. Active conversation keeps the most recent complete pairs within the same cap. Failed or cancelled exchanges are not added. Imported text is untrusted conversation history, not identity, permission or policy.

A saved copy expires at its declared timestamp and is pruned on the next access through the memory panel; expired imports are refused, and malformed local data is preserved for explicit replacement/deletion. No scheduled background deletion, encrypted storage, account sync or server-side retention is implied. A resumed session is a transient copy and can outlive the stored snapshot until cleared. Save is a new explicit snapshot with a new expiration; import does not extend expiry. Clock changes/skew can affect this local expiry check.

Browser key: `aerovista-conversation-memory-v1:<persona-id>`. Existing `aerovista-character-v1:<persona-id>` journal/topic data is not read by the memory module. Snapshot writes/deletes check the previously observed raw value to catch changes. Cross-tab storage events clear the affected active session and refresh the saved snapshot; imports discard stale completion on a character switch or storage event. This is optimistic detection, not atomic cross-tab locking. Browser profile/origin separation is not account authorization. Local storage and downloaded files are unencrypted; do not enter secrets. Provider-side retention remains independently controlled. The server has no conversation memory endpoint or database. No conversation is written to GitHub.

## Verification

Use Node 22+ and installed Playwright/Edge, setting BROWSER_CHANNEL=msedge:

```sh
node --test tests/*.test.mjs
node tests/memory-browser.cjs
node tests/inference-browser.cjs
node tests/platform-browser.cjs
node tests/wizard.cjs
node tests/voice-browser.cjs
node tests/studio-registry.cjs
node tests/isolation.cjs
```

95/95 Node checks locally and on AV-MINI-T1, including ten new memory cases: round-trip; strict fields, identity, dates/retention; completed pairs and caps; bounded active session; isolation including synthetic future identity; expiry; invalid-data preservation; stale-write/delete detection; denied/quota storage; invalid/oversize imports.

Actual Edge at 390 × 844 and 1280 × 844 used the actual loopback preview and an explicitly simulated local Ollama-compatible HTTP fixture. All three registered characters saved separate snapshots without automatic persistence; verified reload and consent, exact JSON download, matching import, wrong-character and expired import rejection, resume context, failed response isolation, selective deletion, cross-tab clear, offline memory availability, no page errors and responsive width.

All six prior browser suites also passed both widths: shared inference, gallery, Wizard, voice, Studio registry and isolation, including the 238-entry catalog, artwork decode, PNG export, tarot and scoped journal/record deletion.

## Remaining gates and next slice

- Real Ollama inference acceptance from V8.7 remains open; tests do not prove model response quality, offline operation or performance. No models/services installed or production changes made.
- V8.9: introduce versioned declarative capability manifests and default-deny policy evaluation in a separate isolated harness. Capabilities initially mock/read-only; neither Byte nor Lenora/VCLIQ gains operational access. Before actual integrations, establish authentication, owner binding, per-user grants, revocation, action confirmation and audit handling; do not treat persona ID or local memory as authorization.
- V9.0: unify registry, Wizard, gallery, inference, memory and capabilities after the release gates. Keep public V7 and operational persona repositories unchanged pending explicit promotion.

Rollback: revert the V8.8 development commit. Browser memory snapshots stay in their separate local storage key space until expired and accessed by V8.8 or explicitly deleted before rollback.
