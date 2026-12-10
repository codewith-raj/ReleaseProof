import { it, expect } from 'vitest';
import { importPatch } from '../src/engines/patch.js';
import { analyze } from '../src/engines/context.js';
const text =
  'diff --git a/app/a.js b/app/a.js\nindex 1234567..abcdef0 100644\n--- a/app/a.js\n+++ b/app/a.js\n@@ -1 +1 @@\n-old\n+new\n';
it('validates hunk counts, rejects unsupported binary and mismatched headers', () => {
  for (const raw of [
    text.replace('-1 +1', '-2,5 +1'),
    text.replace('+++ b/app', '+++ b/lib'),
    text.split('---')[0] + 'Binary files differ\n',
  ])
    expect(() => importPatch(raw)).toThrow();
});
it('represents additions, modifications and deletions using normalized metadata', () => {
  const add = text
    .replace('index ', 'new file mode 100644\nindex ')
    .replace('--- a/app/a.js', '--- /dev/null')
    .replace('-1 +1', '-0,0 +1')
    .replace('-old\n', '');
  expect(importPatch(add).changedFiles[0].status).toBe('added');
  const del = text
    .replace('index ', 'deleted file mode 100644\nindex ')
    .replace('+++ b/app/a.js', '+++ /dev/null')
    .replace('-1 +1', '-1 +0,0')
    .replace('+new\n', '');
  expect(importPatch(del).changedFiles[0].status).toBe('deleted');
  expect(importPatch(text).changedFiles[0].status).toBe('modified');
});
it('binds different hunk contents with identical paths to different contexts', () => {
  const p = { _id: 'p', configurationVersion: 1 };
  const hash = (raw) =>
    analyze(p, { ...importPatch(raw), changeType: 'feature' }, []).fingerprint;
  expect(hash(text)).not.toBe(hash(text.replace('+new', '+different')));
  expect(hash(text)).toBe(hash(text.replaceAll('\n', '\r\n')));
});
