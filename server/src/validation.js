import { z } from 'zod';
import { repoPath, printable } from './engines/changes.js';
import { types } from './engines/context.js';
export const id = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid record ID');
const name = z.string().trim().min(1).max(100);
const description = z.string().trim().max(1600).default('');
export const credentials = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password: z
      .string()
      .min(10)
      .refine(
        (p) => Buffer.byteLength(p) <= 72,
        'Password exceeds bcrypt’s 72-byte limit',
      ),
  })
  .strict();
export const register = credentials.extend({ name });
export const profile = z.object({ name }).strict();
export const projectInput = z
  .object({
    name,
    description,
    repositoryUrl: z
      .union([z.literal(''), z.url({ protocol: /^https?$/ }).max(500)])
      .default(''),
    defaultBranch: name.default('main'),
  })
  .strict();
export const componentInput = z
  .object({
    name,
    description,
    category: z
      .enum([
        'frontend',
        'api',
        'database',
        'library',
        'infrastructure',
        'tests',
        'other',
      ])
      .default('other'),
    criticality: z
      .enum(['low', 'medium', 'high', 'critical'])
      .default('medium'),
    review: z.boolean().default(false),
    directories: z
      .array(
        z
          .string()
          .max(350)
          .transform((p) => repoPath(p, true)),
      )
      .min(1)
      .max(20)
      .transform((a) => [...new Set(a)]),
    dependencies: z
      .array(id)
      .max(50)
      .default([])
      .transform((a) => [...new Set(a)]),
  })
  .strict();
export const commit = z
  .string()
  .regex(
    /^(?:[a-f0-9]{7,40}|[a-f0-9]{64})$/i,
    'Use a hexadecimal Git commit identifier (7–40 or 64 digits)',
  )
  .toLowerCase();
export const releaseInput = z
  .object({
    title: name,
    version: name,
    description,
    baseCommit: commit,
    targetCommit: commit,
    changeType: z.enum(types).default('feature'),
  })
  .strict();
export const guard = z
  .object({ serial: z.number().int().nonnegative() })
  .strict();
export const changeInput = guard.extend({ raw: z.string().min(1) });
export const editInput = guard
  .merge(releaseInput)
  .extend({ raw: z.string().min(1).optional() });
export const statusInput = guard.extend({
  status: z.enum(['ready', 'released', 'cancelled']),
});
export const evidenceInput = guard.extend({
  requirementId: z.string().min(1).max(150),
  commitSha: commit,
  raw: z.string().min(1),
  filename: z
    .string()
    .max(150)
    .regex(/^[^\\/]*$/)
    .refine(printable, 'Invalid filename')
    .default(''),
});
