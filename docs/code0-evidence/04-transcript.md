# Activity 4 · CodeZero transcript

## Submitted prompt

Activity 4 — Debugging false evidence invalidation. Read server/src/services/project.js, server/tests/api.test.js and docs/TESTING.md. Explain the historical directory-reordering regression, what the current comparison normalizes, where configurationVersion changes, and how that affects release evidence. Name the exact assertion in the regression test and one consequence it does not directly check. Use file and function names, distinguish historical observations from current behavior, and keep this review read-only and under 250 words.

## Reply as received

**Historical vs current (files: server/src/services/project.js, server/tests/api.test.js, docs/TESTING.md):**

**Historical regression.** Before the fix, reordering an unchanged set of directory mappings (e.g. `directories: ['src']` → `['lib', 'src']`) advanced the project `configurationVersion` (observed 3 → 4), falsely invalidating release evidence even though no analysis field had actually changed.

**Current comparison.** In `saveComponent`, the `comparable` helper (`project.js:58`) normalizes values before the `changed` check (lines 60–64): arrays are mapped through `String` and sorted, so element order is ignored (`['lib','src']` equals `['src','lib']`). `configurationVersion` therefore only increments when a real analysis-field difference exists (lines 67–70), or unconditionally in `archiveComponent` (line 88). Release evidence is invalidated only via that version change, so a reorder no longer forces reanalysis/stale evidence.

**Exact assertion** in the regression test `it('preserves evidence context when equivalent directory mappings are reordered')` (api.test.js:196): `expect((await call(alice, 'get', path)).body.data.configurationVersion).toBe(before);`

**One unchecked consequence:** the test verifies the version stays equal, but does not directly assert that existing release evidence remains non-stale / that the release's policy decision (`decision`) is unaffected by the reorder.

(~180 words)
