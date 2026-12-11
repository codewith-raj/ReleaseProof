# Activity 3 · CodeZero transcript

## Submitted prompt

Activity 3 — Dependency graph implementation. Read server/src/engines/graph.js and server/tests/graph.test.js in ReleaseProof. Using the existing diamond with a cycle, trace the queue and explain reverse edges, distances, the chosen path to D, and what changes with multiple changed sources. Explain which ordering breaks ties, which nodes remain unaffected, and one assertion worth adding. Read-only review, under 250 words.

## Reply as received

**Trace (changed = {A}):** queue=[A]; reverse edges (dep → its consumers): A→[B,C], B→[D], C→[D], D→[A]. BFS from A: B=1 (parent A), C=1 (parent A), D=2 (parent B — B discovered first, so B wins the tie over C). Cycle A→D→B→A is cut by the `depth.has` guard. Distances: A 0, B 1, C 1, D 2, E null (unaffected). Path to D = [A,B,D]. Unknown source "missing" is dropped (not in reverse map); duplicates deduped via `new Set`.

**Reverse edges:** forward deps are followed backwards, so BFS from changed sources walks consumers only. **Tie-break:** BFS insertion order — among B's and C's claims on D, B was enqueued first, so parent[D]=B; a shortest path via C would also exist but is not chosen.

**Multiple changed sources:** each seeds its own BFS; depths are min over sources, parents keep the first source to reach a node (queue order across seed sources).

**Unaffected:** E always (nothing depends on it); nodes only reachable from unknown/unchanged sources stay null.

**Assertion worth adding:** `impact(graph, ['D'])` — D is a source (depth 0), then A gets distance 1 via reverse edge D→A, and the cycle terminates; expected distances [1, null, null, 0, null] (A=1, B/C/E null, D=0). This pins reverse-edge direction and cycle handling with a different seed.
