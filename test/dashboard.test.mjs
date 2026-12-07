import assert from 'node:assert/strict';
import { test } from 'node:test';
import { launchBrowser } from '../checks/run-checks.mjs';
import { startServer } from '../src/server.mjs';
import { CHECKS } from '../src/shared/checks.mjs';
import { ADMIN_ACCESS, ADMIN_HEADERS, heldRuns } from './helpers.mjs';

async function openChecksTab(page) {
  const opened = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Accessibility checks (new tab)' }).click();
  const tab = await opened;
  await tab.getByRole('heading', { name: 'Accessibility checks', level: 1 }).waitFor();
  return tab;
}

test('audience and non-admin GitHub users can only replay; the admin can run and check', { timeout: 60_000 }, async (t) => {
  const runner = heldRuns();
  let checks = 0;
  const server = await startServer({
    port: 0, ...ADMIN_ACCESS, auth: { enabled: true }, runLive: runner.runLive, save: async () => {},
    runChecks: async () => { checks++; return CHECKS.map((check) => ({ id: check.id, matchesExpected: true, measured: check.expected })); },
  });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const errors = [];
  for (const headers of [{}, { ...ADMIN_HEADERS, 'X-MS-CLIENT-PRINCIPAL-ID': '43' }]) {
    const page = await browser.newPage({ reducedMotion: 'reduce', extraHTTPHeaders: headers });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(server.origin);
    await page.getByText('Audience mode: replay existing runs. New runs and checks are admin-only.', { exact: true }).waitFor();
    assert.equal(await page.locator('[data-action="live"]:visible').count(), 0);
    assert.equal(await page.locator('#checks-body, #run-checks, iframe').count(), 0);
    const checksTab = await openChecksTab(page);
    await checksTab.getByText('Only the admin can run these checks.', { exact: true }).waitFor();
    assert.equal(await checksTab.locator('#run-checks').isVisible(), false);
    assert.equal(await checksTab.locator('#checks-body tr').count(), 8);
    await checksTab.close();
    assert.equal(await page.getByRole('button', { name: 'Stop the run', exact: true }).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Admin sign-in', exact: true }).count(), headers['X-MS-CLIENT-PRINCIPAL-ID'] ? 0 : 1);
    assert.equal(await page.getByRole('link', { name: 'Sign out', exact: true }).count(), headers['X-MS-CLIENT-PRINCIPAL-ID'] ? 1 : 0);
    for (const action of ['reference', 'last']) {
      await page.locator(`[data-demo="cascade"] [data-action="${action}"]`).click();
      await page.getByRole('button', { name: 'Skip to the end', exact: true }).click();
      await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
    }
    const statuses = await page.evaluate(() => Promise.all(['/api/live', '/api/checks'].map(async (pathname) =>
      (await fetch(pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"demo":"single"}' })).status)));
    assert.deepEqual(statuses, [403, 403]);
    await page.close();
  }
  assert.equal(runner.runs.length, 0);
  assert.equal(checks, 0);

  const admin = await browser.newPage({ reducedMotion: 'reduce', extraHTTPHeaders: ADMIN_HEADERS });
  admin.on('pageerror', (err) => errors.push(err.message));
  admin.on('dialog', (dialog) => dialog.accept());
  await admin.goto(server.origin);
  await admin.locator('[data-demo="cascade"] [data-action="live"]:enabled').waitFor();
  assert.equal(await admin.locator('[data-action="live"]:visible').count(), 3);
  assert.equal(await admin.getByRole('link', { name: 'Sign out', exact: true }).getAttribute('href'), '/.auth/logout?post_logout_redirect_uri=/');
  await admin.locator('[data-demo="cascade"] [data-action="live"]').click();
  await admin.getByRole('button', { name: 'Stop the run', exact: true }).waitFor();
  const checksTab = await openChecksTab(admin);
  await checksTab.getByRole('button', { name: 'Run the checks', exact: true }).click();
  await checksTab.getByRole('status').filter({ hasText: '8 of 8' }).waitFor();
  assert.equal(checks, 1);
  await checksTab.close();
  assert.ok(await admin.getByRole('button', { name: 'Stop the run', exact: true }).isVisible());
  await admin.setExtraHTTPHeaders({ ...ADMIN_HEADERS, 'X-MS-CLIENT-PRINCIPAL-ID': '43' });
  await admin.reload();
  await admin.getByText('Audience mode: replay existing runs. New runs and checks are admin-only.', { exact: true }).waitFor();
  assert.equal(await admin.getByRole('button', { name: 'Stop the run', exact: true }).count(), 0);
  assert.equal(await admin.locator('[data-action="live"]:visible').count(), 0);
  assert.equal(runner.runs.length, 1);
  assert.equal(runner.runs[0].signal.aborted, false);
  assert.deepEqual(errors, []);
});

test('five admin tabs stay independent, including reload, overload and cancellation', { timeout: 60_000 }, async (t) => {
  const runner = heldRuns();
  const server = await startServer({ port: 0, ...ADMIN_ACCESS, auth: { enabled: true }, runLive: runner.runLive, save: async () => {} });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const errors = [];
  const pages = await Promise.all(Array.from({ length: 6 }, async () => {
    const page = await browser.newPage({ reducedMotion: 'reduce', extraHTTPHeaders: ADMIN_HEADERS });
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto(server.origin);
    return page;
  }));
  const start = async (page) => {
    const response = page.waitForResponse((res) => res.url().endsWith('/api/live') && res.request().method() === 'POST');
    await page.locator('[data-demo="cascade"] [data-action="live"]').click();
    return response;
  };
  const responses = await Promise.all(pages.slice(0, 5).map(start));
  assert.ok(responses.every((res) => res.status() === 202));
  const runs = await Promise.all(responses.map(async (res) => (await res.json()).run));
  assert.equal(new Set(runs.map((run) => run.id)).size, 5);

  await pages[5].reload();
  assert.equal(await pages[5].getByRole('button', { name: 'Stop the run', exact: true }).count(), 0);
  assert.equal((await start(pages[5])).status(), 409);
  await pages[5].waitForFunction(() => document.querySelector('#live-note').textContent.includes('slots are busy'));
  assert.equal(await pages[5].getByRole('button', { name: 'Stop the run', exact: true }).count(), 0);

  const resumed = pages[0].waitForRequest((req) => req.url().includes(`/api/live/${runs[0].id}?after=0`));
  await pages[0].reload();
  await resumed;
  for (let i = 0; i < 5; i++) {
    const stored = await pages[i].evaluate(() => JSON.parse(sessionStorage.getItem('copilot-fusion.live-run')));
    assert.equal(stored.id, runs[i].id);
  }
  await pages[0].getByRole('button', { name: 'Stop the run', exact: true }).click();
  await pages[0].waitForFunction(() => document.querySelector('#viewer [data-role="badge"]').textContent === 'Ended with an error');
  assert.equal(runner.runs.filter((run) => run.signal.aborted).length, 1);
  assert.equal((await (await fetch(`${server.origin}/api/config`)).json()).live.activeCount, 4);

  await pages[1].locator('[data-demo="single"] [data-action="reference"]').click();
  await pages[1].getByRole('button', { name: 'Back to the live run (still running)', exact: true }).click();
  for (const run of runner.runs) run.finish();
  await Promise.all(pages.slice(1, 5).map((page) => page.waitForFunction(() =>
    document.querySelector('#viewer [data-role="badge"]').textContent === 'Finished'
    && !document.querySelector('[data-demo="cascade"] [data-action="live"]').disabled)));
  assert.equal((await (await fetch(`${server.origin}/api/config`)).json()).live.activeCount, 0);
  assert.deepEqual(errors, []);
});

test('a slow start disables repeat submissions before the first response arrives', { timeout: 30_000 }, async (t) => {
  const runner = heldRuns();
  const server = await startServer({ port: 0, ...ADMIN_ACCESS, auth: { enabled: true }, runLive: runner.runLive, save: async () => {} });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ extraHTTPHeaders: ADMIN_HEADERS });
  page.on('dialog', (dialog) => dialog.accept());
  const held = Promise.withResolvers();
  const intercepted = Promise.withResolvers();
  let starts = 0;
  await page.route('**/api/live', async (route) => {
    starts++;
    intercepted.resolve();
    await held.promise;
    await route.continue();
  });
  t.after(() => held.resolve());
  await page.goto(server.origin);
  await page.locator('[data-demo="single"] [data-action="live"]').click();
  await intercepted.promise;
  assert.ok(await page.locator('[data-demo="single"] [data-action="live"]').isDisabled());
  assert.equal(await page.locator('[data-demo="single"] [data-action="live"]').isVisible(), true);
  await page.evaluate(() => document.querySelector('[data-demo="cascade"] [data-action="live"]').click());
  held.resolve();
  await page.getByRole('button', { name: 'Stop the run', exact: true }).waitFor();
  assert.equal(starts, 1);
});

test('replay controls wait for recordings instead of dropping clicks on a slow connection', { timeout: 30_000 }, async (t) => {
  const held = Promise.withResolvers();
  const intercepted = Promise.withResolvers();
  t.after(() => held.resolve());
  const server = await startServer({ port: 0, auth: { enabled: false } });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/api/recordings', async (route) => {
    intercepted.resolve();
    await held.promise;
    await route.continue();
  });
  await page.goto(server.origin);
  await intercepted.promise;
  const replay = page.locator('[data-demo="single"] [data-action="reference"]');
  assert.ok(await replay.isDisabled());
  assert.ok(await page.locator('[data-demo="single"] [data-action="live"]').isDisabled());
  assert.equal(await page.locator('[data-demo="single"] [data-action="live"]').isVisible(), false);
  held.resolve();
  await replay.click();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
});

test('the simplified dashboard retains every interactive view and resumes a run after visiting tutorials', { timeout: 60_000 }, async (t) => {
  const runner = heldRuns();
  const server = await startServer({
    port: 0, ...ADMIN_ACCESS, auth: { enabled: true }, runLive: runner.runLive, save: async () => {},
    runChecks: async () => CHECKS.map((check) => ({ id: check.id, matchesExpected: true, measured: check.expected })),
  });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: ADMIN_HEADERS });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(server.origin);
  await page.locator('[data-demo="single"] [data-action="reference"]:enabled').waitFor();
  await page.locator('[data-demo="single"] [data-action="live"]:enabled').waitFor();
  assert.deepEqual(await page.locator('#demo-cards .tier').allTextContents(), ['Fusion Standard effort', 'Fusion Max effort', 'Fusion High effort']);
  assert.equal(await page.locator('main > section').first().getAttribute('id'), 'try');
  assert.equal(await page.locator('#demo-cards [data-action="live"]').count(), 3);
  assert.equal(await page.locator('#demo-cards [data-action="reference"]').count(), 3);
  assert.equal(await page.locator('#demo-cards [data-action="last"]').count(), 3);
  assert.equal(await page.locator('#run-details').isVisible(), false);
  const button = await page.locator('[data-demo="single"] [data-action="live"]').boundingBox();
  assert.ok(button.y + button.height < 900, 'Live controls should be on the first desktop screen.');

  await page.locator('[data-demo="cascade"] [data-action="reference"]').click();
  await page.getByRole('button', { name: 'Skip to the end', exact: true }).click();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
  await page.locator('#run-details > summary').click();
  assert.ok(await page.locator('[data-slot="request"]').innerText());
  assert.match(await page.locator('[data-slot="plan"]').innerText(), /Cascade/);
  assert.equal(await page.locator('.pattern-row.active').getAttribute('data-pattern'), 'cascade');
  assert.equal(await page.locator('#token-prices tr').count(), 4);
  assert.match(await page.locator('#token-prices').innerText(), /Not recorded/);

  const checksTab = await openChecksTab(page);
  checksTab.on('pageerror', (err) => errors.push(err.message));
  const snippet = checksTab.locator('#checks-body details').first();
  await snippet.locator('summary').click();
  await checksTab.waitForFunction(() => document.querySelector('#checks-body details').dataset.loaded === '1');
  assert.match(await snippet.locator('code').textContent(), /page\.evaluate/);
  await checksTab.getByText('Preview the demo page', { exact: true }).click();
  assert.ok(await checksTab.getByTitle('Demo page with accessibility problems built in').isVisible());
  await checksTab.close();
  assert.ok(await page.locator('#viewer .badge.done').isVisible());

  await page.locator('#cost summary').filter({ hasText: 'Pre-launch examples (historical pricing)' }).click();
  assert.ok(await page.locator('#reference-costs table').isVisible());
  await page.locator('#cost summary').filter({ hasText: /^Saved live runs$/ }).click();
  assert.ok(await page.locator('#live-costs table').isVisible());
  await page.locator('#live-costs').getByRole('button', { name: /^Replay/ }).first().click();
  await page.getByRole('button', { name: 'Skip to the end', exact: true }).click();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
  await page.locator('[data-demo="single"] [data-action="last"]').click();
  await page.getByRole('button', { name: 'Skip to the end', exact: true }).click();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();

  const starting = page.waitForResponse((res) => res.url().endsWith('/api/live') && res.request().method() === 'POST');
  await page.locator('[data-demo="single"] [data-action="live"]').click();
  const { run } = await (await starting).json();
  await page.getByRole('button', { name: 'Stop the run', exact: true }).waitFor();
  await page.getByRole('navigation').getByRole('link', { name: 'Tutorials', exact: true }).click();
  await page.getByRole('heading', { name: 'Copilot Fusion tutorials', exact: true }).waitFor();
  assert.equal(await page.locator('script').count(), 0);
  assert.equal(runner.runs[0].signal.aborted, false);
  assert.equal((await (await fetch(`${server.origin}/api/config`)).json()).live.activeCount, 1);
  const resumed = page.waitForRequest((req) => req.url().includes(`/api/live/${run.id}?after=0`));
  await page.getByRole('navigation').getByRole('link', { name: 'Back to demos', exact: true }).click();
  await resumed;
  await page.getByRole('button', { name: 'Stop the run', exact: true }).waitFor();
  assert.equal((await page.evaluate(() => JSON.parse(sessionStorage.getItem('copilot-fusion.live-run')))).id, run.id);
  runner.runs[0].finish();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
  await page.evaluate(() => { location.hash = 'testing'; });
  await page.waitForURL(`${server.origin}/checks.html`);
  assert.deepEqual(errors, []);
});

test('a Single workflow with browser tools replays its tool calls without inventing a pass', async (t) => {
  const server = await startServer({ port: 0, auth: { enabled: false } });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 320, height: 780 } });
  await page.route('**/api/recordings/reference-single-max', (route) => route.fulfill({ json: {
    title: 'Phase-free audit', source: 'live', events: [
      { t: 0, type: 'run.started', data: { tier: 'High', prompt: 'Test this page', model: 'fusion' } },
      { t: 1, type: 'session.fusion_resolved', data: { pattern: 'single', phasePlan: [], primaryModel: 'solver' } },
      { t: 2, type: 'tool.execution_start', data: { toolCallId: '1', toolName: 'browser_snapshot', phaseId: null } },
      { t: 3, type: 'tool.execution_complete', data: { toolCallId: '1', success: true } },
      { t: 4, type: 'assistant.usage', data: { model: 'solver', totalNanoAiu: 500000000 } },
      { t: 5, type: 'run.finished', data: { ok: true } },
    ],
  } }));
  await page.goto(server.origin);
  await page.locator('[data-demo="single"] [data-action="reference"]').click();
  await page.locator('#viewer .badge.done').waitFor();
  assert.deepEqual(await page.getByRole('list', { name: 'Tool calls', exact: true }).locator('code').allTextContents(), ['browser_snapshot']);
  assert.equal(await page.locator('#viewer .pass').count(), 0);
  assert.ok(await page.getByRole('region', { name: 'Run cost breakdown' }).getByRole('table').isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('a pre-launch tab resumes its live run and migrates its storage key', { timeout: 30_000 }, async (t) => {
  const runner = heldRuns();
  const server = await startServer({ port: 0, ...ADMIN_ACCESS, auth: { enabled: true }, runLive: runner.runLive, save: async () => {} });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce', extraHTTPHeaders: ADMIN_HEADERS });
  await page.goto(server.origin);
  const { run } = await (await fetch(`${server.origin}/api/live`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS }, body: JSON.stringify({ demo: 'single' }),
  })).json();
  await page.evaluate((saved) => sessionStorage.setItem('hydrafusion.live-run', JSON.stringify(saved)), run);
  const resumed = page.waitForRequest((req) => req.url().includes(`/api/live/${run.id}?after=0`));
  await page.reload();
  await resumed;
  await page.getByRole('button', { name: 'Stop the run', exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => ({
    current: JSON.parse(sessionStorage.getItem('copilot-fusion.live-run')),
    legacy: sessionStorage.getItem('hydrafusion.live-run'),
  })), { current: { id: run.id, title: run.title }, legacy: null });
  assert.equal(runner.runs.length, 1, 'Resuming must not start another billable run');
  runner.runs[0].finish();
  await page.locator('#viewer [data-role="badge"]').filter({ hasText: /^Finished$/ }).waitFor();
});

test('workshop pages fit narrow screens, including checks opened from the old bookmark', { timeout: 30_000 }, async (t) => {
  const server = await startServer({ port: 0, auth: { enabled: false } });
  t.after(() => server.close());
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const pathname of ['/', '/tutorials.html', '/#testing']) {
      await page.goto(`${server.origin}${pathname}`, { waitUntil: 'networkidle' });
      if (pathname === '/#testing') await page.waitForURL(`${server.origin}/checks.html`);
      await page.evaluate(() => {
        for (const details of document.querySelectorAll('details:not([hidden])')) details.open = true;
      });
      const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert.ok(dimensions.content <= dimensions.viewport, `${pathname} overflows at ${width}px: ${JSON.stringify(dimensions)}`);
      const brokenAnchors = await page.locator('a[href^="#"]').evaluateAll((links) =>
        links.filter((link) => !document.getElementById(link.hash.slice(1))).map((link) => link.hash));
      assert.deepEqual(brokenAnchors, []);
    }
  }
});
