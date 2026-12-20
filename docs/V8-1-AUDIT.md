# V8.1 audit and execution gates — 2026-12-19

## Verified source
Registry, package schema, reference package and registry loader exist. Only Seraphina is registered. Registry supports active/draft/disabled, but these are client-side selection controls, not authorization. CHANGELOG currently stops at 4.1.

## Ordered work
1. P0: Run dependency-free Node acceptance tests for valid packages, invalid fields, duplicate IDs, inactive default, path traversal, identity mismatch, HTTP failure and disabled selection. Add strict registry field validation and bounded fetch timeout.
2. P0: Locate the actual Character Studio persona import/export implementation; integrate registry selection without overwriting existing drafts. Verify switching, reload, failure fallback and keyboard access.
3. P0: Prove isolation with a synthetic second persona; do not activate Lenora until canonical identity is approved. Ensure persona-scoped storage and no cross-persona conversation or journal leakage.
4. P1: Reconcile changelog, README and Notion against commits and test evidence; record release candidate and rollback.
5. P1: Add versioned knowledge manifests and voice profiles only after V8.1 acceptance.
6. Deferred: live inference, AVCC administration and public deployment until explicit release gates.

## Acceptance
All P0 tests pass, browser evidence captured, no regressions to tarot or existing studio, no public deployment until approved. No paid CI required; run tests locally or on an approved AeroForge worker.
