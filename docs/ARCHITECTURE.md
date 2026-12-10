# Architecture

```mermaid
flowchart LR
  UI[React workspace] -->|JSON + HTTP-only session cookie| API[Express /api/v1]
  API --> Owner[Owner-scoped project transaction]
  Owner --> Service[Registry and candidate services]
  Service --> Engine[Pure analysis and policy engines]
  Service --> DB[(MongoDB replica set)]
  Engine --> Service
```

React Router gives every project, candidate and workspace section a URL. TanStack Query caches authenticated reads and invalidates them after writes. React Flow reads persisted dependency IDs. Its adjacent text view exposes the same relationships. Heavy graph and chart modules load on demand.

Express serves compiled static assets and API requests on one production origin. Vite proxies API requests during development. Authentication validates a signed eight-hour JWT from an HTTP-only cookie. Each project read binds the project ID to its owner. Each subsequent component, release and evidence query binds to that project.

```mermaid
erDiagram
 USER ||--o{ PROJECT : owns
 PROJECT ||--o{ COMPONENT : configures
 PROJECT ||--o{ RELEASE : tracks
 RELEASE ||--o{ EVIDENCE : receives
 RELEASE ||--o{ REVISION : preserves
 COMPONENT }o--o{ COMPONENT : depends_on
```

Release embeds the current bounded snapshot and the most recent 50 activity entries. Revisions preserve superseded snapshots. Evidence stores an immutable normalized summary, digest, revision, fingerprint, declared commit, submitter and timestamp. The newest serial for a requirement at the current revision determines its result. A later failing report supersedes an earlier pass. Released and cancelled candidates freeze their decision. Archiving a component removes live references in the same transaction and leaves historical snapshots accessible.

### Import to decision

1. Normalize Git name-status metadata or validate a supported text patch. Keep repository-relative paths and change kinds. Store only the digest of a patch and its normalized metadata.
2. Pick the longest directory-boundary match for each path. Unmapped or ambiguous ownership blocks approval. Registry writes reject duplicate mappings between active components.
3. Build a reverse adjacency list and run multi-source BFS from changed components. Visit each vertex once, record depth and predecessor, then reconstruct one representative path. Traversal costs O(V + E). Full path output costs the sum of returned path lengths. The bounded mapping scan costs O(files × directory rules) after rule sorting.
4. Generate deterministic requirements from component ID, impact, criticality, verification profile and change type. Rollback documentation applies to every analyzed candidate.
5. Hash normalized, sorted context with SHA-256. Component names, timestamps and visual state are excluded. Effective configuration edits conservatively invalidate the project's open candidates. Reanalysis preserves the previous snapshot and starts a new revision when context changes.
6. Validate Vitest JSON summaries and per-assertion counts. Failed, skipped, todo, pending or zero-execution reports cannot pass. Manual evidence requires meaningful text and carries a self-reported label.
7. Reevaluate on the server. The client submits its observed serial. A shared project write in a snapshot transaction prevents write skew between configuration changes, evidence submissions and release approval.

A transaction may retry after a concurrent writer commits. The retry checks the candidate serial again and rejects a superseded request with 409. This choice requires a replica set. The local development launcher starts one on loopback.
