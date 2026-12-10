import { createHash } from 'node:crypto';
import { mapFiles } from './changes.js';
import { impact } from './graph.js';
export const policyVersion = 1;
export const digest = (value) =>
  createHash('sha256').update(value).digest('hex');
export const types = [
  'feature',
  'bug_fix',
  'refactor',
  'api_change',
  'database_migration',
  'authentication_change',
  'configuration_change',
  'dependency_update',
  'documentation',
];
const reviewByType = {
  api_change: 'Review consumer compatibility',
  database_migration: 'Verify migration, backup and compatibility',
  authentication_change: 'Review authorization and session expiry',
  configuration_change: 'Verify environment compatibility',
};
export function requirements(changeType, nodes, components) {
  const items = [];
  function add(id, title, type, reason, componentId = null) {
    items.push({ id, title, type, reason, componentId, mandatory: true });
  }
  for (const node of nodes.filter((n) => n.distance !== null)) {
    const c = components.find((c) => c.id === node.id);
    add(
      'tests:' + c.id,
      'Passing tests · ' + c.name,
      'automated_test_report',
      node.distance === 0
        ? 'Mapped source changed'
        : 'Dependent at distance ' + node.distance,
      c.id,
    );
    if (
      ['critical', 'high'].includes(c.criticality) ||
      c.review ||
      c.category === 'frontend'
    ) {
      add(
        'review:' + c.id,
        'Review · ' + c.name,
        'manual_review',
        c.category === 'frontend'
          ? 'Check layout and accessibility'
          : 'Criticality or verification profile requires review',
        c.id,
      );
    }
  }
  if (reviewByType[changeType])
    add(
      'change:' + changeType,
      reviewByType[changeType],
      'manual_review',
      'Required for this change type',
    );
  add(
    'rollback',
    'Document rollback procedure',
    'rollback_documentation',
    'Record recovery steps for this candidate',
  );
  return items;
}
export function analyze(project, release, registry) {
  const components = registry
    .filter((c) => !c.archivedAt)
    .map((c) => ({
      id: String(c._id ?? c.id),
      name: c.name,
      category: c.category,
      criticality: c.criticality,
      review: c.review,
      directories: [...new Set(c.directories)].sort(),
      dependencies: [...new Set(c.dependencies.map(String))].sort(),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const files = mapFiles(release.changedFiles, components);
  const nodes = impact(
    components,
    files.map((f) => f.componentId).filter(Boolean),
  );
  const checks = requirements(release.changeType, nodes, components);
  const context = {
    projectId: String(project._id),
    configurationVersion: project.configurationVersion,
    policyVersion,
    patchDigest: release.patchDigest ?? null,
    baseCommit: release.baseCommit,
    targetCommit: release.targetCommit,
    changeType: release.changeType,
    files: release.changedFiles
      .map(({ path, status }) => ({ path, status }))
      .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
    components: components.map((c) => ({
      id: c.id,
      category: c.category,
      criticality: c.criticality,
      review: c.review,
      directories: c.directories,
      dependencies: c.dependencies,
    })),
    requirements: checks.map((r) => ({ id: r.id, type: r.type })),
  };
  return {
    components,
    files,
    nodes,
    requirements: checks,
    configurationVersion: project.configurationVersion,
    policyVersion,
    fingerprint: digest(JSON.stringify(context)),
  };
}
