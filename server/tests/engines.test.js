import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { importChanges, repoPath, mapFiles } from '../src/engines/changes.js';
import { analyze } from '../src/engines/context.js';
import { ingestReport } from '../src/engines/evidence.js';
import { evaluate } from '../src/engines/policy.js';
const c = {
  id: 'a',
  name: 'API',
  directories: ['src'],
  dependencies: [],
  criticality: 'high',
  category: 'api',
  review: false,
};
const project = { _id: 'p', configurationVersion: 1 };
const release = {
  baseCommit: 'aa00000',
  targetCommit: 'bb00000',
  changeType: 'api_change',
  changedFiles: importChanges('M\tsrc/a\nA\tsrc/b'),
};
const fixture = JSON.parse(
  readFileSync(
    new URL('../../examples/test-reports/graph-vitest.json', import.meta.url),
  ),
);
describe('Git records', () => {
  it('imports binary A/M/D and preserves spaces', () => {
    expect(
      importChanges('M\0src/a b\0A\0src/new\0D\0src/old\0M\0src/a b\0'),
    ).toEqual([
      { path: 'src/a b', status: 'modified' },
      { path: 'src/new', status: 'added' },
      { path: 'src/old', status: 'deleted' },
    ]);
  });
  it.each([
    'R100\ta\tb',
    'M\0a',
    'M\t../x',
    'A /abs',
    'A C:\\path',
    'A x\nD x',
    'A\tx\n'.repeat(501),
    '',
    'M ' + 'x'.repeat(262144),
  ])('rejects invalid or oversized records %#', (raw) =>
    expect(() => importChanges(raw)).toThrow(),
  );
  it('normalizes directory separators and a leading dot', () =>
    expect(repoPath('./src\\api/', true)).toBe('src/api'));
  it('selects longest boundary-aware match and reports ambiguity', () => {
    const d = { ...c, id: 'b', directories: ['src/auth'] };
    const files = importChanges(
      'A src/auth\nM src/auth/t.js\nM src/auth-old/x\nA tests/x',
    );
    expect(mapFiles(files, [c, d]).map((f) => f.componentId)).toEqual([
      'b',
      'a',
      'b',
      null,
    ]);
    expect(mapFiles(files, [d, { ...d, id: 'z' }])[0].reason).toContain(
      'Ambiguous',
    );
  });
});
describe('candidate context', () => {
  const snapshot = analyze(project, release, [c]);
  const r = { ...release, revision: 1, snapshot };
  it('normalizes order, ignores titles, captures graph, commit and verification changes', () => {
    const hash = (rel, comp) => analyze(project, rel, comp).fingerprint;
    expect(
      hash(
        {
          ...release,
          title: 'Changed',
          changedFiles: [...release.changedFiles].reverse(),
        },
        [{ ...c, name: 'New label' }],
      ),
    ).toBe(snapshot.fingerprint);
    for (const [rel, comp] of [
      [{ ...release, targetCommit: 'eeeeeee' }, [c]],
      [release, [{ ...c, review: true }]],
      [release, [{ ...c, directories: ['other'] }]],
      [release, [{ ...c, dependencies: ['b'] }]],
    ])
      expect(hash(rel, comp)).not.toBe(snapshot.fingerprint);
  });
  it('derives stable requirements, readiness, stale and missing states', () => {
    const items = snapshot.requirements.map((q) => ({
      revision: 1,
      fingerprint: snapshot.fingerprint,
      requirementId: q.id,
      summary: { passed: true },
    }));
    expect(evaluate(r, project, items).decision).toBe('Ready for review');
    expect(
      evaluate({ ...r, revision: 2 }, project, items).rows.at(-1).status,
    ).toBe('stale');
    expect(evaluate(r, project, []).rows.at(-1).status).toBe('missing');
    expect(
      evaluate(r, { ...project, configurationVersion: 2 }, items).decision,
    ).toBe('Requires reanalysis');
  });
});
describe('Vitest ingestion', () => {
  it('reads the genuine runner fixture', () =>
    expect(ingestReport(JSON.stringify(fixture))).toMatchObject({
      passed: true,
      totalTests: 2,
    }));
  it.each([
    'nonsense',
    '{}',
    JSON.stringify({ ...fixture, numPassedTests: 99 }),
    JSON.stringify({ ...fixture, numFailedTestSuites: 2 }),
  ])('rejects invalid report %#', (raw) =>
    expect(() => ingestReport(raw)).toThrow(),
  );
  it('blocks empty, failing and skipped-only reports', () => {
    const check = (r) =>
      expect(ingestReport(JSON.stringify(r)).passed).toBe(false);
    check({ ...fixture, numTotalTests: 0, numPassedTests: 0, testResults: [] });
    for (const status of ['failed', 'pending']) {
      const r = structuredClone(fixture);
      r.success = status !== 'failed';
      r.numPassedTests = 0;
      r[status === 'failed' ? 'numFailedTests' : 'numPendingTests'] = 2;
      r.testResults[0].status = status;
      for (const a of r.testResults[0].assertionResults) a.status = status;
      check(r);
    }
  });
});
