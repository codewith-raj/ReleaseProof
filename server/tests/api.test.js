import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createApp } from '../src/app.js';
import { User, History, Evidence } from '../src/models.js';
import { startMongo } from '../../scripts/local-mongo.js';
const app = createApp({
    secret: randomBytes(32).toString('hex'),
    origin: 'http://localhost',
  }),
  alice = request.agent(app),
  bob = request.agent(app);
const call = (agent, method, path, body = {}) =>
  agent[method]('/api/v1' + path)
    .set('X-ReleaseProof', 'workspace')
    .set('Content-Type', 'application/json')
    .send(method === 'get' ? undefined : body);
let mongo, project, path, component, rid;
const login = {
  email: 'tester@example.test',
  password: 'isolated test password',
};
beforeAll(async () => {
  mongo = await startMongo();
  await mongoose.connect(mongo.getUri('isolated'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
it('protects routes, validates registration, stores only bcrypt hashes and authenticates', async () => {
  expect((await call(alice, 'get', '/projects')).status).toBe(401);
  expect(
    (await request(app).post('/api/v1/auth/register').send(login)).status,
  ).toBe(403);
  expect(
    (await call(alice, 'post', '/auth/register', { ...login, name: 'QA' }))
      .status,
  ).toBe(201);
  expect(
    (await call(bob, 'post', '/auth/register', { ...login, name: 'Other' }))
      .status,
  ).toBe(409);
  expect((await User.findOne().select('+passwordHash')).passwordHash).toMatch(
    /^\$2/,
  );
  expect((await call(alice, 'post', '/auth/logout')).status).toBe(200);
  expect(
    (
      await call(alice, 'post', '/auth/login', {
        ...login,
        password: 'incorrect password',
      })
    ).status,
  ).toBe(401);
  expect(
    (await call(alice, 'post', '/auth/login', login)).body.data,
  ).not.toHaveProperty('passwordHash');
  await call(bob, 'post', '/auth/register', {
    ...login,
    email: 'other@example.test',
    name: 'Other',
  });
});
it('scopes projects, validates references, and persists change analysis', async () => {
  project = (await call(alice, 'post', '/projects', { name: 'API project' }))
    .body.data;
  path = '/projects/' + project._id;
  expect((await call(bob, 'get', path)).status).toBe(404);
  const comp = { name: 'Core', directories: ['src'] };
  component = (await call(alice, 'post', path + '/components', comp)).body.data;
  expect(
    (
      await call(alice, 'patch', path + '/components/' + component._id, {
        ...comp,
        dependencies: [component._id],
      })
    ).status,
  ).toBe(422);
  expect(
    (
      await call(alice, 'post', path + '/components', {
        name: 'External',
        directories: ['outside'],
        dependencies: [new mongoose.Types.ObjectId().toString()],
      })
    ).status,
  ).toBe(422);
  const created = await call(alice, 'post', path + '/releases', {
    title: 'Candidate',
    version: '1.0',
    baseCommit: 'aaaaaaa',
    targetCommit: 'bbbbbbb',
  });
  expect(created.status).toBe(201);
  rid = path + '/releases/' + created.body.data._id;
  expect(
    (
      await call(alice, 'post', rid + '/import', {
        serial: 0,
        raw: 'M src/index.js',
      })
    ).body.data.snapshot.nodes[0].kind,
  ).toBe('changed');
  expect((await call(bob, 'get', rid + '/report')).status).toBe(404);
  expect(
    (
      await call(bob, 'patch', rid + '/status', {
        serial: 1,
        status: 'released',
      })
    ).status,
  ).toBe(404);
});
it('enforces evidence and revision gates through release including concurrent mutations', async () => {
  const get = async () => (await call(alice, 'get', rid)).body.data;
  const send = async (method, sub, data) =>
    call(alice, method, rid + sub, {
      serial: (await get()).release.serial,
      ...data,
    });
  const raw = readFileSync(
    new URL('../../examples/test-reports/graph-vitest.json', import.meta.url),
    'utf8',
  );
  const supply = async () => {
    const d = await get();
    for (const q of d.release.snapshot.requirements) {
      const auto = q.type === 'automated_test_report';
      const res = await send(
        'post',
        '/evidence/' + (auto ? 'test-report' : 'manual'),
        {
          requirementId: q.id,
          commitSha: d.release.targetCommit,
          raw: auto
            ? raw
            : 'Restore the previous immutable version and verify startup.',
        },
      );
      expect(res.status, res.body.error?.message).toBe(200);
    }
  };
  expect((await send('patch', '/status', { status: 'ready' })).status).toBe(
    409,
  );
  await supply();
  expect((await send('patch', '/status', { status: 'released' })).status).toBe(
    409,
  );
  expect((await send('patch', '/status', { status: 'ready' })).status).toBe(
    200,
  );
  const old = (await get()).release;
  expect(
    (
      await send('patch', '', {
        title: old.title,
        version: old.version,
        baseCommit: old.baseCommit,
        targetCommit: 'ccccccc',
        changeType: old.changeType,
      })
    ).status,
  ).toBe(200);
  expect((await get()).evidence.every((e) => e.stale)).toBe(true);
  expect(await History.countDocuments()).toBe(1);
  await supply();
  await call(alice, 'patch', path + '/components/' + component._id, {
    name: 'Core',
    directories: ['src', 'lib'],
  });
  expect((await get()).policy.decision).toBe('Requires reanalysis');
  expect((await send('patch', '/status', { status: 'ready' })).status).toBe(
    409,
  );
  await send('post', '/reanalyze', {});
  await supply();
  const serial = (await get()).release.serial;
  const outcomes = await Promise.all(
    [1, 2].map(() =>
      call(alice, 'patch', rid + '/status', { serial, status: 'ready' }),
    ),
  );
  expect(outcomes.map((x) => x.status).sort()).toEqual([200, 409]);
  expect((await send('patch', '/status', { status: 'released' })).status).toBe(
    200,
  );
  expect((await send('post', '/reanalyze', {})).status).toBe(409);
  expect((await get()).release.status).toBe('released');
  expect(await Evidence.countDocuments()).toBe(6);
});
it('preserves evidence context when equivalent directory mappings are reordered', async () => {
  const res = await call(alice, 'get', path);
  const before = res.body.data.configurationVersion;
  const edited = await call(
    alice,
    'patch',
    path + '/components/' + component._id,
    { name: 'Core', directories: ['lib', 'src'] },
  );
  expect(edited.status).toBe(200);
  expect((await call(alice, 'get', path)).body.data.configurationVersion).toBe(
    before,
  );
});
it('creates labeled examples with passing, stale, failed and unmapped releases', async () => {
  const res = await call(bob, 'post', '/demo');
  expect(res.status, res.body.error?.message).toBe(201);
  const dash = (
    await call(bob, 'get', '/projects/' + res.body.data._id + '/dashboard')
  ).body.data;
  expect(dash.releases).toHaveLength(5);
  expect(dash.releases.filter((r) => r.stale)).toHaveLength(1);
  expect(
    dash.releases.filter((r) => r.decision === 'Ready for review'),
  ).toHaveLength(1);
});
it('rejects foreign browser origins, invalid IDs and unrecognized project query parameters', async () => {
  const foreign = await alice
    .post('/api/v1/projects')
    .set('Origin', 'https://foreign.example')
    .set('X-ReleaseProof', 'workspace')
    .send({ name: 'Rejected' });
  expect(foreign.status).toBe(403);
  expect((await call(alice, 'get', '/projects/incorrect')).status).toBe(400);
  expect((await call(alice, 'get', '/projects?unrecognized=1')).status).toBe(
    400,
  );
});
it('sets Secure, HttpOnly and SameSite in production and rejects HTTP configuration', async () => {
  const secret = randomBytes(40).toString('hex');
  expect(() =>
    createApp({ secret, production: true, origin: 'http://localhost' }),
  ).toThrow();
  const secure = request.agent(
    createApp({ secret, production: true, origin: 'https://release.example' }),
  );
  const res = await call(secure, 'post', '/auth/register', {
    ...login,
    email: 'production@example.test',
    name: 'Cookie check',
  });
  expect(res.status).toBe(201);
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict'])
    expect(res.headers['set-cookie'][0]).toContain(attribute);
});
