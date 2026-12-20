# V8.4 voice profiles

Development branch, December 19, 2026. Baseline 21e8c39fc060521820de10aca8a27f59bdaea869.

## Try the preview

Open Studio, choose a registered persona, and expand Voice preview. Pick a delivery style and press Play sample. The sample stays visible when speech is unavailable. A browser may use an online speech service. Only the curated sample is passed to Studio speech synthesis. No automatic playback occurs.

The browser default works without a named voice selection. Where the device lists matching voices, choose one to override the profile language with the voice's locale. Reset delivery restores the preset rate and pitch. Changing personas or refreshing clears the voice choice and cancels the current sample. Voice settings are temporary. A missing or invalid profile disables playback for that preview. Refresh registry to retry.

| Oracle use | Delivery | Rate | Pitch |
| --- | --- | ---: | ---: |
| Quotes and readings | Reflection | 0.82 | 0.85 |
| Hear her reply | Conversation | 0.94 | 0.90 |
| Violet Hour chapter | Story | 0.86 | 0.88 |

The Oracle preserves the visitor's selected browser voice. It uses the previous 0.82 rate and 0.85 pitch while the profile loads or when unavailable. This is a preset for device speech synthesis. Timbre and available voices depend on the browser and operating system.

## Reproduction

From the repository root run the following with Node and Playwright available. Set BROWSER_CHANNEL to msedge for Edge.

```sh
node --test tests/registry.test.mjs tests/knowledge.test.mjs tests/voice.test.mjs
node tests/voice-browser.cjs
node tests/studio-registry.cjs
node tests/isolation.cjs
```

The voice test replaces speech synthesis with a silent test double. It checks utterance data and lifecycle events. It cannot establish speaker output, pronunciation, timbre or naturalness.

## Listening checklist before publication

1. Listen to all three samples on the intended desktop and phone. Compare rhythm and intelligibility using default and selected voices.
2. Check that Stop ends playback promptly and switching personas never starts a second voice.
3. Compare a reading, a chat response and a Violet Hour chapter. Record browser, selected voice and any pronunciation issues.

Revert the V8.4 commit to roll back the feature. No saved data migration is needed.

## Recorded checks

All 56 Node checks passed locally and on AV-MINI-T1. Edge on AV-MINI-T1 passed all three browser scripts at 390 × 844 and 1280 × 844. Coverage included cancellation, stale event handling, mismatched owner rejection, preset reset, missing speech support, profile failure, metadata editing, knowledge, storage isolation, scene restore, PNG export, tarot and stories. The second identity was synthetic. No physical device listening test or production release was performed.
