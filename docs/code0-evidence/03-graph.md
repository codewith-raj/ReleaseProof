# Activity 3 · Dependency graph traversal

On 11 December 2026, Codex submitted Ritik’s requested graph review in CodeZero Chat in the ReleaseProof VS Code workspace using OpenRouter, Auto (free), and the Code-Zero agent. The prompt asked CodeZero to trace the existing diamond with a cycle and propose a test assertion. [Exact prompt and reply](03-transcript.md) · [VS Code screenshot](03-codezero-chat.png)

## What the source and tests show

At `7b1feb5`, `impact` builds a list of consumers for each provider. All known changed components enter one FIFO queue at distance zero. When a consumer is first discovered, the engine records its distance and parent. The visited check preserves that parent and ends traversal around a cycle. [Engine](../../server/src/engines/graph.js)

With A changed, processing A enqueues B then C. B discovers D, C finds D already visited, and D finds A already visited. E has no path from A. CodeZero correctly identified the first-discovered parent as the tie-breaker. In a direct call with C before B in the component array, D’s path switched from A → B → D to A → C → D. Both paths had distance 2. In the release workflow, `analyze` sorts components by ID before calling `impact`. [Caller](../../server/src/engines/context.js)

| Changed inputs | Observed distances for A, B, C, D, E |
| --- | --- |
| A | 0, 1, 1, 2, null |
| A, D, A, missing | 0, 1, 1, 0, null |
| D | 1, 2, 2, 0, null |

**Review decision.** CodeZero proposed testing D as the only changed component, but predicted that B and C would be unreachable. Running the real engine showed D reaches A, then A reaches both B and C. Keep the proposed scenario and correct its expected result. E stays unaffected in these cases because it is isolated and was never seeded. The graph tests passed **2 of 2** with `npm.cmd test -- server/tests/graph.test.js --reporter=verbose`. The D-only and reordered-component runs were separate verification calls. [Test fixture](../../server/tests/graph.test.js)

**Ritik’s observation**

> BFS keeps the first parent that reaches D. Putting C before B makes C reach D first, but both paths take two steps.
