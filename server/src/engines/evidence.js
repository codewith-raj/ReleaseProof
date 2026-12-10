import { z } from 'zod';
import { requireThat } from '../errors.js';
const count = z.number().int().min(0).max(1000000);
const report = z.object({
  numTotalTestSuites: count,
  numPassedTestSuites: count,
  numFailedTestSuites: count,
  numPendingTestSuites: count,
  numTotalTests: count,
  numPassedTests: count,
  numFailedTests: count,
  numPendingTests: count,
  numTodoTests: count,
  success: z.boolean(),
  startTime: z.number().nonnegative(),
  testResults: z
    .array(
      z.object({
        name: z.string().min(1).max(1500),
        startTime: z.number(),
        endTime: z.number(),
        status: z.enum(['passed', 'failed', 'skipped', 'pending']),
        assertionResults: z
          .array(
            z.object({
              status: z.enum([
                'passed',
                'failed',
                'pending',
                'skipped',
                'todo',
              ]),
            }),
          )
          .max(10000),
      }),
    )
    .max(1000),
});
export function ingestReport(raw) {
  requireThat(
    Buffer.byteLength(raw) <= 512 * 1024,
    'Test report exceeds 512 KiB.',
    413,
  );
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    requireThat(false, 'Report must contain valid Vitest JSON.');
  }
  const parsed = report.safeParse(json);
  requireThat(parsed.success, 'Invalid Vitest JSON report structure.');
  const r = parsed.data,
    histogram = { passed: 0, failed: 0, pending: 0, skipped: 0, todo: 0 };
  for (const suite of r.testResults)
    for (const test of suite.assertionResults) histogram[test.status]++;
  const passedTests = r.numPassedTests,
    failedTests = r.numFailedTests,
    skippedTests = r.numPendingTests + r.numTodoTests;
  requireThat(
    histogram.passed === passedTests &&
      histogram.failed === failedTests &&
      histogram.skipped + histogram.pending === r.numPendingTests &&
      histogram.todo === r.numTodoTests &&
      passedTests + failedTests + skippedTests === r.numTotalTests,
    'Test totals disagree with assertion results.',
  );
  requireThat(
    r.numTotalTestSuites ===
      r.numPassedTestSuites + r.numFailedTestSuites + r.numPendingTestSuites &&
      r.numTotalTestSuites >= r.testResults.length,
    'Inconsistent suite totals.',
  );
  const suiteFailure = r.testResults.some((s) => s.status === 'failed');
  requireThat(
    !r.success || (!failedTests && !r.numFailedTestSuites && !suiteFailure),
    'Report claims success despite failures.',
  );
  return {
    passed:
      r.success &&
      passedTests > 0 &&
      !failedTests &&
      !skippedTests &&
      !r.numPendingTestSuites &&
      r.testResults.every((s) => s.status === 'passed'),
    totalTests: r.numTotalTests,
    passedTests,
    failedTests,
    skippedTests,
    totalSuites: r.numTotalTestSuites,
    suiteNames: r.testResults.map((s) => s.name.split(/[\\/]/).pop()),
    durationMs: r.testResults.length
      ? Math.max(
          0,
          Math.max(...r.testResults.map((s) => s.endTime)) -
            Math.min(...r.testResults.map((s) => s.startTime)),
        )
      : 0,
  };
}
