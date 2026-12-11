# 90-second demonstration

## Interview walkthrough

Open a ready candidate before the call. Keep the policy view, the two recorded revision results, and the Activity 4 review open so the demonstration fits the time. Use the notes below to practice in your own words. [Recorded case study](self-verification/README.md) · [Code0 debugging review](code0-evidence/04-debugging.md)

| Time | Show | Speaking notes |
| --- | --- | --- |
| 0–15 s | Ready candidate and target commit | “ReleaseProof answers a question that a passing test alone cannot answer. Does this evidence still apply to the release we’re about to approve?” |
| 15–35 s | Changed file and dependency graph | “The app matches each Git path to its most specific directory rule. It then walks from changed providers to their consumers using breadth-first search, so I can show the shortest reason another component is affected.” |
| 35–60 s | Older evidence and the blocked policy | “Changing the target creates a new revision. The server keeps the previous snapshot for history and checks both revision and fingerprint before accepting evidence. The old report still exists, but this candidate needs fresh evidence.” |
| 60–80 s | Fresh evidence and ready decision | “Once I attach current evidence, the policy passes again. When two updates use the same candidate serial, the MongoDB transaction and serial check let one succeed. The other returns 409.” |
| 80–90 s | Reorder regression | “I checked Code0’s debugging explanation against Git history. The regression now shows that reordering the same directories preserves both the policy decision and evidence freshness.” |

If asked about trust, explain that the submitter declares the report’s commit. The fingerprint ties the report to the candidate’s recorded context. Authenticating the CI system that produced the report would require additional provenance.

## Full demo sequence

| Time | Show | Say or demonstrate |
| --- | --- | --- |
| 0–15 s | Release overview | “A test can pass and still describe yesterday's candidate.” Identify one blocker and one ready release. Orbit Commerce is explicitly synthetic. |
| 15–30 s | Component registry and graph | Open directory mappings and dependencies. Explain the edge from a consumer to a provider. |
| 30–45 s | A prepared ReleaseProof candidate | Import the checked-in changed-files comparison from docs/self-verification. Show a file, its mapping rule and its owning component. |
| 45–60 s | Analysis and evidence | Follow a downstream path. Open a generated test requirement and submit the matching saved Vitest JSON with the actual target commit. |
| 60–75 s | Release policies and report | Point to the requirement, evidence revision and decision. Show the JSON download. State that the submitter declares the commit association. |
| 75–90 s | Edit candidate | Change to the second recorded target, import the second comparison and show the historical evidence banner. Open a fresh report after re-verification. |

Prepare accounts and mappings before recording. Use docs/self-verification for the complete recorded example and screenshots for a shorter walkthrough. For a longer demonstration, trace the transaction and BFS implementation, run npm test, then show a genuine Code0 interaction and your independent verification.
