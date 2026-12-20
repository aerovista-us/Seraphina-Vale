# V8.3 knowledge libraries — development acceptance

December 19, 2026 • baseline 9b32843bf9cd05bb3d608152c478e51f3c1cce0e

## Operator check

In Studio, choose Seraphina under Registered persona and expand Knowledge library. Revision 1 contains six entries. Choose Lore and search for traveler to find The unmarked road. Clear the search and select All categories to return to the full list. Refresh registry retries a failed load. Switching personas clears the notes and filters immediately.

The library belongs to the registered preview. Local drafts and imported metadata cannot redirect its source. The [contract](../personas/README.md) describes editing and limits. The registry resolves a fixed sibling JSON filename after active ID validation. It rejects unknown fields and identity mismatches. Loading errors leave metadata controls usable. Source labels appear as plain text. These notes do not alter scripted dialogue or supply prompts to a model.

## Checks

- Node locally and on AV-MINI-T1 passed 39/39 across tests/registry.test.mjs and tests/knowledge.test.mjs.
- Edge on AV-MINI-T1 passed tests/studio-registry.cjs at 390 and 1280 pixels wide. Synthetic responses covered search, category filtering, switching, plain text rendering, a mismatched owner, a late response, preview recovery and metadata import/export.
- Edge passed tests/isolation.cjs at both widths over loopback HTTP with the repository library and a synthetic second persona lacking a library. Coverage included draft separation, 235 catalog entries, one restored artwork, PNG dimensions, remembered conversations, journals, scoped clearing, tarot and story navigation.
- The first browser runs exposed an ambiguous refresh locator and a PNG download timeout. The rerun used an exact button locator and checked for rendered canvas pixels before export with a 15-second download budget.

## Release scope

Private development branch only. Seraphina remains the sole registered persona. No server authorization, live inference, external provider or public deployment was added. Reverting this commit needs no storage migration. Next work is versioned voice direction and a browser narration preview with graceful fallback.
