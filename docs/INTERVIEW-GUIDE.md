# Interview guide

Use the source and tests while practicing. Describe only work you have personally inspected.

| Module and files | Question to practice | Answer to verify in code |
| --- | --- | --- |
| React, client/src/main.jsx and api.js | What happens after an evidence upload? | The form submits the current serial and requirement ID. Query invalidation fetches new evidence and policy rows. React rerenders from server state. A 401 clears private data and returns to sign-in. |
| Express, app.js and auth.js | What does middleware do? | It runs in request order. Body size, CSRF, parser, cookie and authentication checks precede project routes. Async database operations yield to Node's event loop while MongoDB processes queries. |
| Identity, auth.js | Why combine cookies with CSRF checks? | HTTP-only cookies protect the token from direct script reads, while the browser sends them automatically. The custom header and origin policy protect mutation endpoints. bcrypt runs before credential storage. |
| Storage, models.js | Why MongoDB and indexes? | Release snapshots have varying requirements but fixed relational ownership. Project/status and release/serial indexes serve scoped reads. User email has a unique index to make duplicate registration race-safe. |
| Ownership, services/project.js | Can another user guess an ID? | ID syntax is validated, then owner and project are included in queries. Related records require the same project. Integration tests send requests using two distinct sessions. |
| Import, engines/changes.js and patch.js | How are uploads safe? | Treat them as bounded text, normalize paths with boundary checks, parse known Git records, validate hunk lengths and discard source. Unsupported formats produce an error. Directory matches prefer the longest rule. |
| Graph, engines/graph.js | Trace A depends on B and B depends on C when C changes. | Reverse adjacency gives C → B → A. Enqueue all changed sources at depth zero. Mark consumers visited at discovery. B has distance one and A distance two. A cycle never enqueues an already visited node. Traversal takes O(V+E), plus materialized paths. |
| Context, engines/context.js | Why SHA-256 and canonicalization? | Order-independent collections are sorted before hashing so equivalent inputs agree. A new target, mapping, patch or rule changes context. A revision guard also catches a context that changes and later reverts. A digest supplies no proof of where tests ran. |
| Evidence, engines/evidence.js | Can a report with a true success flag and zero tests pass? | No. The importer checks suite totals, assertion outcomes, failures, skips and nonzero execution. The latest current submission decides the requirement. A user can still misdeclare test relevance. |
| Policy, services/release.js | What prevents stale approval during a race? | Lock the project inside a database transaction, re-read the release, compare the serial, evaluate current evidence and enforce lifecycle. A retry after another writer either sees a mismatch or sees outdated configuration. |
| Report and lifecycle | What happens when a released candidate's component is archived? | Its frozen policy and embedded mapping snapshot preserve the historical decision. Active candidates require reanalysis. |
| QA, server/tests and client/tests | How are tests isolated? | Pure engine tests use objects. Integration and browser tests create a temporary single-node replica set and test-only accounts. Frontend component tests use jsdom. The browser test uses the production bundle through Express. |
| Debugging | Describe a real bug. | The API treated rule order as meaningful and advanced configurationVersion from 3 to 4. Review the set comparison, the previously failing assertion and the present regression test. Explain why evidence would otherwise appear outdated. |
| AI assistance | What did Code0 contribute? | Answer this only after completing genuine sessions. Use CODE0-EXPERIENCE.md to separate Codex implementation from your review, accepted changes and independent verification. |

Practice making one safe change: add a new change-specific review to the requirement generator, predict the stable ID, run the engine tests, and verify its policy row in the workspace. A future policy-rule change needs a new policy version and migration or reanalysis for active candidates.
