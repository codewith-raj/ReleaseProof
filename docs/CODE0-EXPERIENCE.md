# Code0 development evidence

**Five Code0 sessions recorded.** Activities 1–4 include Ritik’s observations. Activity 5 includes the pre-submission verification.

| When to run | Suggested Code0 interaction | Independent check |
| --- | --- | --- |
| Activity 1 · complete | Traced “Analyze changes” from the React form to the stored snapshot and revision history. | 29 tests passed. Ritik supplied his observation. [Record](code0-evidence/01-architecture.md) |
| Activity 2 · complete | Traced candidate creation through authentication, validation and the MongoDB transaction. | 7 API tests passed. An isolated check confirmed that a rejected create rolls back the lock increment. [Record](code0-evidence/02-api-mongodb.md) |
| Activity 3 · complete | Traced reverse-edge breadth-first search on a diamond with a cycle. | Both graph tests passed. Direct calls verified the tie-break and corrected CodeZero’s D-only prediction. [Record](code0-evidence/03-graph.md) |
| Activity 4 · complete | Reviewed false invalidation from reordered directory mappings. | Compared historical and current code, corrected the example, and ran all 7 API tests. [Record](code0-evidence/04-debugging.md) |
| Activity 5 · recorded | Reviewed stale evidence and concurrent status changes. | 36 tests, lint and build passed. [Record](code0-evidence/05-review.md) |

The [Activity 1 walkthrough and session record](code0-evidence/01-architecture.md) includes the exact CodeZero prompt, the Git import trace, focused tests and evidence filenames.
