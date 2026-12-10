# API reference

All paths begin at /api/v1. All mutation bodies are application/json and require X-ReleaseProof: workspace. Use credentials on browser requests. Authentication sets the rp_session cookie. Success returns { "success": true, "data": ... }. Errors return { "success": false, "error": { "code": "...", "message": "..." } }.

| Method | Route | Body or result |
| --- | --- | --- |
| GET | /health, /ready | Process liveness or MongoDB readiness. Readiness returns 503 if disconnected. Public. |
| POST | /auth/register | name, email, password. Returns public user and cookie, 201. |
| POST | /auth/login, /auth/logout | Login takes email and password. Logout takes an empty object. |
| GET, PATCH | /auth/me | Current authenticated user. PATCH accepts name. |
| GET, POST | /projects | Page-number pagination, 50 per page with ?page=1. POST accepts name, description, repositoryUrl, defaultBranch. |
| GET, PATCH, DELETE | /projects/:p | Read, replace editable metadata or archive. |
| POST | /demo | Create an account-owned, labeled synthetic project with five candidate scenarios. |
| GET, POST | /projects/:p/components | List active components or add one. |
| PATCH, DELETE | /projects/:p/components/:c | Replace component configuration or archive. |
| GET | /projects/:p/dashboard | Component registry, release list with decisions, test count and verification activity. |
| POST | /projects/:p/releases | title, version, baseCommit, targetCommit, changeType, optional description. |
| GET, PATCH | /projects/:p/releases/:r | Full workspace detail or edit candidate metadata. |
| POST | …/:r/import | serial and raw Git text (NULs can be JSON-escaped). Parses, analyzes and saves atomically. |
| POST | …/:r/reanalyze | serial. Rebuild snapshot using current project configuration. |
| POST | …/:r/evidence/test-report | serial, requirementId, commitSha, raw (JSON report string), optional filename. |
| POST | …/:r/evidence/manual | Same association fields and a 20–3,000 character note in raw. |
| PATCH | …/:r/status | serial and status of ready, released or cancelled. |
| GET | …/:r/report, …/:r/history | Current full report or previous revision snapshots. |

### Examples

Create a component after registering a project.

```json
{"name":"Authentication","category":"api","criticality":"high","directories":["server/src/auth"],"dependencies":[],"review":true}
```

Import a Git comparison. The serial starts at zero and increments on every accepted candidate mutation.

```json
{"serial":0,"raw":"M\tserver/src/auth/session.js\n"}
```

The returned candidate includes revision, serial, status, snapshot, changedFiles and targetCommit. GET on the candidate returns project, release, evidence, policy, rollbackPlan, changedFileSummary, impactSummary, blockingReasons, trust and generatedAt. The nested policy rows expose id, title, status, reason, action, blocking and requirementId. The report endpoint reads these from the same transaction snapshot.

An old tab receives HTTP 409, for example:

```json
{"success":false,"error":{"code":"CONFLICT","message":"Candidate changed. Refresh and review the current revision."}}
```

Validation errors return 400, invalid business inputs 422, missing authentication 401, CSRF denial 403 and unavailable owner-scoped records 404. Lifecycle conflicts and duplicate registrations return 409, oversized inputs 413, unsupported content types 415 and rate limits 429. All project, release, history and evidence access requires an authenticated owner. Paths in this API use nested project IDs so the ownership boundary is explicit.
