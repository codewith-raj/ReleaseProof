# Security and trust

Registration normalizes email, enforces a unique database index and uses bcrypt with cost 12. Passwords must contain at least 10 characters and fit bcrypt's 72-byte input limit. Password hashes are excluded from normal queries. The JWT uses HS256, checks issuer and expiry and resides in an HTTP-only SameSite=Strict cookie. Production requires a secure HTTPS origin and sets Secure.

All API mutations require JSON and the X-ReleaseProof header. Browser requests carrying Origin must match the configured public origin exactly. The API sends no cross-origin access grants. Browser forms cannot set the custom header, and foreign JavaScript must pass a preflight. Logout clears the cookie. A stolen token can remain valid until expiry. There is no per-device session revocation or password-reset workflow.

Routes validate IDs and explicit Zod schemas. All project queries scope by owner. Writes lock the project within a MongoDB transaction. The candidate serial guards against stale browser submissions. Archived project data is hidden from normal routes. API errors omit infrastructure details. Pino records safe error categories and redacts common secret fields. Helmet applies headers, authentication is rate limited and the outer API has a request limit per process.

Git input is data. The server never clones a repository, follows user URLs, executes Git hooks or invokes a shell. Import code normalizes metadata in memory and discards raw patch bodies. The CLI self-verification and local setup scripts are developer tools. Evidence reports are parsed as JSON, limited to 512 KiB, and normalized. Git payloads are limited to 256 KiB and 500 files. The HTTP body limit is 1 MiB. React escapes user text. The export is JSON.

### Limits

The uploader controls the declared commit and the report. A matching hash detects a changed recorded context. It cannot authenticate a source repository, demonstrate test provenance, verify semantic test coverage or certify safe deployment. Manual approvals and rollback notes remain self-reported.

Use TLS, a strong random JWT_SECRET, a dedicated least-privilege database account, restricted network access and backups in production. Development MongoDB binds to loopback. This MVP targets a trusted small team; shared-network/public signup requires capacity planning, abuse controls and operational monitoring. Per-process limits group traffic behind an unconfigured reverse proxy. Configure a trusted proxy topology before scaling. No external penetration test or hosted infrastructure assessment has been performed.
