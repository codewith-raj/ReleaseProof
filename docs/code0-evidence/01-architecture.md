# Activity 1 · Understand the ReleaseProof architecture

**Completed on 11 December 2026.** Ritik connected the provider. At his request, Codex submitted the prompt in section 2 through CodeZero Chat and checked the reply against commit `7b1feb57f521f218c085a5fb07541a39ccd3ff14`. Ritik supplied his observation below.

## 1. Open the repository and start CodeZero

1. In VS Code, open the **ReleaseProof** folder containing `package.json`, `client` and `server`. In the integrated PowerShell terminal, run `git rev-parse HEAD`. Save this revision with the session.
2. Press **Ctrl+Shift+P** and select **CodeZero: Open Chat**. The installed extension is **CodeZero AI IDE** (`frigga.code0`), version **2.3.0** at setup. If the command is missing after installation, run **Developer: Reload Window**.
3. If prompted, use **CodeZero: Sign In** with your own Frigga account. Check the repository and agent shown in the panel. If ReleaseProof is unavailable, check the selected organization and **Code Zero: Show Indexing Status**. This checkout had no Git remote at setup. Repository connection or indexing may require account access. Record the exact blocker if one appears.
4. Paste the prompt below in **CodeZero: Open Chat**. Capture the actual reply while the CodeZero panel and repository name are visible. [Official setup and troubleshooting](https://marketplace.visualstudio.com/items?itemName=frigga.code0)

## 2. Exact prompt

> Read the ReleaseProof source in this workspace. Trace one action end to end: on a release candidate, I click “Analyze changes” after pasting Git name-status data. Starting at the React control, show the HTTP method, route and body, the authentication and project ownership checks, the service and pure engine calls, and the MongoDB writes. Cite a real file and function for each step. Explain what the first import stores and what changes when a later import produces a different fingerprint. Distinguish the current snapshot, previous snapshots and submitted evidence. Finish with one maintainability concern grounded in a specific function and one existing test I can inspect to check your explanation. Keep this a read-only architecture review.

## 3. Independently check the answer

Use **Ctrl+P** for paths and **Ctrl+Shift+O** for symbols. Pick at least two concrete claims in the actual reply. For each, record the claim, what you saw in source and whether you accepted or corrected it.

| Follow this path | What to inspect yourself |
| --- | --- |
| `client/src/Release.jsx` → `ImportForm` and `ReleasePage` → `client/src/api.js` | Follow `onSave(raw)` through `mutate('/import', { raw })` and `useWrite`. The request is `POST /api/v1/projects/:pid/releases/:rid/import` with `raw` and the candidate's current `serial`. The client sends a same-origin cookie and a custom mutation header. |
| `server/src/app.js` → `authApi` in `auth.js` → `candidate` and `scope` in `routes.js` | Find the API prefix, JWT verification and assignment to `req.owner`. Open `projectWork` in `services/project.js` and locate the project lookup by ID, owner and archive state. Then find the project-scoped release lookup and serial check. |
| `services/release.js` → `refreshContext` → `engines/changes.js` and `engines/context.js` | Trace `importChanges`, `analyze`, `mapFiles`, `impact` and `requirements`. In `engines/graph.js`, follow the reverse edge from a changed provider to its consumer. Identify where the SHA-256 fingerprint is computed. |
| `services/release.js` → `refreshContext` and `saveEvent` → `server/src/models.js` | On initial import, the release gets its current snapshot and stays at revision one. On a changed fingerprint with a previous snapshot, the service saves that snapshot to `History` (Mongoose model `Revision`) and advances the revision. A repeat import with the same fingerprint can advance the mutation serial without advancing the revision. Evidence is submitted separately through `addEvidence`. |

For the suggested maintainability concern, open the cited function. Explain in one sentence whether the concern applies here and what you would keep or change. A justified decision to leave the code as it is is a valid review outcome.

## 4. Run the focused verification

From the repository root, run these commands in the VS Code terminal. Keep the final pass/fail lines and the revision in your record.

```powershell
git rev-parse HEAD
npm.cmd test -- server/tests/api.test.js server/tests/graph.test.js server/tests/engines.test.js --reporter=default
```

Open the API test named **enforces evidence and revision gates through release including concurrent mutations**. Find the assertion on `History.countDocuments()` and the check on `e.stale`. Explain which claims those assertions support. The graph tests exercise the traversal separately. Read the source to verify the React-to-API wiring.

**Recorded run.** Vitest 4.1.12 reported 3 test files passed and 29 tests passed in 9.39 s. The API suite passed 7 tests, graph passed 2, and engines passed 20.

## 5. Activity record

**Interaction.** The submitted prompt and final reply appear together in CodeZero’s OpenRouter conversation record. The Code-Zero agent traced “Analyze changes” from the form to MongoDB and cited an existing integration test. The screenshot records the visible reply in the ReleaseProof chat. Its provider selector showed Codex when captured. [Exact prompt and reply](01-transcript.md) · [VS Code screenshot](01-codezero-chat.png)

| CodeZero claim | Codex’s independent check |
| --- | --- |
| The client posts the pasted text and the current serial to the import endpoint. | Confirmed. `ImportForm` calls `onSave(raw)`. `ReleasePage` supplies `mutate('/import', { raw })`, and `mutate` includes `r.serial`. The server registers the same POST route. [Client](../../client/src/Release.jsx) · [Route](../../server/src/routes.js) |
| On the first import, “revision stays at 1”. A changed fingerprint later archives the previous snapshot. | Confirmed. The model defaults the revision to 1. In `refreshContext`, both `History.create` and the revision increment sit inside the check for an existing snapshot. Separately, `saveEvent` increments the serial on every successful import. [Model](../../server/src/models.js) · [Service](../../server/src/services/release.js) |
| Previously submitted evidence becomes stale after a revision change. | Confirmed with a detail. `details` computes `stale` when returning evidence. The import preserves the submitted evidence documents. The API test changes the target commit through a candidate edit, then checks that one history entry exists and all earlier evidence reads as stale. [Service](../../server/src/services/release.js) · [API test](../../server/tests/api.test.js) |
| The mutation guard requires a matching Origin. | Qualified. The custom header is mandatory. The server compares Origin only when the request includes it. [Express middleware](../../server/src/app.js) |

**Maintainability decision.** CodeZero identified parsing, analysis and history writes in `refreshContext`. Its suggestion also attributed HTTP input validation to that function. In the source, `candidate` runs `schema.parse(req.body)` first, and `analyze` already has pure-engine tests. Keep the transaction and history write together. If the revision rules grow, the fingerprint comparison and choice to archive could be tested separately. This review made no application changes. [Route](../../server/src/routes.js) · [Service](../../server/src/services/release.js) · [Engine tests](../../server/tests/engines.test.js)

**Ritik’s independent observation**

> Same data bumps serial but keeps revision the same. Older evidence is stale if its revision or fingerprint no longer matches.

In the source, `refreshContext` compares fingerprints, `saveEvent` advances the serial, and `details` computes evidence staleness. The latter also checks for an outdated project configuration. [Release service](../../server/src/services/release.js)
