import { policyVersion } from './context.js';
export const trust =
  'Test results and commit associations are supplied by the submitter. ReleaseProof checks their structure and recorded context. Source provenance and execution are unverified.';
export function evaluate(release, project, evidence) {
  const snapshot = release.snapshot;
  const rows = [];
  const add = (id, title, status, reason, action = '', requirementId = null) =>
    rows.push({
      id,
      title,
      status,
      blocking: status !== 'passed' && status !== 'not_applicable',
      reason,
      action,
      requirementId,
    });
  const outdated = Boolean(
    snapshot &&
    (snapshot.configurationVersion !== project.configurationVersion ||
      snapshot.policyVersion !== policyVersion),
  );
  add(
    'analysis',
    'Current analysis',
    !snapshot ? 'missing' : outdated ? 'stale' : 'passed',
    !snapshot
      ? 'No changed files analyzed'
      : outdated
        ? 'Project configuration or policy version changed'
        : 'Snapshot matches configuration',
    !snapshot ? 'Import Git changes' : outdated ? 'Reanalyze candidate' : '',
  );
  const unresolved = snapshot?.files.filter((f) => !f.componentId) ?? [];
  add(
    'mapping',
    'File ownership',
    !snapshot ? 'not_applicable' : unresolved.length ? 'failed' : 'passed',
    unresolved.length
      ? unresolved.length + ' files need directory mappings'
      : snapshot
        ? 'All paths mapped'
        : 'Awaiting import',
    unresolved.length ? 'Update directory rules and reanalyze' : '',
  );
  for (const req of snapshot?.requirements ?? []) {
    const entries = evidence.filter((e) => e.requirementId === req.id);
    const latest = entries.find(
      (e) =>
        e.revision === release.revision &&
        e.fingerprint === snapshot.fingerprint,
    );
    const status = !latest
      ? entries.length
        ? 'stale'
        : 'missing'
      : outdated
        ? 'stale'
        : latest.summary.passed
          ? 'passed'
          : 'failed';
    add(
      req.id,
      req.title,
      status,
      status === 'passed'
        ? 'Current evidence accepted'
        : status === 'failed'
          ? 'Latest report has failures, skipped tests or no executed tests'
          : status === 'stale'
            ? 'Evidence belongs to an earlier context'
            : 'Evidence required',
      status === 'passed'
        ? ''
        : 'Submit current ' + req.type.replaceAll('_', ' '),
      req.id,
    );
  }
  return {
    decision: outdated
      ? 'Requires reanalysis'
      : rows.some((r) => r.blocking)
        ? 'Blocked'
        : 'Ready for review',
    rows,
  };
}
