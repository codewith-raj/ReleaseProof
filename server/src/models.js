import mongoose from 'mongoose';
import { types } from './engines/context.js';
const { Schema } = mongoose,
  mixed = Schema.Types.Mixed;
const ref = (model) => ({
  type: Schema.Types.ObjectId,
  ref: model,
  required: true,
});
const required = { type: String, required: true };
function model(name, fields, indexes = []) {
  const schema = new Schema(fields, { timestamps: true, strict: 'throw' });
  for (const index of indexes) schema.index(index);
  return mongoose.model(name, schema);
}
export const User = model('User', {
  name: required,
  email: { ...required, unique: true },
  passwordHash: { ...required, select: false },
});
export const Project = model(
  'Project',
  {
    owner: ref('User'),
    name: required,
    description: String,
    repositoryUrl: String,
    defaultBranch: String,
    configurationVersion: { type: Number, default: 1 },
    lock: { type: Number, default: 0 },
    archivedAt: Date,
    synthetic: { type: Boolean, default: false },
  },
  [{ owner: 1, archivedAt: 1 }],
);
export const Component = model(
  'Component',
  {
    project: ref('Project'),
    name: required,
    description: String,
    category: required,
    criticality: { ...required, enum: ['low', 'medium', 'high', 'critical'] },
    directories: [String],
    dependencies: [Schema.Types.ObjectId],
    review: Boolean,
    archivedAt: Date,
  },
  [{ project: 1, archivedAt: 1 }],
);
export const Release = model(
  'Release',
  {
    project: ref('Project'),
    createdBy: ref('User'),
    title: required,
    description: String,
    version: required,
    baseCommit: required,
    targetCommit: required,
    changeType: { ...required, enum: types },
    revision: { type: Number, default: 1 },
    serial: { type: Number, default: 0 },
    patchDigest: String,
    changedFiles: { type: [mixed], default: [] },
    snapshot: mixed,
    status: {
      type: String,
      enum: [
        'draft',
        'analyzed',
        'verifying',
        'ready',
        'released',
        'cancelled',
      ],
      default: 'draft',
    },
    events: { type: [mixed], default: [] },
    frozenPolicy: mixed,
  },
  [{ project: 1, status: 1 }],
);
export const Evidence = model(
  'Evidence',
  {
    project: ref('Project'),
    release: ref('Release'),
    submittedBy: ref('User'),
    requirementId: required,
    type: required,
    revision: Number,
    serial: Number,
    fingerprint: required,
    commitSha: required,
    filename: String,
    summary: mixed,
    contentHash: required,
  },
  [{ release: 1, serial: -1 }],
);
export const History = model(
  'Revision',
  {
    project: ref('Project'),
    release: ref('Release'),
    revision: Number,
    targetCommit: String,
    baseCommit: String,
    snapshot: mixed,
  },
  [{ release: 1, revision: 1 }],
);
