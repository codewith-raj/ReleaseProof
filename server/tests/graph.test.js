import { it, expect } from 'vitest';
import { impact } from '../src/engines/graph.js';
const graph = [
  ['A', ['D']],
  ['B', ['A']],
  ['C', ['A', 'absent']],
  ['D', ['B', 'C']],
  ['E', []],
].map(([id, dependencies]) => ({ id, name: id, dependencies }));
it('terminates on a diamond with a cycle and finds shortest impact paths', () => {
  const nodes = impact(graph, ['A']);
  expect(nodes.map((n) => n.distance)).toEqual([0, 1, 1, 2, null]);
  expect(nodes[3].path).toEqual(['A', 'B', 'D']);
});
it('initializes every changed source and ignores unknown sources', () => {
  expect(
    impact(graph, ['A', 'D', 'A', 'missing']).map((n) => n.distance),
  ).toEqual([0, 1, 1, 0, null]);
  expect(impact([], [])).toEqual([]);
});
