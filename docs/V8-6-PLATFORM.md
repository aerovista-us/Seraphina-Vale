# V8.6 shared persona platform — development acceptance

2026-12-20. Baseline 0f960e5c371c5682ff56894063313e545d8496a5, upgrade/v4-6-convergence.

## Scope

The development registry has three active characters. Seraphina stays the default and the original tarot experience stays intact. The shared gallery is a separate static app at characters/index.html, with direct links using ?persona=seraphina-vale, ?persona=lenora-voss and ?persona=byte. It enumerates registry entries, so future characters use the same application and package format. Knowledge topics present curated, clearly labeled scripted text. There is no generated conversation, model call, external integration or autonomous action.

The loader checks each full bundle against its own registered metadata, knowledge and voice profiles. It rejects mismatches or missing files. Selections use a generation counter so late requests cannot replace a newer selection. Voice playback is canceled when changing characters. Local notes and selected topic history are opt-in, independently saved under a character-specific key, and can be cleared for that character only. The app does not read Violet Lantern journals, Studio drafts or operational services. Client-side isolation is not authorization.

## Artwork and character provenance

| Character | Source | Mapped development assets |
| --- | --- | --- |
| Seraphina | existing Studio catalog | three existing reference portraits |
| Lenora | aerovista-us/lenora-voss @ 647269fe43d0210cf98bdbb6eaf144394c55d969, canonical portfolio and README | frame-01.webp (lead portrait), frame-04.webp |
| Byte | Cyberpunk Byte Performer in Gold and Blue(1).webp, existing creator-supplied Library artwork | images/byte/performer.webp |

Lenora's nine original portfolio frames were inspected via a temporary contact sheet. The two editorial portraits fit the general character gallery. The other seven remain in the canonical portfolio. Her existing VCLIQ coordinator and five-agent team were left unchanged. The original V8.5 candidate is retained under personas/candidates/ as a historical draft.

Byte's creative persona is an editorial adaptation of the user's established character description. Public-facing traits, boundaries and three narration presets are proposed defaults. No operational credentials, internal agent prompts or permissions were copied. Artwork SHA-256: c4379b91a8fbc26e8b2f2b41756a0ab89bfe39f3cbcea241a8e3922df1cb0d7f. Library source: libfile_3240c1a4f3588191a319904ae3f99ebe. Lenora and Byte voice profiles remain subject to physical listening review.

## Reproduce

From the repository root on AV-MINI-T1, with Node and Playwright available. Set BROWSER_CHANNEL to msedge for Edge.

```sh
node --test tests/registry.test.mjs tests/knowledge.test.mjs tests/voice.test.mjs tests/bundle.test.mjs tests/platform.test.mjs
node tests/platform-browser.cjs
node tests/wizard.cjs
node tests/voice-browser.cjs
node tests/studio-registry.cjs
node tests/isolation.cjs
```

- Node: 78/78 checks locally and on AV-MINI-T1, including active identity, exact sibling match, package drift, independent storage and an additional synthetic character loaded without app changes.
- Edge at 390 × 844 and 1280 × 844: gallery tested all three official identities, real artwork decode, topic selection, voice calls, scoped record save and clear, reload, late responses, invalid ID and direct links.
- Prior four browser suites passed both widths with the expanded 238-entry catalog, including real scene restoration, PNG export, creation wizard, registry and voice controls, existing tarot and isolated journals.
- Browser speech uses a silent test double. No physical listening, live inference, production access controls, deployment or real account acceptance was performed.

## Follow-up

V8.7 should establish the reusable inference adapter in isolation, with explicit persona identity, scoped context and accurate availability indicators. Verify authorization, consent, provider behavior and real conversations before permitting any live connection. VCLIQ and Byte tools remain independent operational surfaces. Public V7 and the canonical Lenora repository remain unchanged. Revert this development commit to roll back registry admission and gallery additions; saved gallery records remain local to the browser until cleared.
