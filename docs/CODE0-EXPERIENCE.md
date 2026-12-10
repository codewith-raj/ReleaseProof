# Code0 development evidence

**Status: Pending user action. Recorded Code0 activities: 0.** Codex implemented and tested this repository. Each entry below is a proposed activity for Ritik to run inside the frigga.code0 VS Code extension. Complete three to five with the actual interaction, an independent check and an outcome before submission. An installed extension alone provides no activity evidence.

| When to run | Suggested Code0 interaction | Independent check |
| --- | --- | --- |
| After scaffolding, available now | Trace the client, API, services, engines and MongoDB models. Identify a coupling worth reviewing. | Follow the imports in client/src/main.jsx and server/src/app.js. Compare the result with ARCHITECTURE.md. |
| After project and release APIs, available now | Trace candidate creation and explain precisely where ownership and the database session are enforced. | Inspect scope(), projectWork() and createRelease(). Run npm test -- server/tests/api.test.js. |
| After the graph engine, available now | Trace multi-source BFS for a diamond with a cycle. Explain distance and predecessor selection. | Draw A → B → C and its reverse, then run npm test -- server/tests/graph.test.js. |
| During debugging, available now | Compare the directory-rule comparison in c25fb60 with the regression in server/tests/api.test.js. Explain why reordering equivalent paths invalidated evidence and review the fix. | Inspect git show c25fb60:server/src/services/project.js. The actual failing assertion expected configuration version 3 and received 4. Check the current regression. Record your own observation. |
| Before submission | Review whether an outdated evidence item or a concurrent approval can satisfy the current policy. Identify a gap in coverage. | Run npm test, npm run lint and npm run build. Check each recommendation against the code and the policy tests. |

### Record each completed activity

Copy this table once per actual activity, replace the pending fields, and link any sanitized screenshot under docs/code0-evidence/ or relevant commit. Record the exact feature you used even if it differs from the suggestion.

| Field | Actual observation |
| --- | --- |
| Activity and date | Pending |
| Objective | Pending |
| Code0 feature and exact prompt or interaction | Pending |
| Relevant files | Pending |
| Code0 contribution | Pending |
| Independent inspection and verification commands | Pending |
| Suggestions accepted or rejected and why | Pending |
| Actual result | Pending |
| Screenshot or commit evidence | Pending |
| What I learned | Pending |

If account setup, organization access or indexing prevents a session, record the specific screen or error and date. Keep credentials and private repository names out of screenshots. [Official extension listing and setup](https://marketplace.visualstudio.com/items?itemName=frigga.code0)
