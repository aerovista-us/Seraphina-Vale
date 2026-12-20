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
