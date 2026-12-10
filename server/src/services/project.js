import mongoose from 'mongoose';
import { Project, Component, Release } from '../models.js';
import { requireThat } from '../errors.js';
export function found(value) {
  requireThat(value, 'Record unavailable.', 404, 'NOT_FOUND');
  return value;
}
export async function projectWork(owner, id, write, fn) {
  return mongoose.connection.transaction(
    async (session) => {
      const where = { _id: id, owner, archivedAt: null };
      const project = found(
        write
          ? await Project.findOneAndUpdate(
              where,
              { $inc: { lock: 1 } },
              { returnDocument: 'after', session },
            )
          : await Project.findOne(where).session(session),
      );
      return fn(project, session);
    },
    { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
  );
}
export const registry = (p, s) =>
  Component.find({ project: p._id, archivedAt: null })
    .sort({ _id: 1 })
    .session(s);
export async function saveComponent(p, s, input, id) {
  const active = await registry(p, s);
  const current = id
    ? found(active.find((c) => String(c._id) === id))
    : new Component({ project: p._id });
  requireThat(
    id || active.length < 60,
    'A project supports up to 60 active components.',
  );
  const peers = active.filter((c) => !c._id.equals(current._id));
  const ids = new Set(peers.map((c) => String(c._id)));
  requireThat(
    input.dependencies.every((d) => ids.has(d)),
    'Dependencies must be other active components in this project.',
  );
  requireThat(
    !peers.some((c) =>
      c.directories.some((d) => input.directories.includes(d)),
    ),
    'A directory rule already belongs to another component.',
  );
  const analysisFields = [
    'category',
    'criticality',
    'review',
    'directories',
    'dependencies',
  ];
  const comparable = (value) =>
    Array.isArray(value) ? JSON.stringify(value.map(String).sort()) : value;
  const changed =
    !id ||
    analysisFields.some(
      (key) => comparable(current[key]) !== comparable(input[key]),
    );
  current.set(input);
  await current.save({ session: s });
  if (changed) {
    p.configurationVersion++;
    await p.save({ session: s });
  }
  return current;
}
export async function archiveComponent(p, s, id) {
  const c = found(
    await Component.findOne({
      _id: id,
      project: p._id,
      archivedAt: null,
    }).session(s),
  );
  c.archivedAt = new Date();
  await c.save({ session: s });
  await Component.updateMany(
    { project: p._id, dependencies: c._id },
    { $pull: { dependencies: c._id } },
    { session: s },
  );
  p.configurationVersion++;
  await p.save({ session: s });
  return c;
}
export async function createRelease(p, s, user, input) {
  requireThat(
    (await Release.countDocuments({ project: p._id }).session(s)) < 100,
    'Project release limit reached.',
  );
  const release = new Release({
    ...input,
    createdBy: user,
    project: p._id,
    events: [{ at: new Date(), text: 'Candidate created' }],
  });
  return release.save({ session: s });
}
