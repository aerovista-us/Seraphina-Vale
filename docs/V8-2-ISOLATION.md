# V8.2 development acceptance — 2026-12-19

Baseline ebac53806c527b739c56bf347db3f29960760b49 on upgrade/v4-6-convergence. No public release.

## Storage behavior

Studio keeps one unencrypted metadata draft per active registered ID under violet-studio-draft-v1:<id>. Save is explicit and requires a matching editor ID. Restore validates the package and its identity before asking to replace edits. Delete affects only the selected saved draft. No draft is automatically loaded on refresh. Export JSON for a portable backup.

The Oracle uses a fixed identity in index.html. Seraphina retains violet-lantern-v3 and violet-journal-v1 without migration. Other builds append a colon and the fixed persona ID to both keys. The Studio selector never switches the running Oracle. Chat persistence remains opt-in. Erasing Oracle records leaves Studio drafts and shared scene presets alone. These keys separate application state within a browser profile. Same-origin scripts can access browser storage. No account authorization or encryption is implied.

## Evidence

AV-MINI-T1, Node and Edge with Playwright, 390 × 844 and 1280 × 844. Run from the checkout root with BROWSER_CHANNEL set to msedge for Edge.

- node --test tests/registry.test.mjs passed 22/22.
- node tests/studio-registry.cjs passed both widths including confirmation, keyboard selection, package roundtrip and recovery.
- node tests/isolation.cjs passed both widths over loopback HTTP. It serves an in-memory second identity using the same Oracle template. It verifies draft mismatch refusal, restore and delete across reload, remembered chat and journal separation, opt-in state and scoped erase. It exercises tarot reveal, collective interpretation, journal handoff, story navigation, scene restoration and 1280 × 720 PNG export.
- All 235 catalog paths existed. The browser loaded the catalog and decoded the first artwork for the scene check. No comprehensive visual review was performed.

## Next

1. Define a versioned knowledge manifest and test isolation of knowledge sources before adding an official second persona.
2. Reconcile historic release notes and the project dossier. Verify deployment paths, MIME types and caching before publication.
3. Keep live inference and AVCC integration separate. Revert this change to roll back the development UI. Existing drafts will remain in browser storage.
