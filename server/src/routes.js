import { Router } from 'express';
import { z } from 'zod';
import { Project, Release, History, Evidence } from './models.js';
import { ok } from './auth.js';
import * as v from './validation.js';
import {
  registry,
  saveComponent,
  archiveComponent,
  createRelease,
  projectWork,
} from './services/project.js';
import {
  releaseFor,
  guardRelease,
  details,
  refreshContext,
  addEvidence,
  transition,
} from './services/release.js';
import { seedProject } from './services/demo.js';
import { evaluate } from './engines/policy.js';
export const routes = Router();
routes.get('/projects', async (req, res) => {
  const { page } = z
    .object({ page: z.coerce.number().int().min(1).max(10000).default(1) })
    .strict()
    .parse(req.query);
  ok(
    res,
    await Project.find({ owner: req.owner, archivedAt: null })
      .select('-lock')
      .sort({ createdAt: -1 })
      .skip((page - 1) * 50)
      .limit(50),
  );
});
routes.post('/projects', async (req, res) =>
  ok(
    res,
    await Project.create({
      ...v.projectInput.parse(req.body),
      owner: req.owner,
    }),
    201,
  ),
);
routes.post('/demo', async (req, res) =>
  ok(res, await seedProject(req.owner), 201),
);
function scope(method, path, write, fn, status = 200) {
  routes[method]('/projects/:pid' + path, async (req, res) => {
    const result = await projectWork(
      req.owner,
      v.id.parse(req.params.pid),
      write,
      (p, s) => fn(p, s, req),
    );
    ok(res, result, status);
  });
}
scope('get', '', false, (p) => p);
scope('patch', '', true, async (p, s, req) => {
  p.set(v.projectInput.parse(req.body));
  return p.save({ session: s });
});
scope('delete', '', true, async (p, s) => {
  p.archivedAt = new Date();
  return p.save({ session: s });
});
scope('get', '/components', false, registry);
scope(
  'post',
  '/components',
  true,
  (p, s, req) => saveComponent(p, s, v.componentInput.parse(req.body)),
  201,
);
scope('patch', '/components/:cid', true, (p, s, req) =>
  saveComponent(
    p,
    s,
    v.componentInput.parse(req.body),
    v.id.parse(req.params.cid),
  ),
);
scope('delete', '/components/:cid', true, (p, s, req) =>
  archiveComponent(p, s, v.id.parse(req.params.cid)),
);
scope(
  'post',
  '/releases',
  true,
  (p, s, req) => createRelease(p, s, req.owner, v.releaseInput.parse(req.body)),
  201,
);
scope('get', '/dashboard', false, async (p, s) => {
  const components = await registry(p, s),
    releases = await Release.find({ project: p._id })
      .sort({ updatedAt: -1 })
      .session(s)
      .lean();
  const evidence = await Evidence.find({ project: p._id })
    .select(
      'release revision fingerprint serial summary.passed type requirementId createdAt',
    )
    .sort({ serial: -1 })
    .session(s)
    .lean();
  const groups = Map.groupBy(evidence, (e) => String(e.release));
  const activityDays = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10),
  );
  const activity = activityDays.map((day) => ({
    day,
    count: evidence.filter((e) => e.createdAt.toISOString().startsWith(day))
      .length,
  }));
  const affected = new Map();
  for (const r of releases)
    for (const n of r.snapshot?.nodes ?? [])
      if (n.distance !== null)
        affected.set(n.name, (affected.get(n.name) ?? 0) + 1);
  const decisions = releases
    .flatMap((r) =>
      r.events
        .filter((e) => e.decision)
        .map((e) => ({ ...e, candidate: r.title })),
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 12);
  return {
    activity,
    frequent: [...affected].sort((a, b) => b[1] - a[1]).slice(0, 5),
    decisions,
    components,
    releases: releases.map((r) => {
      const items = groups.get(String(r._id)) ?? [];
      const policy = r.frozenPolicy ?? evaluate(r, p, items);
      return {
        id: r._id,
        title: r.title,
        version: r.version,
        targetCommit: r.targetCommit,
        revision: r.revision,
        status:
          r.status === 'ready' && policy.decision !== 'Ready for review'
            ? 'analyzed'
            : r.status,
        decision: policy.decision,
        updatedAt: r.updatedAt,
        pending: policy.rows.filter((row) => row.requirementId && row.blocking)
          .length,
        blocked: policy.rows.filter((row) => row.blocking).length,
        stale:
          items.some((e) => e.revision !== r.revision) ||
          (policy.decision === 'Requires reanalysis' && items.length > 0),
      };
    }),
    testReports: evidence.filter((e) => e.type === 'automated_test_report')
      .length,
  };
});
function candidate(method, path, schema, fn) {
  const write = method !== 'get';
  scope(method, '/releases/:rid' + path, write, async (p, s, req) => {
    const r = await releaseFor(p, s, v.id.parse(req.params.rid));
    const input = write ? schema.parse(req.body) : null;
    if (write) guardRelease(r, input.serial);
    return fn(p, r, s, input, req);
  });
}
candidate('get', '', null, details);
candidate('get', '/report', null, details);
candidate('get', '/history', null, (p, r, s) =>
  History.find({ project: p._id, release: r._id })
    .sort({ revision: -1 })
    .session(s)
    .lean(),
);
candidate('patch', '', v.editInput, refreshContext);
candidate('post', '/import', v.changeInput, refreshContext);
candidate('post', '/reanalyze', v.guard, refreshContext);
candidate('patch', '/status', v.statusInput, (p, r, s, input) =>
  transition(p, r, s, input.status),
);
for (const kind of ['test-report', 'manual'])
  candidate(
    'post',
    '/evidence/' + kind,
    v.evidenceInput,
    (p, r, s, input, req) =>
      addEvidence(p, r, s, req.owner, input, kind === 'test-report'),
  );
