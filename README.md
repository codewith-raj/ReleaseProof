# ReleaseProof

**Don't just approve a release. Prove it's ready.**

ReleaseProof helps a developer answer a concrete release question: *do the available test results and reviews apply to this candidate?* It maps real Git changes to components, follows dependencies to potential consumers, and uses MongoDB-backed policies to block approval when verification is missing, failed or stale.

Built by **Ritik Raj** for the Frigga Cloud Labs Software Developer Intern assessment.

![ReleaseProof showing five clearly labeled synthetic release candidates, their target commits and their policy decisions](docs/screenshots/overview.png)

### Try it locally

Use Node.js 22.13 or newer on the Node 22 line, npm and Git. The Windows setup was tested with MongoDB Server 8.0.11. No account credentials are required to start local development.

```shell
npm ci --include=dev
npm run dev
```

Open **http://127.0.0.1:5173** (use this exact origin in development). Register an account, then select **Load synthetic example** under Projects. Orbit Commerce includes a ready candidate, a missing-evidence case, a revised target with stale evidence, an unmapped file and a failing test report. Each imported example belongs to the signed-in account.

The development launcher starts a real single-node MongoDB replica set on loopback. Data persists in the ignored .local/mongo directory. On Windows it detects C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe. Set MONGOMS_SYSTEM_BINARY to the full path of your installed mongod elsewhere. Without a local binary the development harness attempts to download MongoDB 8.0.11. A temporary development JWT secret is generated on each start, so a restart requires signing in again. Stop the foreground development launcher with Ctrl+C.

To use an existing replica set or Atlas, copy .env.example to .env and set MONGODB_URI and a randomly generated JWT_SECRET of at least 32 bytes. A standalone mongod must first be configured as a replica set. Leave .env absent for the managed local database. The seed CLI can also populate a registered account while the development database is running:

```shell
npm run seed -- your-account@example.com
```

### Verify a release

1. Create a project. Register components with repository-relative directory mappings and dependencies. An edge A → B means A depends on B.
2. Create a candidate with base and target Git commit identifiers. Paste the output below, upload a NUL-delimited name-status file, or use a supported Git text patch.
3. Inspect each mapped path, each potentially affected component, and its shortest dependency path. Correct unmapped paths in the component registry, then reanalyze.
4. Open **Evidence**. Upload Vitest JSON to a generated test requirement. Record manual checks and a rollback procedure. Every submission carries the target commit, revision and fingerprint.
5. Inspect **Policies**, mark the candidate ready and export the report. A release can be recorded only after an explicit ready transition.
6. Before recording a release, change its target commit. Inspect the earlier evidence and submit fresh results. The server reevaluates all mandatory checks at the time of transition.

```shell
git diff --name-status --no-renames BASE TARGET
git diff --name-status --no-renames -z --output=changes.bin BASE TARGET
npm test -- --reporter=json --outputFile=.local/vitest.json
```

The server evaluates declared test results and recorded context. The uploader is responsible for selecting a relevant suite and declaring its actual commit. [Supported Git input](examples/git-changes/README.md)

### How it works

| Layer | Implementation |
| --- | --- |
| Browser | React, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, React Flow, Recharts, Lucide and Motion. The dashboard reads persisted activity. |
| API | Node.js and Express with Zod, Helmet, rate limiting, Pino and JWT sessions in HTTP-only cookies. Production serves the compiled client from the API origin. |
| Storage | Mongoose and MongoDB. Users own projects. Components and candidates reference projects. Evidence references candidates. Superseded snapshots are kept as revision records. |
| Algorithms | Longest directory-boundary matching, reverse-adjacency multi-source BFS, deterministic requirement generation, canonical SHA-256 fingerprints and explicit policy rows. |
| Consistency | A per-project write inside a transaction serializes configuration, evidence and release mutations. Each candidate mutation must match its current serial. |
| Verification | Vitest unit/API/UI tests, Supertest with an isolated real replica set, a Playwright browser workflow, ESLint and a Vite production build. |

The traversal visits each vertex and edge once. Materializing full representative paths adds output-dependent work. Evidence must match both revision and fingerprint. Reverting a change to an older context cannot revive its old approval. A failed latest report blocks its requirement. Skipped, pending, todo and zero-execution results cannot satisfy mandatory automated verification.

### Evidence from this repository

ReleaseProof imported the real change set between 96df73f and c25fb60, then accepted the 26-test report for that target. Updating the candidate to 604a54b and importing its change set made all five earlier evidence items stale. After importing the 36-test report and recording current review and rollback evidence, the candidate reached **Ready for review** again. [Case study and exported evidence](docs/self-verification/README.md)

![ReleaseProof showing the prior revision's evidence and blocked policy checks](docs/screenshots/stale-evidence.png)

### Commands

| Command | Purpose |
| --- | --- |
| npm run dev | Start persistent local MongoDB (unless MONGODB_URI is set), Express and Vite. |
| npm run lint | Run ESLint over application and test code. |
| npm test | Run engines, Express/MongoDB integration and React tests using an isolated database. |
| npm run build | Generate client/dist. |
| npm run test:browser | Exercise the compiled app in headless Chrome against a temporary database. Run the build first. Uses locally installed Windows Chrome, CHROME_PATH or Playwright Chromium. |
| npm run self-verify | Replay the recorded two-revision study in a new isolated database, checking real local Git history. Writes reports under .local/self-verification. |
| npm start | Serve the built SPA and versioned API with the configured database and secret. |

On a machine without a Chrome binary set CHROME_PATH or run npx playwright install chromium for the browser test.

### Repository guide

- **client/src** holds the authenticated workspace, editors, graph, dashboard and evidence/report views.
- **server/src/engines** holds independently tested import, mapping, graph, evidence and policy logic.
- **server/src/services** owns transactions, snapshot replacement, candidate transitions and synthetic seeding.
- **server/tests**, **client/tests** and **scripts/browser-smoke.js** cover backend and frontend workflows.
- **examples**, **docs/screenshots** and **docs/self-verification** contain runnable inputs, real UI captures and recorded outputs.

### Deployment

For a Node web service such as Render, use the repository root, Node 22.13+ on the 22 line, build command **npm ci --include=dev && npm run build**, start command **npm start**, and health-check path **/api/v1/ready**. Configure NODE_ENV=production, PUBLIC_ORIGIN as the exact externally visible HTTPS origin without a trailing slash, MONGODB_URI for an authenticated replica set and a random JWT_SECRET. Use the host-provided PORT. Restrict Atlas network access to your hosting environment and grant the database user only the required application permissions. Verify the SPA, sign-in cookie, API and readiness response over HTTPS after deployment. [Render Node service setup](https://render.com/docs/deploy-node-express-app) · [Atlas connection prerequisites](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)

### Assessment and documentation

- [Architecture and data relationships](docs/ARCHITECTURE.md) · [API reference](docs/API.md) · [Engineering decisions](docs/DECISIONS.md)
- [Executed tests and debugging](docs/TESTING.md) · [Security boundaries](docs/SECURITY.md) · [Interview guide](docs/INTERVIEW-GUIDE.md)
- [90-second demo script](docs/DEMO.md) · [Application screenshots](docs/screenshots) · [Development progress](docs/PROGRESS.md)
- [Code0 experience](docs/CODE0-EXPERIENCE.md) · [Assessment checklist](docs/SUBMISSION-CHECKLIST.md)

### Code0 development experience

Codex implemented and tested ReleaseProof. Ritik directed five read-only reviews using the Frigga Cloud Code0 VS Code extension and supplied his own explanations for Activities 1–4. The records include the actual prompts and replies, source checks, corrections, and outcomes.

| Activity | Outcome |
| --- | --- |
| [1. Architecture](docs/code0-evidence/01-architecture.md) | Traced a Git change import and verified when serial, revision and evidence freshness change. |
| [2. API and MongoDB](docs/code0-evidence/02-api-mongodb.md) | Corrected the validation order and verified that an invalid candidate rolls back the project lock increment. |
| [3. Dependency graph](docs/code0-evidence/03-graph.md) | Verified breadth-first traversal and corrected a proposed assertion for a cyclic graph. |
| [4. Debugging](docs/code0-evidence/04-debugging.md) | Compared the old directory-order bug with the fix and verified the regression test. |
| [5. Testing and release review](docs/code0-evidence/05-review.md) | Verified stale-evidence rejection and checked the serial and commit guards independently. |

GitHub Actions passed installation, lint, 36 tests, the production build and the Chromium workflow. [Passing run](https://github.com/codewith-raj/ReleaseProof/actions/runs/48861528789)

**Current limitations.** Verification is single-owner. Project-level configuration changes invalidate all active analyses conservatively. Imports support a bounded Git subset and Vitest JSON. The dashboard shows recent recorded decisions and activity. Full historical analytics, signed CI provenance, team roles and more report formats are potential extensions. The application currently runs locally.
