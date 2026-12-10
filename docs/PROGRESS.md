# Development progress

## Foundation
Started from an empty directory on Windows PowerShell. Node 22.13.1, npm 10.9.2, Git 2.47.1 and MongoDB Server 8.0 are available. No database URL or JWT secret was present in the process environment. Initialized a local main branch. Node satisfies Vite 7's engine range. Dependency lock and execution checks follow.

Interview focus: React sends same-origin requests to Express. MongoDB stores the release context and evidence separately. Suggested foundation commit: chore: establish MERN workspace.

## Identity, analysis and policies
Implemented models, validation, auth, project locks, component registry and revision history in server/src. Pure engines parse real text/NUL Git records, map directories, traverse dependencies, generate requirements, ingest Vitest and evaluate policy. Added isolated tests in server/tests, example reporter output in examples/test-reports and local database tooling in scripts.

Ran npm install --engine-strict, npm test with the JSON reporter for graph tests, and npm test. All 26 backend tests passed on MongoDB 8.0.11. The real reporter fixture retains results with its machine-specific suite path shortened. Suggested commit: feat: verify release candidates with project-scoped MongoDB transactions.

Interview focus: a project document write inside a transaction serializes configuration and release mutations. A submitted serial protects against old browser state. The fingerprint and revision protect against reusing prior evidence, including after reverting to a previously seen context.
