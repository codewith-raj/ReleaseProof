# Verification and observed defects

### Executed locally

| Check | Observed result |
| --- | --- |
| npm install --engine-strict | Initial dependency installation completed on Node 22.13.1. The npm 10 resolver later failed internally during a major dev-tool upgrade. npm 11 completed the upgrade and produced the checked-in lockfile. |
| npm test at c25fb60 | 26 passing backend tests. Real report saved under docs/self-verification. |
| npm test at 604a54b | 36 passing tests across 5 files. Includes Git input, patch digests, graph, evidence, policies, API transactions, production cookie flags, CSRF and React interactions. |
| npm run lint | Exit 0. |
| npm run build | Vite built client/dist. Graph, chart, release and authentication chunks load separately. Rollup removed two misplaced purity annotations in the Zod dependency. |
| npm run test:browser | Passed in installed Chrome using the compiled client served by Express and an ephemeral real MongoDB replica set. |
| npm audit and npm audit --omit=dev | After dependency updates, the full audit reported zero known vulnerabilities. The production audit had separately returned zero after the Mongoose upgrade. Registry results are time-specific. |
| Node self-verification script with two actual commit IDs and reporter files | 26 passing tests on the first target, five stale evidence items after the change, 36 passing tests on the second target. Final decision ready for review. |
| npm run dev and GET /api/v1/ready through Vite | Windows host returned database connected. The persistent development replica set also answered a direct MongoDB ping after restart. |

### What the browser exercised

Registered an isolated account, created a project, registered a provider and consumer, created a release, imported changes, inspected impact, confirmed blocked approval, attached two real report files and a manual rollback procedure, marked ready, edited the target commit, checked stale evidence, supplied fresh evidence, downloaded JSON and recorded a release. Then loaded the labeled demo, inspected the registry and graph and verified the 390-pixel mobile layout and navigation. The script asserted zero uncaught page errors. Screenshots came from these actual interactions.

### Actual debugging

- An integration regression showed that reordering an unchanged set of directory mappings advanced the project configuration from 3 to 4. A normalized comparison in services/project.js fixed false invalidation. The API regression creates its own ready candidate, then checks that reordered mappings preserve the configuration version, fingerprint, policy decision and current evidence.
- The first Chrome test used “report” instead of the accessible button label “Readiness report.” The workflow reached the second evidence submission before the selector timed out. Correcting the selector let the complete workflow pass.
- The initial dependency audit flagged the transitive MongoDB driver. Mongoose 9.13.4 resolved the production finding. Upgrading Vitest and the local MongoDB harness cleared the remaining development findings. Engine and integration tests were rerun.
- The first host restart of the development service failed to select a MongoDB server within eight seconds. The launcher was retried with a 30-second selection window. The host readiness probe succeeded. Startup logs include the error class/code and omit credentials.

### Reproduction

Run npm ci --include=dev, npm run lint, npm test, npm run build and npm run test:browser. npm run self-verify replays the saved repository study. Set CAPTURE_SCREENS=1 before the browser test to capture screenshots. Test databases have independent ports and temporary data directories. Test entry points do not read a production MONGODB_URI.

### Clean-clone result

Cloned local submission commit 5972e51 into an independent Windows temporary directory outside the project. With Node 22.13.1 and npm 10.9.2, npm ci --include=dev --engine-strict installed 606 packages. Lint passed, 36 tests passed in five files, Vite built the production client, Chrome completed the full workflow and npm run self-verify reproduced the ready → blocked → ready sequence. The clone's final git status was clean. npm emitted deprecation notices for ESLint 9 and the transitive whatwg-encoding package.

A separate local production-mode startup probe verified process health, database readiness, SPA deep links, static assets, missing-asset 404s, private-API authentication and Secure cookie issuance. The seed CLI was invoked twice against the same isolated registered account and left exactly one synthetic project. The documentation check resolved all 24 local links and image references.

### Remaining verification boundaries

Hosted GitHub Actions passed installation, lint, all 36 tests, the build and the Chromium workflow. [Passing run](https://github.com/codewith-raj/ReleaseProof/actions/runs/48861528789)

The deployed Atlas connection, public HTTPS operation, screen-reader behavior and production load limits remain unverified. The current automated workflow covers Chromium. Real-device, Firefox and Safari checks have not been performed.
