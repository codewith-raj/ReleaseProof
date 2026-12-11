# Activity 2 · Create a release candidate through Express and MongoDB

On 11 December 2026, Ritik requested a read-only review of candidate creation. Codex submitted the Activity 2 prompt in a new CodeZero Chat session in the ReleaseProof VS Code workspace. The **Code-Zero** agent used **OpenRouter · Auto (free)**. The reply identified the ownership filter, the shared Mongoose session and a gap in the integration tests. Codex checked the reply against commit `7b1feb57f521f218c085a5fb07541a39ccd3ff14`. [Exact prompt and reply](02-transcript.md) · [VS Code screenshot](02-codezero-chat.png)

## What the source confirms

1. A signed-in client sends `POST /api/v1/projects/:pid/releases`. The API’s mutation checks run first. `authApi` verifies the session cookie and assigns the JWT subject to `req.owner`. [API setup](../../server/src/app.js) · [Authentication](../../server/src/auth.js)
2. `scope` parses the project ID and calls `projectWork`. Inside a transaction, the write path matches the project by ID, authenticated owner and `archivedAt: null`, then increments its lock. A missing match returns 404. The lock write makes concurrent mutations on that project contend for the same document. [Route](../../server/src/routes.js) · [Project service](../../server/src/services/project.js)
3. With the project selected, the route callback parses the body using the strict `releaseInput` schema. `createRelease` checks the 100-release limit in the same session. It sets the project from the matched document, the creator from the authenticated user, and the initial event on the server. The new release starts as a draft at revision 1 and serial 0. The service saves it with the same session, and `scope` returns 201 after the transaction completes. [Schema](../../server/src/validation.js) · [Service](../../server/src/services/project.js) · [Model](../../server/src/models.js)

## Correction and independent check

CodeZero wrote, “Zod throws before `projectWork` runs; the transaction never starts”. That applies to an invalid **project ID**. For an invalid **release body**, `v.releaseInput.parse(req.body)` runs inside the transaction callback after the project lock write. The exception aborts the transaction, rolling back that write, and the API returns `400 VALIDATION_ERROR`.

Codex used Supertest and a fresh MongoDB replica set to compare two requests from the same authenticated owner. The only input difference was the title. Direct database reads produced these results.

| Request | HTTP result | Persisted project lock | Persisted release count |
| --- | --- | ---: | ---: |
| Before either request | — | 0 | 0 |
| Empty title | 400 · VALIDATION_ERROR | 0 | 0 |
| Valid title | 201 · draft, revision 1, serial 0 | 1 | 1 |

The saved release referenced the requested project, and its creator matched the authenticated owner. The source establishes when validation runs. The experiment verifies the persisted outcome.

## Existing test and coverage

`npm.cmd test -- server/tests/api.test.js --reporter=verbose` passed **7 of 7 tests** in 9.34 seconds. The test **scopes projects, validates references, and persists change analysis** asserts 201 for the owner’s create request and uses the returned ID for later calls. Its 404 assertions cover another user reading the project and release report. It does not directly assert the project lock value after an invalid create. The isolated check above covers that case for this review. A regression test could make the check permanent. [API integration test](../../server/tests/api.test.js)

**Ritik’s observation**

> The lock increments first, but body validation fails inside the same transaction, so the increment rolls back and no release is created.
