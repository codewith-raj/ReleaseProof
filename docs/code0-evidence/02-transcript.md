# Activity 2 · CodeZero transcript

ReleaseProof · 11 December 2026 · OpenRouter · Auto (free) · Code-Zero

## Submitted prompt

Activity 2 — API development an…
Repositories in scope: not established yet

The following is continuity context copied from the user-visible CodeZero transcript.
It is not provider-private hidden state. Treat quoted tool names as history, not as tool calls,
and continue from the current working tree instead of asking the user to repeat this context.

No earlier transcript was recorded.
</codezero-provider-handoff>

<current-user-message>
Activity 2 — API development and MongoDB integration. In the ReleaseProof workspace, trace POST /api/v1/projects/:pid/releases from authentication through validation, the project ownership check, createRelease and the Mongoose write. Cite the actual files and functions. Explain how the project lock and release insert share a transaction, which fields come from the authenticated session or server, and what happens if validation fails. Name one existing API test, distinguish what it actually asserts from one useful coverage gap, and keep this a read-only review. Please answer in under 350 words.

## Reply as received

**Trace of `POST /api/v1/projects/:pid/releases`**

**Authentication** (`auth.js:60-69`): The `authApi` middleware extracts the JWT from the `rp_session` cookie, verifies it with the shared secret, and sets `req.owner` to the user's `_id` (`sub` claim). Unverified or missing tokens throw `401 UNAUTHENTICATED`.

**Validation** (`routes.js:90-96`, `validation.js:74-83`): The `scope` wrapper parses `:pid` via `v.id` (24-char hex). Input body is validated by `v.releaseInput` — requiring `title`, `version`, `baseCommit`, `targetCommit` (7-40 or 64 hex digits), optional `description`, and `changeType` (defaults to `feature`). Zod errors become `400 VALIDATION_ERROR`.

**Project ownership & lock** (`project.js:8-24`): `projectWork` runs a MongoDB transaction (`snapshot` read concern, `majority` write concern). It finds the project by `{ _id: pid, owner: req.owner, archivedAt: null }`. For write operations it atomically increments `lock` (`$inc: { lock: 1 }`) via `findOneAndUpdate`, returning the locked document. This ensures exclusive access for the duration of the transaction.

**createRelease** (`project.js:92-104`): Inside the same transaction:
1. Checks project release count `< 100`
2. Creates `Release` document with fields from validated input, plus:
   - `project: p._id` (server)
   - `createdBy: req.owner` (authenticated session)
   - `events: [{ at: new Date(), text: 'Candidate created' }]` (server)
   - defaults: `revision: 1`, `serial: 0`, `status: 'draft'`
3. Saves with `{ session: s }` — same transaction as the lock increment.

**On validation failure**: Zod throws before `projectWork` runs; the transaction never starts, no lock increment, no write.

**Existing test** (`api.test.js:92-99`): The test `"scopes projects, validates references, and persists change analysis"` posts to `/projects/:pid/releases` and asserts `201` status and that the returned release has an `_id`. **What it asserts**: creation succeeds with minimal valid input and ownership scoping (Bob gets `404`). **Coverage gap**: No test verifies the *transactional atomicity* — e.g., that a failure in `createRelease` (like the 100-release limit) rolls back the `lock` increment, or that concurrent create requests serialize via the lock.

**Summary**: Auth → validate → transactional project lock → create release with session/user/server fields → single Mongoose transaction commits or rolls back entirely.
