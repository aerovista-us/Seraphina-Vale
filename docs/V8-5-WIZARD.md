# V8.5 Character Creation Wizard

Development branch • 2026-12-19 • baseline 258b7682b3f3273a496ed568a6addbc70ef3fe0b.

## Operator workflow

From Asset Studio, choose Create character.

1. Identity — enter a unique slug, name, role, backstory and voice direction.
2. Personality — describe traits and boundaries.
3. Appearance — choose an accent and up to 24 existing artwork references. Select a portrait if desired.
4. Knowledge — add source-labeled lore, behavior and reference entries.
5. Voice — configure the language and reflection, conversation and story delivery. Apply the settings to the browser preview, then play a sample.
6. Validation — verify package structure and review missing artwork.
7. Export — export the full bundle or the three individual compatible JSON files.

Explicit local Save wizard draft and Restore local draft preserve incomplete work and stage selection. Delete saved draft clears only that browser slot. Import validates a bundle before asking to replace the current draft. Export and registration remain independent. Artwork bytes are not included.

## Lenora admission candidate

- Draft: personas/candidates/lenora-voss.bundle.json.
- Source: https://github.com/aerovista-us/lenora-voss/blob/647269fe43d0210cf98bdbb6eaf144394c55d969/README.md
- Identity and personality use the existing fictional character description. Accent, boundaries, sample narration and rate/pitch values are proposed editorial settings for review.
- The candidate intentionally has no artwork references. Lenora's portfolio artwork still needs a reviewed destination mapping.
- Import the candidate JSON in the wizard to inspect/edit the complete draft and export compatible files. Confirm unique ID, review artwork and profile, run a physical voice listening check and verify persona isolation with the official candidate before registry activation. Seraphina is still the only active registered persona.
- The wizard does not deploy or add a registry entry. A successful candidate import does not create an independent live Lenora Oracle.

## Reproduce

From the repository root with Node and Playwright installed; on AV-MINI-T1 set BROWSER_CHANNEL to msedge.

```sh
node --test tests/registry.test.mjs tests/knowledge.test.mjs tests/voice.test.mjs tests/bundle.test.mjs
node tests/wizard.cjs
node tests/voice-browser.cjs
node tests/studio-registry.cjs
node tests/isolation.cjs
```

The wizard browser test serves checked-out files over loopback HTTP, loads the real Studio catalog and decodes a selected portrait. Speech is a silent test double. It exercises incomplete validation, midway save/resume, each stage, playback calls, full/metadata exports, restore, invalid import preservation, Lenora roundtrip, missing asset warning and saved-draft deletion at 390 × 844 and 1280 × 844.

The complete package uses sibling contracts from V8.0–8.4 and does not introduce a runtime or provider dependency. Revert this development commit to roll back the wizard; a browser's saved wizard draft will remain until cleared. Public V7 is unchanged.

## Recorded acceptance

- 72/72 Node checks passed locally and on AV-MINI-T1.
- Edge on AV-MINI-T1 passed wizard browser tests at both widths, including a synthetic created character and the actual Lenora draft.
- Existing voice, Studio registry, and isolation tests passed both widths. Verified voice cancellation and fallback, knowledge, scene restore and PNG, tarot, journal, conversation isolation, and story navigation.
- Browser playback was simulated, with no subjective listening or live inference acceptance.
