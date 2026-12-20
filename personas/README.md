# Persona package contract

Version 1 matches the existing Studio metadata export. Packages are descriptive data, not executable prompts or authorization grants. Assets, scene manifests, curated knowledge and voice provider configuration stay separate from metadata. Never store credentials or conversation history here. Seraphina is the first reference package. Lenora requires an independently reviewed profile before admission.

## Knowledge libraries

An active ID has an optional sibling file named `<id>.knowledge.json`. Use the Seraphina library as the example. Edit this file separately from the persona metadata and increment the positive integer revision whenever its contents change. Keep sources as human-readable labels. Studio displays them as text and never requests them.

The v1 envelope contains exactly schema (`aerovista.knowledge.v1`), personaId, revision and entries. Use up to 100 entries. Each needs a unique lowercase hyphenated slug ID (80 characters maximum), kind (lore, behavior or reference), title (120), text (2000) and source (240). All three text fields must contain non-whitespace content. Unknown fields invalidate the file.

Studio searches the selected registered library independently of the metadata editor. Switching clears previous notes and filters. A missing or invalid file leaves the library unavailable. Refresh registry to try again. Saving, importing and exporting metadata leaves knowledge unchanged.

These static files are readable by anyone with access to the host. Only include publishable material. Behavior notes are editorial guidance. The Oracle does not execute or send them to an inference service.
