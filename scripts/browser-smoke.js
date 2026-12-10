import { chromium, expect } from '@playwright/test';
import { existsSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { startMongo } from './local-mongo.js';
import { createApp } from '../server/src/app.js';
const mongo = await startMongo();
let server, browser;
try {
  await mongoose.connect(mongo.getUri('browser_smoke'));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  // The smoke server accepts the known browser origin through the normal application middleware.
  server.on(
    'request',
    createApp({ secret: randomBytes(32).toString('hex'), origin }),
  );
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 920 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => {
    if (process.env.CAPTURE_SCREENS === '1') {
      mkdirSync('docs/screenshots', { recursive: true });
      await page.screenshot({
        path: 'docs/screenshots/' + name + '.png',
        animations: 'disabled',
      });
    }
  };
  const btn = (name, root = page) =>
    root.getByRole('button', { name, exact: true });
  const fill = (label, value) =>
    page.getByLabel(label, { exact: true }).fill(value);
  const tab = (name) =>
    btn(
      name,
      page.getByRole('navigation', { name: 'Candidate sections' }),
    ).click();
  await page.goto(origin);
  await expect(page.getByText('Welcome back')).toBeVisible();
  await shot('sign-in');
  await btn('New to ReleaseProof? Create an account').click();
  await fill('Name', 'Release reviewer');
  await fill('Email address', 'browser@example.test');
  await fill('Password', randomBytes(24).toString('hex'));
  await btn('Create account').click();
  await btn('New project').click();
  await fill('Name', 'Browser verification');
  await btn('Create project').click();
  await page.getByRole('link', { name: 'Components', exact: true }).click();
  for (const [name, dir, dep] of [
    ['Core', 'src/core', false],
    ['Web', 'client', true],
  ]) {
    await btn('New component').click();
    await fill('Name', name);
    await fill('Repository directories (one per line)', dir);
    if (dep)
      await page.getByRole('checkbox', { name: 'Core', exact: true }).check();
    await btn('Create component').click();
    await expect(
      page.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole('link', { name: 'Releases', exact: true }).click();
  await btn('New candidate').click();
  await fill('Candidate title', 'Component update');
  await fill('Release version', '1.0.0');
  await fill('Base commit', 'aaaaaaa');
  await fill('Target commit', 'bbbbbbb');
  await btn('Create candidate').click();
  await btn('Import changes').click();
  await fill('Changed files', 'M\tsrc/core/update.js');
  await btn('Analyze changes').click();
  await expect(
    page.getByText('src/core/update.js', { exact: true }),
  ).toBeVisible();
  await shot('change-analysis');
  await tab('policies');
  await expect(btn('Mark ready for review')).toBeDisabled();
  async function supply() {
    await tab('evidence');
    for (const name of [
      'Passing tests · Core',
      'Passing tests · Web',
      'Document rollback procedure',
    ]) {
      await btn('Submit evidence for ' + name).click();
      if (name.startsWith('Passing'))
        await page
          .getByLabel('Vitest JSON report')
          .setInputFiles('examples/test-reports/graph-vitest.json');
      else
        await fill(
          'Rollback procedure',
          'Redeploy the previous verified build and check health.',
        );
      await btn(
        name.startsWith('Passing') ? 'Import evidence' : 'Save evidence',
      ).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  }
  await supply();
  await shot('evidence');
  await tab('policies');
  await btn('Mark ready for review').click();
  await btn('Confirm').click();
  await expect(btn('Record release')).toBeEnabled();
  await shot('policies');
  await btn('Edit candidate').click();
  await fill('Target commit', 'ccccccc');
  await btn('Save changes').click();
  await expect(
    page.getByText(/historical evidence items belong/),
  ).toBeVisible();
  await expect(btn('Mark ready for review')).toBeDisabled();
  await shot('stale-evidence');
  await supply();
  await tab('Readiness report');
  await expect(
    page.getByText('Release-readiness report', { exact: true }),
  ).toBeVisible();
  await shot('readiness-report');
  const download = page.waitForEvent('download');
  await btn('Download JSON').click();
  expect((await download).suggestedFilename()).toBe(
    'releaseproof-revision-2.json',
  );
  await tab('policies');
  await btn('Mark ready for review').click();
  await btn('Confirm').click();
  await btn('Record release').click();
  await btn('Confirm').click();
  await expect(page.getByText('released', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Projects', exact: true }).click();
  await btn('Load synthetic example').click();
  await expect(page.getByText('Session renewal').first()).toBeVisible();
  await shot('overview');
  await page.getByRole('link', { name: 'Components', exact: true }).click();
  await expect(page.getByText('Admin console')).toBeVisible();
  await shot('component-registry');
  await page
    .getByRole('link', { name: 'Dependency graph', exact: true })
    .click();
  await expect(page.locator('.react-flow__node')).toHaveCount(7);
  await shot('dependency-graph');
  await page.setViewportSize({ width: 390, height: 844 });
  await btn('Toggle navigation').click();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Release overview' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  console.log(
    'Browser smoke passed: registration → project → linked components → Git import → current evidence → ready → revision → stale → fresh evidence → release → report download, synthetic overview and mobile navigation.',
  );
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  await mongoose.disconnect();
  await mongo.stop();
}
