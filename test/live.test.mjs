import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { CopilotClient } from '@microsoft/copilot-sdk';
import { browserServerConfig, runLiveDemo } from '../src/live.mjs';
import { RUNS_DIR } from '../src/paths.mjs';
import { DEMOS, effortLabel } from '../src/shared/demos.mjs';

test('live cards select v2 Fusion tiers, isolate MCP and retain the price units for planned critics', async (t) => {
  const proto = CopilotClient.prototype;
  t.mock.method(proto, 'start', async () => {});
  t.mock.method(proto, 'stop', async () => {});
  t.mock.method(proto, 'listModels', async () => ['reviewer', 'solver'].map((id) => ({
    id, name: id, billing: { tokenPrices: { inputPrice: 500, batchSize: 1000 } },
  })));
  t.mock.getter(proto, 'rpc', () => ({
    models: { listTokenPriceUnits: async () => ({ units: [{ modelId: 'reviewer', unit: 'nano_aiu' }, { modelId: 'solver', unit: 'ai_credits' }] }) },
    mcp: { config: { list: async () => ({ servers: { personal: {}, browser: {}, workshop: {} } }) } },
  }));
  const tiers = [];
  t.mock.method(proto, 'createSession', async (options) => {
    tiers.push(options.github.capi.fusionTier);
    assert.equal(options.model, 'fusion');
    const browserRequest = (serverName) => options.permissions.onRequest({ kind: 'mcp', serverName }).kind;
    assert.equal(browserRequest('browser'), 'reject');
    if (options.github.capi.fusionTier === 'standard') {
      assert.deepEqual(options.tools.availableTools, []);
      assert.deepEqual(options.mcp.servers, {});
      assert.deepEqual(options.mcp.disabledServers, ['personal', 'browser', 'workshop']);
      assert.equal(browserRequest('workshop'), 'reject');
    } else {
      assert.deepEqual(options.mcp.disabledServers, ['personal', 'browser']);
      assert.deepEqual(Object.keys(options.mcp.servers), ['workshop']);
      assert.ok(options.mcp.servers.workshop.tools.includes('browser_snapshot'));
      assert.equal(browserRequest('workshop'), 'approve-once');
    }
    assert.equal(options.permissions.onRequest({ kind: 'shell' }).kind, 'reject');
    return {
      on(listener) { listener({ type: 'session.fusion_resolved', data: { primaryModel: 'solver', critics: [{ model: 'reviewer', phaseId: 'c1' }] } }); },
      sendAndWait: async () => {}, disconnect: async () => {},
    };
  });
  for (const demo of DEMOS) {
    const run = await runLiveDemo(demo, { auth: { enabled: true, useLoggedInUser: false } });
    assert.equal(run.events.at(-1).data.ok, true, run.events.at(-1).data.error);
    assert.equal(run.events[0].data.models.reviewer.prices.input, 0.0005);
    assert.equal(run.events[0].data.models.solver.prices.input, 500000);
  }
  assert.deepEqual(tiers, ['standard', 'max', 'high']);
  assert.equal(effortLabel('Default'), 'Fusion High effort');
});

test('same-demo runs in the same millisecond have distinct recording IDs', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-10-20T12:00:00Z') });
  const recordings = await Promise.all(Array.from({ length: 10 }, () => runLiveDemo(DEMOS[0], { auth: { enabled: false } })));
  assert.equal(new Set(recordings.map((recording) => recording.id)).size, 10);
  for (const recording of recordings) {
    assert.match(recording.id, /^2026-10-20_12-00-00-single-[0-9a-f-]{36}$/);
    assert.equal(recording.events.at(-1).data.ok, false, 'ID test must not start a billable run');
  }
});

test('browser sessions use isolated profiles and separate output directories', () => {
  const pageUrl = 'http://127.0.0.1:4173/demo-page/';
  const first = browserServerConfig(pageUrl, 'first-run');
  const second = browserServerConfig(pageUrl, 'second-run');
  const output = (config) => config.args[config.args.indexOf('--output-dir') + 1];
  assert.ok(first.args.includes('--isolated'));
  assert.ok(second.args.includes('--isolated'));
  assert.equal(output(first), path.join(RUNS_DIR, 'playwright-mcp', 'first-run'));
  assert.equal(output(second), path.join(RUNS_DIR, 'playwright-mcp', 'second-run'));
  assert.notEqual(output(browserServerConfig(pageUrl)), output(browserServerConfig(pageUrl)));
  assert.equal(first.args[first.args.indexOf('--allowed-origins') + 1], new URL(pageUrl).origin);
});

test('Fusion browser settings take precedence while legacy environment names still work', (t) => {
  const names = ['FUSION_BROWSER', 'FUSION_HEADED', 'HF_BROWSER', 'HF_HEADED'];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const [name, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  delete process.env.FUSION_BROWSER;
  delete process.env.FUSION_HEADED;
  process.env.HF_BROWSER = 'msedge';
  process.env.HF_HEADED = '1';
  const legacy = browserServerConfig();
  assert.equal(legacy.args[legacy.args.indexOf('--browser') + 1], 'msedge');
  assert.ok(!legacy.args.includes('--headless'));
  process.env.FUSION_BROWSER = 'chromium';
  process.env.FUSION_HEADED = '';
  const current = browserServerConfig();
  assert.equal(current.args[current.args.indexOf('--browser') + 1], 'chromium');
  assert.ok(current.args.includes('--headless'));
});
