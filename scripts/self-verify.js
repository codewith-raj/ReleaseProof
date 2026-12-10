import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../server/src/app.js';
import { startMongo } from './local-mongo.js';
import { ingestReport } from '../server/src/engines/evidence.js';

// Replay saved evidence by default. New captures take immutable local commit IDs and actual reporter files.
const source = 'docs/self-verification';
let [base, first, firstFile, second, secondFile] = process.argv.slice(2);
if (!base) {
  ({ base, first, second } = JSON.parse(
    readFileSync(path.join(source, 'commits.json')),
  ));
  firstFile = path.join(source, 'first-vitest.json');
  secondFile = path.join(source, 'second-vitest.json');
}
for (const sha of [base, first, second]) assert.match(sha, /^[a-f0-9]{40}$/);
const out = '.local/self-verification';
mkdirSync(out, { recursive: true });
const save = (name, value) =>
  writeFileSync(
    path.join(out, name),
    typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n',
  );
function comparison(target) {
  return execFileSync(
    'git',
    ['diff', '--name-status', '--no-renames', base, target, '--'],
    { encoding: 'utf8' },
  ).replaceAll('\r\n', '\n');
}
function portableReport(file) {
  const report = JSON.parse(readFileSync(file, 'utf8'));
  for (const suite of report.testResults) {
    const name = suite.name.replaceAll('\\', '/');
    const relative = name.match(/(?:^|\/)((?:server|client)\/tests\/.+)$/);
    assert.ok(relative, 'Only repository test suite names are expected');
    suite.name = relative[1];
  }
  const raw = JSON.stringify(report, null, 2) + '\n';
  assert.ok(ingestReport(raw).passed);
  return raw;
}
const firstReport = portableReport(firstFile),
  secondReport = portableReport(secondFile);
const mongo = await startMongo();
try {
  await mongoose.connect(mongo.getUri('self_verification'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  const session = request.agent(
    createApp({ secret: randomBytes(40).toString('hex') }),
  );
  async function call(method, url, body) {
    const result = await session[method]('/api/v1' + url)
      .set('Content-Type', 'application/json')
      .set('X-ReleaseProof', 'workspace')
      .send(body);
    assert.ok(result.status < 300, result.body.error?.message);
    return result.body.data;
  }
  await call('post', '/auth/register', {
    email: 'review@example.test',
    name: 'Codex verification run',
    password: randomBytes(24).toString('hex'),
  });
  const project = await call('post', '/projects', {
    name: 'ReleaseProof',
    description: 'Verification of actual local Git revisions and test runs.',
  });
  const root = '/projects/' + project._id,
    architecture = [];
  async function component(name, category, directories, deps = []) {
    const c = await call('post', root + '/components', {
      name,
      category,
      directories,
      dependencies: deps.map((d) => d._id),
    });
    architecture.push({
      name,
      category,
      directories,
      dependencies: deps.map((d) => d.name),
    });
    return c;
  }
  const engines = await component('Analysis engines', 'library', [
    'server/src/engines',
  ]);
  const storage = await component('MongoDB models', 'database', [
    'server/src/models.js',
  ]);
  const api = await component(
    'Express API',
    'api',
    ['server/src'],
    [engines, storage],
  );
  await component(
    'Verification and developer tools',
    'tests',
    [
      'docs',
      'server/tests',
      'client/tests',
      'examples',
      'scripts',
      '.github',
      'package.json',
      'package-lock.json',
      'eslint.config.js',
      'vite.config.js',
      'vitest.config.js',
    ],
    [api],
  );
  const created = await call('post', root + '/releases', {
    title: 'ReleaseProof implementation review',
    baseCommit: base,
    targetCommit: first,
    version: 'assessment',
    changeType: 'feature',
  });
  const url = root + '/releases/' + created._id;
  let serial = created.serial;
  async function mutate(method, suffix, body) {
    const r = await call(method, url + suffix, { serial, ...body });
    serial = r.serial;
    return r;
  }
  async function supply(raw, target, label) {
    const view = await call('get', url);
    for (const q of view.release.snapshot.requirements) {
      const auto = q.type === 'automated_test_report';
      const note =
        q.id === 'rollback'
          ? 'Proposed local rollback: use a separate checkout of ' +
            base +
            ' and its lockfile; retain the database and export the report before switching. This procedure has not been exercised.'
          : 'Codex inspected the rendered workspace screenshot and exercised the critical workflow in Chrome including narrow-screen navigation. This is a self-reported review.';
      await mutate('post', '/evidence/' + (auto ? 'test-report' : 'manual'), {
        requirementId: q.id,
        commitSha: target,
        filename: auto ? label : '',
        raw: auto ? raw : note,
      });
    }
    const report = await call('get', url + '/report');
    assert.equal(report.policy.decision, 'Ready for review');
    return report;
  }
  const a = comparison(first),
    b = comparison(second);
  await mutate('post', '/import', { raw: a });
  const previous = await supply(firstReport, first, 'first-vitest.json');
  await mutate('patch', '/status', { status: 'ready' });
  await component('React workspace', 'frontend', ['client'], [api]);
  await mutate('patch', '', {
    title: created.title,
    version: created.version,
    changeType: created.changeType,
    baseCommit: base,
    targetCommit: second,
    raw: b,
  });
  const stale = await call('get', url + '/report');
  assert.equal(stale.policy.decision, 'Blocked');
  assert.ok(stale.evidence.every((e) => e.stale));
  await supply(secondReport, second, 'second-vitest.json');
  await mutate('patch', '/status', { status: 'ready' });
  const final = await call('get', url + '/report');
  assert.equal(final.policy.decision, 'Ready for review');
  assert.equal(final.release.revision, 2);
  save('commits.json', { base, first, second });
  save('project-architecture.json', architecture);
  save('first-changed-files.txt', a);
  save('second-changed-files.txt', b);
  save('first-vitest.json', firstReport);
  save('second-vitest.json', secondReport);
  save('first-readiness.json', previous);
  save('stale-readiness.json', stale);
  save('release-readiness-report.json', final);
  console.log(
    JSON.stringify({
      first: previous.policy.decision,
      firstTests: ingestReport(firstReport).totalTests,
      second: stale.policy.decision,
      staleItems: stale.evidence.length,
      final: final.policy.decision,
      secondTests: ingestReport(secondReport).totalTests,
      revision: final.release.revision,
      output: out,
    }),
  );
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
