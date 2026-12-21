# Changelog

## 8.8 development — 2026-12-21

- Optional local conversation snapshots with per-character retention, explicit save and resume, inspection, JSON export/import and selective deletion.
- Strict versioned snapshot validation, bounded context, expiry on access, optimistic cross-tab detection and separate journal/topic data.
- [Operator guide, acceptance evidence and next gates](docs/V8-8-MEMORY.md).

## 8.7 development — 2026-12-21

- Shared loopback inference preview using validated registered character bundles and an optional local Ollama adapter.
- Explicit session-only AI opt-in, bounded dialogue context, cancellation, failure handling and separate scripted topics and journals.
- Automated and Edge acceptance with a simulated provider; live-model acceptance remains open.
- [Operator guide and test evidence](docs/V8-7-INFERENCE.md).

## 8.6 development — 2026-12-20

- Shared Persona Gallery with Seraphina, Lenora and Byte, each backed by its own validated registered package.
- Curated character conversation topics, voice previews, artwork galleries and opt-in local notes.
- Lenora's two selected portfolio portraits and Byte's existing performer artwork mapped into Studio.
- Independent browser acceptance, including a simulated fourth persona and isolated records.
- [Acceptance and future admission](docs/V8-6-PLATFORM.md).

## 8.5 development — 2026-12-19

- Seven-stage Character Creation Wizard with identity, personality, appearance, knowledge, voice, validation and export.
- Versioned portable bundle, local draft resume and extraction into existing persona contracts.
- Lenora Voss admission candidate based on the canonical profile, held outside the active registry.
- See [acceptance evidence](docs/V8-5-WIZARD.md).

## 8.4 development — 2026-12-19

- Added [voice profiles](personas/README.md) and separate reflection, conversation and story settings for Seraphina.
- Preview a fixed sample in Studio, change browser voice, rate or pitch, and stop or reset playback.
- The Oracle retains its prior settings during loading or if profile validation fails.
- [Browser coverage and listening checklist](docs/V8-4-VOICE.md).

## 8.3 development — 2026-12-19

- Added six curated notes for Seraphina and a versioned [knowledge contract](personas/README.md).
- Search and filter registered knowledge in Studio without changing editor drafts or exports.
- Reject mismatched library identities, drop stale responses and keep metadata editing available when knowledge loading fails.
- See [acceptance evidence](docs/V8-3-KNOWLEDGE.md).

## 8.2 development — 2026-12-19

- Save, restore and delete one local metadata draft per registered persona. Drafts require explicit actions.
- Bind Oracle chat, preferences, readings and journal storage to a fixed deployment identity. Preserve Seraphina’s existing keys.
- Added [isolation and regression checks](docs/V8-2-ISOLATION.md) using a synthetic second identity and the real Studio catalog.

## 8.1 development — 2026-12-19

- Validate registry and entry keys. Abort stalled package and registry reads after eight seconds by default.
- Preview registered personas in Studio. Copying a preview requires confirmation and only updates editable metadata.
- Added Node and Edge checks. See [acceptance evidence](docs/V8-1-AUDIT.md) for coverage and remaining work.

## 8.0 development

Added the v1 metadata schema and Seraphina reference package. Historical entries between 4.1 and 8.0 remain to be reconciled.

## 4.1 preview
Optional loopback Ollama gateway, explicit AI opt-in, bounded recent conversation context, timeout and scripted fallback. Live inference and browser tests pending.

## 4.0 preview
Reflection compass, journal draft handoff, limited contextual follow-ups, combined local deletion and speech animation cleanup. Persona and acceptance documentation. Browser testing pending.

## 3.0
Personalization, reading history, 3D card effects, voice selection and local data controls.

## 2.0
Living Oracle, tarot deck and interactive readings.

## 1.0
Original Violet Lantern profile.
