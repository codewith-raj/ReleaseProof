# Export a real comparison

Use Git's --output option to preserve raw bytes across Windows PowerShell versions. Replace BASE and TARGET with commit identifiers in your repository.

```shell
git diff --name-status --no-renames -z --output=changes.bin BASE TARGET
git diff --name-status --no-renames BASE TARGET
git diff --no-renames --no-color --output=changes.patch BASE TARGET
```

The first command produces NUL-separated status and path fields. Upload the file under Change analysis. The second command produces pasteable text. The third produces a patch. The patch reader supports ordinary A/M/D text hunks with unquoted matching paths, index lines and consistent hunk counts. Use name-status for whitespace-containing patch headers, binary files, mode-only changes, empty-file patches, renames, combined diffs or unsupported quoting.

Paths use repository-relative UTF-8 text. Control characters, absolute paths, traversal, empty segments and conflicting statuses are rejected. Directory matches respect boundaries. The importer caps input at 256 KiB and 500 changed-file records.

Generate an actual report for the same checkout:

```shell
npm test -- --reporter=json --outputFile=.local/vitest.json
```

The supplied graph fixture comes from running this repository's graph tests. Machine-specific path prefixes were removed. Synthetic Orbit Commerce examples deliberately use illustrative outcomes. The self-verification directory contains the genuine Git comparisons and associated suite reports.
