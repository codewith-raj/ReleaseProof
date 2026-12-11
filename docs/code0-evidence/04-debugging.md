# Activity 4 · Debugging false evidence invalidation

On 11 December 2026, at Ritik’s request, Codex used the Code-Zero agent in VS Code with OpenRouter and Auto (free) to review a historical bug. CodeZero identified the comparison in `saveComponent` and the version assertion that guards the fix. [Exact prompt and reply](04-transcript.md) · [Chat screenshot](04-codezero-chat.png)

**Historical failure.** The progress log records a project configuration version changing from 3 to 4 on a reorder. At `c25fb60`, `saveComponent` serialized the arrays in their supplied order, so equivalent directory lists compared unequal. The actual reorder was `['src', 'lib']` to `['lib', 'src']`. CodeZero’s first example started with only `['src']`, which adds a mapping and should advance the version. [Recorded failure](../PROGRESS.md) · [Test fixture](../../server/tests/api.test.js)

**Verified fix.** The change visible in `git diff c25fb60 604a54b -- server/src/services/project.js` compares array elements as sorted strings. Both directory lists now compare equal. Adding a directory still changes the comparison. For an existing component, `saveComponent` increments the configuration version when an analysis field differs. A spurious increment could make an active candidate require reanalysis. CodeZero also overstated the role of configuration version: `details` checks evidence revision and fingerprint as additional reasons for staleness. [Component service](../../server/src/services/project.js) · [Release policy](../../server/src/engines/policy.js) · [Evidence details](../../server/src/services/release.js)

**Current test result.** At `7b1feb5`, `npm.cmd test -- server/tests/api.test.js --reporter=verbose` passed all 7 tests in 8.86 seconds. The reorder case checks HTTP 200 for the edit, reads the project again, and asserts that `configurationVersion` equals its value before the edit. As CodeZero observed, that test does not fetch the release to assert its policy decision or individual evidence flags. The historical 3-to-4 result comes from the project log. This run exercised the fixed code.

**Ritik’s observation**

> Swapping the order keeps the same directory mappings. The test reads back the project's configurationVersion and checks it equals the value before the edit.
