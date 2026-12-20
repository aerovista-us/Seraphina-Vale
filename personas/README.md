# Persona package contract

Version 1 matches the existing Studio metadata export. Packages are descriptive data, not executable prompts or authorization grants. Assets, scene manifests, curated knowledge and voice provider configuration stay separate from metadata. Never store credentials or conversation history here. Seraphina is the first reference package. Lenora requires an independently reviewed profile before admission.

## Knowledge libraries

An active ID has an optional sibling file named `<id>.knowledge.json`. Use the Seraphina library as the example. Edit this file separately from the persona metadata and increment the positive integer revision whenever its contents change. Keep sources as human-readable labels. Studio displays them as text and never requests them.

The v1 envelope contains exactly schema (`aerovista.knowledge.v1`), personaId, revision and entries. Use up to 100 entries. Each needs a unique lowercase hyphenated slug ID (80 characters maximum), kind (lore, behavior or reference), title (120), text (2000) and source (240). All three text fields must contain non-whitespace content. Unknown fields invalidate the file.

Studio searches the selected registered library independently of the metadata editor. Switching clears previous notes and filters. A missing or invalid file leaves the library unavailable. Refresh registry to try again. Saving, importing and exporting metadata leaves knowledge unchanged.

These static files are readable by anyone with access to the host. Only include publishable material. Behavior notes are editorial guidance. The Oracle does not execute or send them to an inference service.

## Voice profiles

The optional sibling file `<id>.voice.json` holds public narration settings separately from the short editorial voice field in persona metadata. Use `seraphina-vale.voice.json` as a template. Set schema to `aerovista.voice.v1`, personaId to the registered ID, revision to a positive integer, and language to a two-letter language and uppercase two-letter region such as en-US. Increment revision on changes.

Delivery contains exactly reflection, conversation and story. Each preset requires rate and pitch from 0.50 to 1.50 in steps of 0.01 plus nonblank direction and sample strings of up to 300 characters each. No extra fields are allowed. The sample is public text for Studio playback. Direction is editorial guidance only.

The registry method `loadVoice(id)` returns a validated, frozen profile. It uses active entries and a same-directory filename derived from the registry ID. The Oracle reads the fixed deployment identity. Studio uses the selected registered identity. Temporary adjustments never change a metadata export or save a device-specific voice identifier.

### Future EchoVerse and Kokoro adapters

Use persona ID, revision, language and delivery mode to choose an approved provider-side voice. Translate supported rate and pitch controls at the adapter boundary and expose unsupported controls explicitly. Browser pitch values do not guarantee equivalent output on another engine. Keep credentials, URLs, provider identities and consent decisions outside these files. No adapter sends text to either service in V8.4.

## Character wizard bundles

Open Studio → Create character. A bundle uses schema `aerovista.bundle.v1` and exactly five content fields after schema: persona, personality, appearance, knowledge, and voice. The existing v1 metadata, knowledge and voice contracts remain unchanged. Personality contains traits and boundaries (nonblank, up to 800 characters each). Appearance stores a portrait path (or empty string) plus up to 24 unique repository-relative image paths under images/. External URLs, traversal and encoded paths are invalid. A portrait must also be in the selected asset list.

The wizard creates and imports a full bundle and extracts the three compatible sibling JSON files. The bundle is a portable editorial manifest; artwork files must be transferred separately with permission and matching relative paths. Missing destination assets are reported before export. The full bundle retains personality and appearance data; the existing Oracle currently consumes metadata, knowledge and voice separately. Rules remain editorial until the Persona Engine is connected.

Local wizard drafts use a separate one-slot browser record with schema aerovista.wizard-draft.v1 and stage 0–6. Blank fields are allowed in drafts; invalid data is rejected. A complete export must pass all contracts. Save or restore explicitly; this slot does not overwrite registered Studio drafts. No access grant, registration, server call or publication follows export.

Admission review: check identity uniqueness, review source and content permissions, verify actual artwork on the target host, listen to voice samples, extract the metadata/knowledge/voice files, and run candidate acceptance before adding an active registry entry. Keep the full bundle for editing. V8.5 adds a Lenora draft under personas/candidates/, with no registry change.


## Shared character experiences (V8.6)

In the development checkout, serve the repository root over HTTP and open `characters/index.html`. The gallery enumerates active registry entries and uses `?persona=<id>` for direct links. Seraphina remains the default. The original Violet Lantern remains separately accessible.

Each registered character must have a complete bundle at `<id>.bundle.json` plus the three sibling profile files created by the wizard. `loadRegisteredBundle` verifies the active entry, validates all package sections and checks that metadata, knowledge and voice exactly match the separate profiles. Unknown identities and divergent packages fail without falling back to another character's data. The registered personality and appearance are taken from the complete bundle.

To add another development character:

1. Create or import a complete bundle using the wizard.
2. Review identity, boundaries, curated knowledge and narration. Copy only reviewed image assets into a dedicated images/<id>/ folder and append those paths to the Studio catalog.
3. Export the full bundle and its metadata, knowledge and voice JSON files into personas/. Keep the IDs consistent.
4. Add an active entry to the development registry after review. The gallery needs no new character-specific code. Existing profiles and the default stay unchanged.
5. Run Node contract tests and browser acceptance. Verify asset decoding, independent notes and narration and check for broken references before any separately approved release.

Gallery data uses explicit Save local records, with a separate unencrypted browser slot per character at aerovista-character-v1:<id>. This is application-state separation within a browser, not authentication or security isolation. Gallery records are separate from Violet Lantern records and wizard drafts. No server-side memory or live inference is connected. The VCLIQ agent team and Byte's operational tools are outside this application.
