import { requireThat } from '../errors.js';
import { importChanges, repoPath } from './changes.js';
import { createHash } from 'node:crypto';
// Accept the ordinary text patch emitted by git diff --no-renames --no-color.
// Parse lengths rather than searching the hunk body for metadata-like content.
export function importPatch(raw) {
  requireThat(
    Buffer.byteLength(raw) <= 256 * 1024,
    'Git import exceeds 256 KiB.',
    413,
  );
  const lines = raw.replaceAll('\r\n', '\n').split('\n');
  if (lines.at(-1) === '') lines.pop();
  const records = [];
  let cursor = 0;
  const need = (condition) =>
    requireThat(
      condition,
      'Unsupported or incomplete Git text patch near line ' +
        (cursor + 1) +
        '. Use name-status for binary, renamed, quoted, empty or mode-only changes.',
    );
  while (cursor < lines.length) {
    const head = /^diff --git a\/(\S+) b\/(\S+)$/.exec(lines[cursor++]);
    need(head && head[1] === head[2]);
    const path = repoPath(head[1]);
    let status = 'M';
    if (/^new file mode \d{6}$/.test(lines[cursor])) {
      status = 'A';
      cursor++;
    } else if (/^deleted file mode \d{6}$/.test(lines[cursor])) {
      status = 'D';
      cursor++;
    }
    need(
      /^index [0-9a-f]{4,64}\.\.[0-9a-f]{4,64}(?: \d{6})?$/.test(
        lines[cursor++],
      ),
    );
    need(
      lines[cursor++] === '--- ' + (status === 'A' ? '/dev/null' : 'a/' + path),
    );
    need(
      lines[cursor++] === '+++ ' + (status === 'D' ? '/dev/null' : 'b/' + path),
    );
    let hunks = 0;
    while (lines[cursor]?.startsWith('@@ ')) {
      const header = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@(?: .*)?$/.exec(
        lines[cursor++],
      );
      need(header);
      let old = Number(header[1] ?? 1),
        fresh = Number(header[2] ?? 1);
      let changes = 0;
      while (old > 0 || fresh > 0) {
        const line = lines[cursor++];
        need(line && [' ', '+', '-'].includes(line[0]));
        if (line[0] !== '+') old--;
        if (line[0] !== '-') fresh--;
        if (line[0] !== ' ') changes++;
        need(old >= 0 && fresh >= 0);
        if (lines[cursor] === '\\ No newline at end of file') cursor++;
      }
      need(changes > 0);
      hunks++;
    }
    need(hunks > 0);
    records.push(status + '\t' + path);
  }
  return {
    changedFiles: importChanges(records.join('\n')),
    patchDigest: createHash('sha256')
      .update(raw.replaceAll('\r\n', '\n'))
      .digest('hex'),
  };
}
