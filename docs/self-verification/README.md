# ReleaseProof verifying ReleaseProof

On 11 December 2026 (IST), a local verification run registered a ReleaseProof project, its architectural components, a real Git comparison and actual test results through the authenticated Express API. The run used a fresh MongoDB replica set. The script uses a temporary account. The saved reports and Git history allow independent replay.

| Recorded observation | First target | Second target, before fresh evidence | Second target, after fresh evidence |
| --- | --- | --- | --- |
| Target | c25fb60 | 604a54b | 604a54b |
| Candidate revision | 1 | 2 | 2 |
| Files changed from 96df73f | 23 | 47 | 47 |
| Test report for this target | 26 passing | Missing | 36 passing |
| Historical evidence items | 0 | 5 | 5 |
| Decision | Ready for review | Blocked | Ready for review |

Both targets represent implementation work. The first contains the backend and its tests. The second adds the React workspace, integration checks, updated dependencies and the bounded patch parser. The component registry was expanded to include React before evaluating the second target. The study demonstrates the combined change in target, changed files and registry. Unit and integration tests isolate the target-only and configuration-only cases.

### Inspect the evidence

- [Exact commits](commits.json), [registered component mappings](project-architecture.json)
- [First changed files](first-changed-files.txt), [first actual Vitest report](first-vitest.json), [initial policy decision](first-readiness.json)
- [Second changed files](second-changed-files.txt), [decision with stale evidence](stale-readiness.json)
- [Fresh Vitest report](second-vitest.json), [final readiness report](release-readiness-report.json)

The reporter ran against each checked-in implementation. Only the machine-specific prefixes of suite file names were shortened before ingestion. Counts and outcomes were retained. The same repository-wide suite was associated explicitly with each applicable automated requirement. The application has no mechanism to prove component-specific coverage. The rollback text records a proposed procedure. The React review is self-reported by Codex and is separate from Code0 evidence.

Run npm run self-verify from a checkout containing the listed commits. The script derives name-status input with Git, imports the saved reports, checks the stale transition and writes new outputs under .local/self-verification. Record IDs, timestamps and fingerprints will differ in a fresh project because fingerprints include project and component IDs. Expected decisions and test counts remain the same.
