import { requireThat } from '../errors.js';
const statuses = { A: 'added', M: 'modified', D: 'deleted' };
export const printable = (value) =>
  [...value].every(
    (char) => char.codePointAt(0) >= 32 && char.codePointAt(0) !== 127,
  );
export function repoPath(input, directory = false) {
  let path = input.replaceAll('\\', '/').replace(/^\.\//, '');
  if (directory) path = path.replace(/\/$/, '');
  requireThat(
    path.length > 0 &&
      path.length <= 350 &&
      printable(path) &&
      !/[:"\ufffd]/u.test(path) &&
      path.split('/').every((part) => part && part !== '.' && part !== '..'),
    'Use a valid repository-relative path without traversal, control characters or Git quoting.',
  );
  return path;
}
export function importChanges(raw) {
  requireThat(
    typeof raw === 'string' && Buffer.byteLength(raw) <= 256 * 1024,
    'Git import exceeds 256 KiB.',
    413,
  );
  let rows;
  if (raw.includes('\0')) {
    const fields = raw.split('\0');
    requireThat(
      fields.pop() === '' && fields.length % 2 === 0,
      'Incomplete NUL-delimited Git record.',
    );
    rows = Array.from({ length: fields.length / 2 }, (_, i) => [
      fields[2 * i],
      fields[2 * i + 1],
    ]);
  } else {
    rows = raw
      .split(/\r?\n/)
      .filter((line) => line !== '')
      .map((line) => {
        const match = /^([AMD])(?:\t| +)(.+)$/u.exec(line);
        requireThat(
          match,
          'Use A, M or D followed by a path. Export with --no-renames.',
        );
        return match.slice(1);
      });
  }
  requireThat(
    rows.length > 0 && rows.length <= 500,
    'Import between 1 and 500 changed-file records.',
  );
  const files = new Map();
  for (const [code, input] of rows) {
    requireThat(
      Object.hasOwn(statuses, code),
      'Unsupported Git status. Export with --no-renames.',
    );
    const path = repoPath(input);
    requireThat(
      !files.has(path) || files.get(path) === statuses[code],
      'Conflicting statuses for ' + path,
    );
    files.set(path, statuses[code]);
  }
  return [...files.keys()]
    .sort()
    .map((path) => ({ path, status: files.get(path) }));
}
export function mapFiles(files, components) {
  const rules = components
    .flatMap((c) => c.directories.map((directory) => ({ directory, id: c.id })))
    .sort((a, b) => b.directory.length - a.directory.length);
  return files.map((file) => {
    const matches = rules.filter(
      (r) =>
        file.path === r.directory || file.path.startsWith(r.directory + '/'),
    );
    const rule = matches[0];
    const ambiguous =
      rule &&
      matches.some(
        (other) => other.directory === rule.directory && other.id !== rule.id,
      );
    return {
      ...file,
      componentId: rule && !ambiguous ? rule.id : null,
      rule: rule?.directory ?? null,
      reason: ambiguous
        ? 'Ambiguous directory rule'
        : rule
          ? 'Most specific directory'
          : 'No matching directory',
    };
  });
}
