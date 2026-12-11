# Activity 5 · CodeZero transcript

## Prompt

Activity 5 — Pre-submission review. Read the ReleaseProof release policy, transaction guards and existing tests. Explain how stale evidence and concurrent status changes are handled, cite one authorization boundary, and suggest one focused verification case. Read-only review, under 180 words.

## Reply

Stale evidence: evidence is accepted only when its revision equals the candidate's current revision **and** its fingerprint equals the snapshot fingerprint (policy.js:47–51). Evidence from an earlier context is marked 'stale'; absent evidence is 'missing'; failed/skipped/pending/todo reports never pass (evidence.js:61–87). Changing the target commit or directory mappings bumps revision/configurationVersion, invalidating old evidence, and reverting to an older context cannot revive old approval.

Concurrent status changes: mutations run in MongoDB sessions (transactions) and increment r.serial (release.js:32, 212). guardRelease rejects any request whose serial no longer matches with 409 CONFLICT, and released/cancelled candidates are read-only (release.js:16–27). transition re-evaluates policy at request time and requires 'Ready for review' before releasing (release.js:138–156). Two same-serial status patches yield one 200 and one 409 (api.test.js:182–188).

Authorization boundary: users cannot access another user's projects or releases — bob gets 404 on alice's project/release routes because resources are owner-scoped (api.test.js:72, 108, 116).

Suggested verification case: submit evidence for target A, change the target to B, then resubmit identical evidence with the old serial — expect 409 'Candidate changed' with all evidence flagged stale, since addEvidence also requires commitSha to equal the current target (release.js:91–95).
