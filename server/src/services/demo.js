import { readFileSync } from 'node:fs';
import { Project } from '../models.js';
import { saveComponent, createRelease } from './project.js';
import { refreshContext, addEvidence, transition } from './release.js';
const report = JSON.parse(
  readFileSync(
    new URL(
      '../../../examples/test-reports/graph-vitest.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
export async function seedProject(owner) {
  const p = new Project({
    owner,
    name: 'Orbit Commerce',
    description: 'Synthetic release verification workspace',
    synthetic: true,
    defaultBranch: 'main',
  });
  // Build the entire example in one transaction. A failed run leaves no partial demo.
  return p.constructor.db.transaction(async (s) => {
    await p.save({ session: s });
    const definitions = [
      ['Data models', 'database', 'db', []],
      ['Shared library', 'library', 'shared', []],
      ['Identity API', 'api', 'services/identity', [0]],
      ['Payment API', 'api', 'services/payment', [0, 1]],
      ['Web application', 'frontend', 'apps/web', [2, 3]],
      ['Admin console', 'frontend', 'apps/admin', [2]],
      ['Notifications', 'api', 'services/notify', [0]],
    ];
    const components = [];
    for (const [name, category, dir, deps] of definitions)
      components.push(
        await saveComponent(
          p,
          s,
          {
            name,
            category,
            criticality: category === 'database' ? 'high' : 'medium',
            directories: [dir],
            dependencies: deps.map((i) => components[i].id),
            review: false,
          },
          null,
        ),
      );
    for (const [i, title] of [
      'Session renewal',
      'Receipt rendering',
      'Checkout retries',
      'Warehouse adapter',
      'Invoice totals',
    ].entries()) {
      const r = await createRelease(p, s, owner, {
        title,
        version: '1.4.' + i,
        baseCommit: 'aa00000',
        targetCommit: 'bb0000' + i,
        changeType: 'bug_fix',
      });
      await refreshContext(p, r, s, {
        raw:
          'M\t' +
          [
            'services/identity/session.js',
            'apps/web/Receipt.jsx',
            'apps/web/Checkout.jsx',
            'warehouse/index.js',
            'apps/admin/Invoice.jsx',
          ][i],
      });
      if (i === 1 || i === 2 || i === 4) {
        for (const req of r.snapshot.requirements) {
          const failed = structuredClone(report);
          if (i === 4) {
            failed.success = false;
            failed.numFailedTests = 1;
            failed.numPassedTests--;
            failed.numFailedTestSuites = 1;
            failed.numPassedTestSuites--;
            failed.testResults[0].status = 'failed';
            failed.testResults[0].assertionResults[0].status = 'failed';
          }
          const automated = req.type === 'automated_test_report';
          await addEvidence(
            p,
            r,
            s,
            owner,
            {
              commitSha: r.targetCommit,
              requirementId: req.id,
              raw: automated
                ? JSON.stringify(failed)
                : req.id === 'rollback'
                  ? 'Synthetic procedure: redeploy the preceding tagged build and check checkout health.'
                  : 'Synthetic review: inspected the component in desktop and mobile layouts.',
              filename: automated ? 'synthetic-vitest.json' : '',
            },
            automated,
          );
        }
        if (i === 1) await transition(p, r, s, 'ready');
        if (i === 2)
          await refreshContext(p, r, s, {
            title: r.title,
            targetCommit: 'cc00002',
          });
      }
    }
    return p;
  });
}
