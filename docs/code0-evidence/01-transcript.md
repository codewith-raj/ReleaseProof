# CodeZero Activity 1 transcript

ReleaseProof · 11 December 2026 · CodeZero Chat · OpenRouter conversation record

## Submitted prompt

Read the ReleaseProof source in this workspace. Trace one action end to end: on a release candidate, I click “Analyze changes” after pasting Git name-status data. Starting at the React control, show the HTTP method, route and body, the authentication and project ownership checks, the service and pure engine calls, and the MongoDB writes. Cite a real file and function for each step. Explain what the first import stores and what changes when a later import produces a different fingerprint. Distinguish the current snapshot, previous snapshots and submitted evidence. Finish with one maintainability concern grounded in a specific function and one existing test I can inspect to check your explanation. Keep this a read-only architecture review.

## Final reply from CodeZero

I traced the flow through the committed code. Here is the read-only architecture review.

---

## 1. React control — client/src/Release.jsx

`ImportForm` (Release.jsx:27) is the modal. Its `ActionForm submit="Analyze changes"` calls `onSave(raw)` where `raw` is the pasted Git name-status text (Release.jsx:37). The page wires that to:

```jsx
onSave={(raw) => mutate('/import', { raw })}   // Release.jsx:532
```

`mutate` (Release.jsx:300) builds `{ serial: r.serial, ...body }` and calls `write.mutateAsync({ path: path + sub, method: 'POST', body })` where `path = /projects/<pid>/releases/<rid>`.

So the first DOM event becomes a `useMutation` in React Query (client/src/api.js:38).

## 2. HTTP request — client/src/api.js → Express

`api(path, method, body)` (client/src/api.js:7) does:

```js
fetch('/api/v1' + path, {
  method: 'POST',
  credentials: 'same-origin',
  headers: {
    'Content-Type': 'application/json',
    'X-ReleaseProof': 'workspace',
  },
  body: JSON.stringify({ serial, raw }),
})
```

Full request:

| Part | Value |
|------|-------|
| Method | `POST` |
| Route | `/api/v1/projects/:pid/releases/:rid/import` |
| Headers | `Content-Type: application/json`, `X-ReleaseProof: workspace`, cookie `rp_session` |
| Body | `{ "serial": <number>, "raw": "<pasted name-status text>" }` |

## 3. Express middleware — server/src/app.js

The `/api/v1` router (app.js:29) applies, in order:

- `Cache-Control: no-store` (app.js:32)
- Rate limit: 600 req/min (app.js:45)
- CSRF/origin guard for non-GET: requires `X-ReleaseProof === 'workspace'` and matching `Origin` (app.js:56)
- `Content-Type: application/json` required (app.js:67)
- Body parser, 1 MB limit (app.js:73)
- `authApi(secret, production)` (app.js:75) — verifies `rp_session` cookie, sets `req.owner` (auth.js:60)

## 4. Authentication and project ownership checks

**Authentication** — auth.js:60: `jwt.verify(req.cookies.rp_session, secret, ...)` sets `req.owner = <userId>`; failure throws 401 `UNAUTHENTICATED`. No session → request stops here.

**Project ownership** — routes.js `scope` (routes.js:51) calls `projectWork(req.owner, pid, write, ...)` (project.js:8):

```js
const where = { _id: id, owner, archivedAt: null };
const project = found(
  write
    ? await Project.findOneAndUpdate(where, { $inc: { lock: 1 } }, { returnDocument: 'after', session })
    : await Project.findOne(where).session(session),
);
```

Write path increments `lock` (optimistic concurrency) and both filter by `owner` and `archivedAt: null`. Not your project or archived → 404 via `found` (project.js:4).

**Release lookup and serial guard** — routes.js `candidate` (routes.js:164):

```js
const r = await releaseFor(p, s, v.id.parse(req.params.rid));  // Release.findOne({ _id, project: p._id })
const input = schema.parse(req.body);                          // v.changeInput = { serial, raw }
if (write) guardRelease(r, input.serial);                       // release.js:16
```

`guardRelease` (release.js:16) requires `r.serial === serial` (409 `CONFLICT` if stale) and status not `released`/`cancelled` (409 read-only). Then `fn` = `refreshContext` runs.

## 5. Service and pure engine calls

Route: `candidate('post', '/import', v.changeInput, refreshContext)` (routes.js:182).

**`refreshContext`** (release.js:37):

```js
export async function refreshContext(p, r, s, input = {}) {
  const before = r.snapshot;
  if (input.raw !== undefined) {
    const imported = input.raw.startsWith('diff --git ')
      ? importPatch(input.raw)                      // engines/patch.js
      : { changedFiles: importChanges(input.raw), patchDigest: null };  // engines/changes.js
    r.set(imported);                                 // sets changedFiles, patchDigest
  }
  ...
  if (r.changedFiles.length) {
    const snapshot = analyze(p, r, await registry(p, s));   // engines/context.js
    ...
  }
  return saveEvent(p, r, s, ...);                           // release.js:29
}
```

**Pure engine calls inside `analyze`** (context.js:71):

- `registry(p, s)` → `Component.find({ project, archivedAt: null })` (project.js:26)
- `mapFiles(release.changedFiles, components)` — directory-rule matching, most-specific-wins, ambiguity flag (changes.js:71)
- `impact(components, componentIds)` — graph distance computation (engines/graph.js)
- `requirements(changeType, nodes, components)` — builds mandatory evidence requirements (context.js:24)
- `fingerprint: digest(JSON.stringify(context))` — SHA-256 over the canonical context JSON (context.js:118)

`digest` (context.js:5) = `createHash('sha256').update(value).digest('hex')`.

## 6. MongoDB writes

All inside a Mongoose transaction opened by `projectWork` (project.js:9): `readConcern: { level: 'snapshot' }`, `writeConcern: { w: 'majority' }`, session `s` threaded through every write.

**Current snapshot** — the `Release` document (`models.js:51`, field `snapshot: mixed`). In `refreshContext` (release.js:72):

```js
r.snapshot = snapshot;
r.status = 'analyzed';
```

and then `saveEvent` (release.js:29):

```js
r.serial++;
r.events = [...r.events.slice(-49), { at: new Date(), text, decision }];
await r.save({ session: s });
```

So one `Release.save` writes: `serial`, `snapshot`, `status`, `events`.

**Previous snapshots** — `History` collection (`models.js:102`). When a previous snapshot exists and its fingerprint differs:

```js
if (before?.fingerprint !== snapshot.fingerprint) {
  if (before) {
    await History.create([{ project, release, revision: r.revision, targetCommit: oldTarget, baseCommit: oldBase, snapshot: before }], { session: s });
    r.revision++;
  }
  r.snapshot = snapshot;
  r.status = 'analyzed';
}
```

So the *previous* snapshot is archived to `History` with the old `revision`, `targetCommit`, `baseCommit`; then `revision` increments and the new snapshot replaces it on the Release.

**Submitted evidence** — `Evidence` collection (`models.js:84`), written in `addEvidence` (release.js:116), not in this flow but relevant to the distinction:

```js
await Evidence.create([{ project, release, submittedBy: owner, requirementId, type, revision: r.revision, serial: r.serial + 1, fingerprint: r.snapshot.fingerprint, commitSha, filename, contentHash: digest(input.raw), summary }], { session: s });
```

## 7. Fingerprint: what the first import stores, and what changes on re-import

`analyze` returns `fingerprint = digest(JSON.stringify(context))` (context.js:118), where `context` includes (context.js:90-118):

- `projectId`, `configurationVersion`, `policyVersion` (constant `1`, context.js:4)
- `patchDigest`, `baseCommit`, `targetCommit`, `changeType`
- sorted `files` (path/status)
- full `components` array (id, category, criticality, review, directories, dependencies)
- `requirements` (id/type only)

**First import**: stores this fingerprint on `r.snapshot.fingerprint`. There is no `before`, so no `History` row is created; `revision` stays at 1; `r.snapshot` and `r.status = 'analyzed'` are written; an event "Change analysis completed" is appended.

**Later import producing a different fingerprint**: e.g. a new `M src/index.js` line or a changed component directory. `before?.fingerprint !== snapshot.fingerprint` → the old snapshot is copied into a new `History` document (old revision, old commits), `r.revision++`, `r.snapshot` replaced, status re-set to `analyzed`, `serial` bumped by `saveEvent`. Any previously submitted `Evidence` whose `fingerprint` or `revision` no longer matches is marked `stale` (details, release.js:184).

**Distinction**:
- **Current snapshot** — `Release.snapshot` (the live fingerprint, files, components, requirements on the candidate).
- **Previous snapshots** — `History` documents, one per fingerprint change, keyed by `release` + `revision`.
- **Submitted evidence** — `Evidence` documents, each stamped with the `revision` and `fingerprint` it was validated against; go `stale` when the snapshot moves on.

## 8. Maintainability concern

`refreshContext` (server/src/services/release.js:37) is the single chokepoint for this whole flow: it parses the raw Git input, mutates the release, calls the pure `analyze` engine, decides history archiving, bumps revision, and then delegates to `saveEvent` for serial/events/persistence. Because parsing, analysis, history, and event logging are all tangled in one ~45-line function, a change to fingerprint semantics or to the history rule risks touching the same function that handles HTTP input validation and Mongo writes, and it is not easy to unit-test the analysis decision independently of the request lifecycle.

## 9. Existing test to inspect

`server/tests/api.test.js` — the test at line 100–107 POSTs `/import` with `raw: 'M src/index.js'` and asserts `snapshot.nodes[0].kind === 'changed'`. The test at lines 157–170 changes `targetCommit`, then asserts `History.countDocuments() === 1` (a previous snapshot was archived) and that all evidence is `stale`. This directly exercises the current-snapshot / previous-snapshot / submitted-evidence distinction and the fingerprint-driven history write. Also `server/tests/engines.test.js` lines 73–95 assert that `analyze(...).fingerprint` changes when project inputs change, which is the pure-engine side of the fingerprint rule.
