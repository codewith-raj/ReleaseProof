# Engineering decisions

| Context | Decision and reason | Alternative and trade-off |
| --- | --- | --- |
| Small team and deadline | Deploy one Express service and a compiled React client. Pure JS engines share one test runner. | Microservices would require network contracts and independent deployment. The monolith scales as one unit. |
| Release and evidence grow at different rates | Reference users, projects, components, candidates, revision history and evidence. Embed bounded analysis results inside a revision. | One large project document enables atomic writes but approaches MongoDB's document limit and duplicates reads. |
| Dependencies can contain cycles and multiple changed roots | Reverse edges and use a queue, visited distances and predecessors. | DFS reaches the same nodes but requires extra work to guarantee shortest distances. Returning one shortest path keeps output bounded. |
| Reviewers must explain decisions | Evaluate explicit mandatory policies. Show reason, related requirement and corrective action. | A heuristic score obscures which evidence is missing. |
| Old reports could validate changed candidates | Hash a canonical server-side context and require both revision and fingerprint. | Manual version labels are easy to forget. Conservative project-wide configuration invalidation may require extra checks. |
| Approval races with evidence or registry edits | Serialize project writes and compare the browser serial inside a snapshot transaction. | Independent conditional updates on release and project documents can admit write skew. Replica-set setup and per-project write contention are the cost. |
| Browser sessions and deployment | Use same-origin static hosting, HTTP-only cookies and custom-header CSRF checks. | Separate origins require additional cookie, preflight and CORS configuration. |
| Submitted code and reports are untrusted | Parse a bounded Git subset and structured Vitest metadata. Record provenance limitations explicitly. | Executing uploaded tests would require a hardened sandbox and much greater operational scope. |
