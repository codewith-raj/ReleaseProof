# Activity 5 · Pre-submission review

On 12 December 2026, Codex submitted the pre-submission prompt at Ritik’s request through CodeZero Chat in VS Code (OpenRouter, Auto free). CodeZero traced freshness checks, ownership and concurrent status changes. [Prompt and actual reply](05-transcript.md) · [VS Code screenshot](05-codezero-chat.png)

At application commit `7b1feb5`, all 36 tests passed, ESLint passed and the production build succeeded. Rollup reported annotation warnings in Zod. The API test exercises two ready requests sharing one serial and checks for HTTP 200 and 409. It also checks that another owner cannot read the release report. [API tests](../../server/tests/api.test.js)

Codex ran the policy engine with a passing report at the current revision and an old fingerprint. It returned **Blocked** with stale evidence. With the current fingerprint it returned **Ready for review**. The release transition additionally requires an explicit ready status before release. [Policy](../../server/src/engines/policy.js) · [Transitions](../../server/src/services/release.js)

**Review decision.** Accept CodeZero’s suggested old-target check with one refinement. A stale serial fails before evidence validation, so one rejection cannot demonstrate both guards. Direct calls confirmed a stale serial yields 409 CONFLICT and a current serial with the old commit independently yields 409 for a commit mismatch. The target change makes earlier evidence stale. The rejected request leaves it untouched.

**Ritik’s observation** is pending.
