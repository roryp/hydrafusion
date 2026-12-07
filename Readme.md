# GitHub Copilot Fusion accessibility workshop

GitHub Copilot Fusion is a generally available model router and orchestrator, not a single model. It combines Project HydraFusion's multi-model orchestration with Copilot's automatic model selection. In this workshop, you'll use it to inspect a page with accessibility problems built in, watch the models work, and compare their results and costs.

**Workshop update: December 7, 2026.** Choose **Copilot Fusion** in a supported client's model picker, then choose an effort level. The [Fusion guide](https://docs.github.com/en/copilot/concepts/models/copilot-fusion) lists these selectable tiers:

| Effort | What it does | Plans |
|---|---|---|
| Standard | Selects one model for everyday work | All Copilot plans |
| High | Can add review passes for harder tasks | Pro+, Max, Business, Enterprise |
| Max | Prioritizes the most capable models for demanding reasoning | Pro+, Max, Business, Enterprise |

Fusion is available in VS Code, Visual Studio, JetBrains IDEs, Copilot CLI, the Copilot app, GitHub.com and GitHub Mobile. **Fusion Fast** is automatic in VS Code inline chat, not a fourth picker option. Organization and enterprise policies can narrow the model pool or make a tier unavailable.

The [November 17 Fusion update](https://github.blog/changelog/2026-11-17-github-copilot-fusion-updates-more-availability-benchmarks-and-models/) added MAI Code 2 to Standard, GPT-6.1 Terra to High and Claude Sonnet 5.5 to Max. These are candidates, not fixed routes. GitHub also reported a 71.2% resolution rate for Max on Terminal-Bench 4.1. That measures terminal tasks, not the accuracy or cost of this accessibility audit.

**Local models (opt-in preview):** Standard can choose an eligible on-device model in supported clients. The [local routing announcement](https://github.blog/changelog/2026-10-28-github-copilot-fusion-now-supports-selection-of-local-models/) describes managed MAI Code 1.1 Flash on supported Windows devices and manually configured models such as Qwen3.8 Flash Next in the CLI. Routing still happens in the cloud. The hosted workshop does not use a participant's hardware.

**Open the demo:** [Start a local dashboard](#run-your-own-copy-locally), or use the Azure dashboard URL supplied by your facilitator.

**Workshop slides:** [Download the editable PowerPoint](slides/copilot-fusion-101.pptx) with speaker notes, current plan availability, and measured December runs. The [October launch PDF](slides/copilot-fusion-101.pdf) is archived for comparison.

Audience members replay existing recordings without spending AIU. Only the GitHub admin can start live audits or run the fixed checks. Follow the SDK and browser-tool code, and optionally host the workshop on Azure.

1. [Open the app](#1-open-the-app)
2. [Explore a recorded run](#2-explore-a-recorded-run)
3. [Measure the page without AI](#3-measure-the-page-without-ai)
4. [Run an AI-driven audit](#4-run-an-ai-driven-audit)
5. [Follow the SDK and browser tools](#5-follow-the-sdk-and-browser-tools)
6. [Host a five-person workshop on Azure](#6-host-a-five-person-workshop-on-azure)

## 1. Open the app

For a hosted workshop, open your facilitator's dashboard URL; no local setup or sign-in is needed for replays. The main page shows demos, recordings and costs. **Accessibility checks** opens the preview, snippets and results in a separate tab without interrupting a replay. **Tutorials** opens a short workshop on Copilot Fusion and the browser tools.

### Run your own copy locally

You need:

- Node.js **22.12 or later**.
- Google Chrome for the browser tools and accessibility checks.
- For live runs, a GitHub account with Copilot and model policies that allow Copilot Fusion. Sign in with the Copilot CLI, or set the `COPILOT_GITHUB_TOKEN` environment variable to a token with Copilot access. Do not put the token in source files.

From the repository folder:

```sh
npm install
npm start
```

Open http://127.0.0.1:4173/ and leave the terminal running. The local dashboard is replay-only; use the terminal commands below for new runs and checks on your own machine. Hosted admin sign-in uses Azure's built-in GitHub authentication.

## 2. Explore a recorded run

**Goal:** recognise the three patterns before spending AIU.

1. On the **Single** card, select **Replay reference run**.
2. Watch the workflow, passes, answer and cost appear. Use **Skip to the end** if needed.
3. Repeat with **Critique** and **Cascade**.
4. Expand **Routing, pattern and token details** to inspect the selected route and pass states.
5. Under **Saved runs and costs**, read the dated **Latest measured runs** table first. It shows SDK-reported charges for three different workshop prompts, not tier prices. Open **Saved live runs** for replays or **Pre-launch examples (historical pricing)** for the original reference costs.

Look for these differences:

| Pattern | What happens |
|---|---|
| Single | One solver does the work |
| Critique | A solver drafts, independent critics can review in parallel, and the solver uses their combined feedback to revise if needed |
| Cascade | A solver answers, a judge scores it, and a stronger model repairs it if needed |

Reference recordings may not include every router score or token-level detail. The bundled recordings predate general availability and retain their original SDK identifiers, tier labels and charges. The old Default tier corresponds to Fusion High; it does not mean Fusion Standard. Their models and prices are historical examples, not a promise of what a new run will use.

You can also replay all three in a separate terminal, without spending AIU:

```sh
npm run demo -- all --replay reference
```

## 3. Measure the page without AI

**Goal:** establish a measured baseline for the model's audit.

**Hosted dashboard: admin-only.** Sign in with GitHub using **Admin sign-in** first. Audience members can read the expected results and snippets, but cannot execute the checks.

1. Select **Accessibility checks** in the dashboard navigation. In the new tab, expand **Preview the demo page**. The page is intentionally inaccessible.
2. Select **Run the checks**.
3. Compare **Measured now** with **Built into the demo page**.
4. Open **Show the snippet** on a row to inspect the code behind the result.

This button runs **eight prewritten checks directly through Playwright**: contrast, language and landmarks, heading order, keyboard navigation, reflow, motion, accessible names, and an axe-core scan. It **does not call Copilot or spend AIU**.

The runner is in [checks/run-checks.mjs](checks/run-checks.mjs), and the axe-core scan is in [checks/08-axe.js](checks/08-axe.js). To run the same suite from a terminal:

```sh
npm run checks
```

**Expected result:** all eight checks find the problems built into the page. "8 of 8" means the checks detected those problems, **not** that the page passes accessibility requirements.

## 4. Run an AI-driven audit

**Goal:** compare an AI-selected investigation with the fixed checks.

**Hosted dashboard: admin-only.** Only the configured GitHub admin sees **Run live**. Audience members use the replay buttons instead.

**Live runs spend the host's Copilot AI credits**, not each participant's. The tables label these credits **AIU**, the unit used in the recordings.

There is no separate Fusion charge. GitHub bills the models used and lists a **30% discount on model costs for paid plans through December 31, 2026** in its [billing guidance](https://docs.github.com/en/copilot/concepts/models/copilot-fusion#billing-for-copilot-fusion). The app shows SDK-reported charges; it doesn't apply a discount itself or reprice recordings. For account-level reporting rather than one workshop run, the [December 2 billing API update](https://github.blog/changelog/2026-12-02-per-model-token-breakdown-in-the-ai-usage-rest-api/) adds per-model raw token counts, generally from December 1. Those counts are not discounted charges.

The cards send these prompts in fresh sessions:

| Demo card | Effort | Prompt |
|---|---|---|
| Single | Fusion Standard | In one sentence, what does WCAG 1.1.1 require? No tools. |
| Critique | Fusion Max | Audit this page for WCAG 2.2 AA. Don't change any files. List each problem and the rule it breaks. |
| Cascade | Fusion High | quickly test this page with the browser tools |

Single now uses Standard so it works on every plan with Fusion access. Its historical replays retain the effort originally used. High and Max can still select Single; a card name never forces the router to choose a review pattern.

1. Try **Run live** on **Single** first to see a short text-only request. It does not audit the page.
2. Run **Cascade** to let the model inspect the demo page with browser tools.
3. Watch the tool calls and passes, then compare the answer with the measured problems from step 3.
4. Try **Critique** for a deeper audit at Max effort. Allow several minutes for a long audit.
5. Compare costs and replay the saved results without starting more model requests.

The card names describe the patterns the prompts tend to get. **Copilot Fusion's router decides the actual pattern**, so always read the workflow shown in the viewer.

The live model chooses its own checks; it does not automatically rerun the eight fixed snippets. Ask whether its findings are backed by measurements, which problems it missed, and whether extra passes improved the answer.

You can stop a live run, replay a recording while it continues, or visit **Tutorials** and return with **Back to demos**. Returning in the same tab resumes that tab's live run.

For the terminal equivalent, the following starts all three demos live and **spends AIU**:

```sh
npm run demo -- all
```

Neither the model's audit nor the fixed checks establishes complete WCAG compliance. Keep manual keyboard and screen-reader testing in your process.

## 5. Follow the SDK and browser tools

**Goal:** understand which part sends prompts, which part makes decisions, and which part performs the browser actions.

### The JavaScript stack

The app uses **plain JavaScript running on Node.js**. No JavaScript framework is needed to call the SDK: there is no React, Next.js or Express.

| Layer | Technology | Code |
|---|---|---|
| Dashboard | HTML, CSS and vanilla JavaScript | [public/app.js](public/app.js) |
| Web server | Node.js 22 and its built-in HTTP server | [src/server.mjs](src/server.mjs) |
| Copilot sessions | Microsoft Copilot SDK v2 (`@microsoft/copilot-sdk`) | [src/live.mjs](src/live.mjs) |
| Browser tools | Playwright MCP controlling Chrome | [src/browser-mcp.mjs](src/browser-mcp.mjs) |

![The dashboard talks to a Node.js server and Copilot SDK in an Azure Container App. The SDK connects to GitHub Copilot Fusion, while Playwright drives headless Chrome to test the demo page.](docs/architecture.png)

### Trace a live request

1. The dashboard sends `POST /api/live` using `fetch()`.
2. The server checks the limits and calls `runLiveDemo` in the background.
3. The live runner creates a Copilot client and a new session, then sends the prompt. For the browser-based demos, it also attaches the demo page's URL.
4. SDK events report progress, answers, tool calls and usage. The dashboard long-polls `GET /api/live/:id?after=n` to display them as they arrive.
5. The server saves the finished run for replay.

Here is the core SDK call sequence, simplified. The options, handler and timeout come from the live runner:

```javascript
import { CopilotClient, RuntimeConnection } from '@microsoft/copilot-sdk';

const client = new CopilotClient({
  mode: 'coding-agent',
  runtime: RuntimeConnection.forSpawnedStdio({ env: withoutAppSecrets(process.env) }),
  github: githubAuth,
});
await client.start();

try {
  const session = await client.createSession({
    ...sessionOptions,
    model: 'fusion',
    github: { capi: { fusionTier: 'high' } },
  });
  session.on(onEvent);
  await session.sendAndWait({ prompt: demo.prompt }, RUN_TIMEOUT_MS);
} finally {
  await client.stop();
}
```

Each live run gets its own session and child runtime. [SDK v2](https://github.com/microsoft/copilot-sdk/releases/tag/v2.0.0) defaults to running in the host process; this server explicitly uses spawned stdio so it can filter the child's environment and stop one run independently. Browser tools live under `mcp.servers`; `permissions.onRequest` enforces read-only access.

### SDK and replay compatibility

New runs request `model: 'fusion'` with `github.capi.fusionTier` set to `standard`, `high` or `max`. They do not force preview rollout flags or pin any of the announced models. A Single turn can report the chosen model and usage without emitting separate phase events. In Critique, reviewers are identified by phase ID, not model name: two critics can use the same model.

Recorded events and original recording titles remain unchanged so their routing, models and billing can still be inspected faithfully. The viewer translates the old Default effort label to Fusion High. Existing tabs migrate their saved live-run pointer to `copilot-fusion.live-run` when resumed.

![A live request creates a Copilot session, sends the prompt and shared page, executes browser tools, receives the model's answer and usage, and saves the events while the dashboard follows them by long polling.](docs/sequence.png)

### How the model tests accessibility

**The SDK doesn't test accessibility itself.** It connects the model to tools through **MCP (Model Context Protocol)**.

The session configuration in [src/live.mjs](src/live.mjs) includes:

```javascript
mcp: {
  servers: { workshop: browserServerConfig(pageUrl, id) }
}
```

The two audit cards register Playwright under `workshop`, not the provider-reserved `browser` namespace. The text-only Single card has no tools. When an audit requests a tool, Playwright performs the action in Chrome and returns its observations to the model. A Single workflow can use tools without emitting separate passes; the viewer lists those calls under **Tool calls**.

| Model requests | What actually happens |
|---|---|
| `browser_navigate` | Chrome opens the demo page |
| `browser_snapshot` | Returns accessible roles, names and page structure |
| `browser_press_key` | Tests keyboard navigation |
| `browser_evaluate` | Executes JavaScript in the page to measure or inspect it |
| `browser_resize` | Checks behaviour at narrow viewport widths |

The browser runs on the machine hosting the app: your machine locally, or the Container App in Azure. It is not controlling your personal VS Code browser window.

**The SDK and GitHub token stay on the server.** The dashboard never receives the token, and VS Code does not need to be running.

## 6. Host a five-person workshop on Azure

This is the facilitator step. Skip deployment if you're using an existing hosted demo.

### Deploy the app

You need an Azure subscription, the Azure Developer CLI (`azd`) and the GitHub CLI (`gh`), both signed in. The GitHub account needs Copilot with policies that allow Copilot Fusion.

```sh
azd up
```

Open the dashboard URL printed after deployment. The [preprovision hook](infra/hooks/preprovision.mjs) uses your GitHub CLI sign-in unless you've supplied a fine-grained token or a GitHub App installation token.

If a new environment cannot create a user-assigned managed identity, run `azd env set AZURE_REGISTRY_IDENTITY system` before `azd up`. The template provisions the app with its public placeholder first, then grants the app's own identity `AcrPull` on the private registry before deploying the workshop image. Neither mode needs registry passwords. Leave the setting unchanged for an existing deployment.

**Organization-billed alternative:** GitHub made [server-to-server Copilot authentication generally available on December 3](https://github.blog/changelog/2026-12-03-github-copilot-server-to-server-authentication-is-now-generally-available/). An organization owner can allow an installed GitHub App with read-only **Copilot Requests** permission. Supply its installation token via `COPILOT_GITHUB_TOKEN`; live inference is then billed to that organization under its policies. Installation tokens expire after one hour. The workshop does **not** mint or renew them: supply a fresh token before starting a terminal run or rotate it in the hosted service. See the [setup and refresh instructions](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/server-to-server-tokens). This does not grant anyone dashboard admin access.

**Audience access is replay-only.** Live runs, live-run controls and accessibility-check execution are protected by the server, not just hidden buttons. Signing in with another GitHub account does not grant admin access.

### Enable GitHub admin sign-in

Until GitHub sign-in is configured, the dashboard stays replay-only even if a Copilot token is present.

1. [Create a GitHub OAuth app](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app). Use the deployed dashboard's HTTPS URL as the homepage, and append `/.auth/login/github/callback` for its authorization callback URL.
2. Set its client ID and secret in the azd environment, not in source files:

   ```sh
   azd env set GITHUB_OAUTH_CLIENT_ID "<client-id>"
   azd env set GITHUB_OAUTH_CLIENT_SECRET "<client-secret>"
   azd provision
   azd deploy
   ```

3. Select **Admin sign-in** on the dashboard. The sole admin defaults to **roryp**, GitHub user ID `6388864`, configured by the `adminGitHubId` parameter in [infra/main.bicep](infra/main.bicep). Access follows the stable ID, not a changeable username.

[Azure Easy Auth](https://learn.microsoft.com/en-us/azure/container-apps/authentication-github) handles login and session cookies. It allows anonymous browsing so audience replays stay public. Only Azure's authenticated GitHub identity is trusted by the API. Do not set `AZURE_AUTH_ENABLED=true` on a server without Azure Easy Auth; local dashboards intentionally do not trust identity headers.

### Where "headless Chrome inside Azure" is configured

Chrome is **not a separate Azure service**. It is an ordinary browser process, without a visible window, inside the same container as Node.js and the Copilot SDK.

1. **Install Chrome in the image.** The [Dockerfile](Dockerfile) includes this installation command, which adds Chrome and its required Linux libraries:

   ```dockerfile
   RUN npx --yes playwright@1.64.0 install --with-deps chrome
   ```

2. **Launch it headless.** `browserServerConfig` in [src/live.mjs](src/live.mjs) defaults to `chrome`, uses an isolated browser profile, and adds:

   ```javascript
   if (!(process.env.FUSION_HEADED ?? process.env.HF_HEADED)) args.push('--headless');
   ```

   `FUSION_HEADED` is not set in the Azure deployment, so live browser tools run headless. Set `FUSION_HEADED=1` locally for a visible browser, or `FUSION_BROWSER=chromium` to use Playwright's installed Chromium. The old `HF_HEADED` and `HF_BROWSER` variables remain compatibility aliases; the new names take precedence. The SDK starts the local [browser-mcp.mjs](src/browser-mcp.mjs) process, which runs Playwright MCP and controls Chrome.

3. **Deploy that image to Azure.** [azure.yaml](azure.yaml) configures the web service as:

   ```yaml
   host: containerapp
   docker:
     path: ./Dockerfile
     remoteBuild: true
   ```

The fixed **Run the checks** path uses the same installed Chrome through Playwright directly; its browser launch is also headless by default.

### Set expectations and limits

The default deployment admits **five independent admin live runs at once**, with a **100-start daily cap**. Audience members cannot start any. Each run has its own Copilot session, isolated browser and output directory, and unique recording ID. Each admin tab follows only its own run, including after a reload.

A sixth start receives a busy message without starting a model request. Replays remain available. Simultaneous requests for the fixed accessibility checks share one in-flight execution instead of launching duplicate browsers.

| Setting | Local default | Azure default |
|---|---|---|
| `LIVE_RUN_CONCURRENCY_LIMIT` | 5 | 5 |
| `LIVE_RUN_DAILY_LIMIT` | 0 (unlimited) | 100 |
| Compute | Your machine | One warm replica, 2 vCPU / 4 GiB |

The Azure limits are the `liveRunConcurrencyLimit` and `liveRunDailyLimit` parameters in [infra/main.bicep](infra/main.bicep).

Keep these constraints in mind:

- **Model capacity:** Copilot Fusion uses GitHub Copilot, not an Azure OpenAI or Foundry model deployment. There is no Azure model TPM setting to raise. Copilot usage allowances and rate limits apply across all users; extra container replicas don't increase them. See [Copilot usage limits](https://docs.github.com/en/copilot/concepts/billing-and-usage/individuals/usage-limits).
- **Spending:** the daily cap limits starts, not tokens or AIU spend. Keep recordings ready as a fallback.
- **Restarts:** limits and live events are in memory, and new recordings are on temporary container storage. Restarting or deploying resets the counter and loses live state and new recordings; bundled recordings remain. Finish active demos before deploying.
- **Scaling out:** keep one replica unless you first move run ownership, events, admission limits and recordings to shared storage and route poll/stop requests to the owning worker.

### Verify before participants join

Run the automated tests locally. They cover anonymous and non-admin replay-only access, plus five admin tabs with a fake model, and spend no AIU; Chrome or Edge must be installed.

```sh
npm test
```

To test your real Azure endpoint, sign in as the admin first. In browser developer tools, copy only the value of the `AppServiceAuthSession` cookie, then set it in your terminal environment (PowerShell example). Treat it as a secret; do not share or commit it.

```powershell
$env:FUSION_ADMIN_SESSION = Get-Clipboard
npm run test:load -- https://your-app.azurecontainerapps.io 5
Remove-Item Env:FUSION_ADMIN_SESSION
```

**This spends AIU and can take several minutes.** Run it when no visitors have active runs, with enough daily allowance and a user count equal to the deployed concurrency limit.

The test exercises five simultaneous admin Critique/Cascade runs, rejects a sixth start without consuming allowance, reloads a tab, replays a recording as an anonymous visitor, and requests all eight accessibility checks as the admin. It requires successful answers, separate replayable recordings, no session or dashboard errors, and a health-response p95 below three seconds.

Results include timings and AIU usage as JSON. The test stops its unfinished runs on failure.

### Clean up after the workshop

Stop a local server with **Ctrl+C**. To remove the resources created for your Azure workshop environment:

```sh
azd down
```

## Further reading

- Use **Tutorials** in the dashboard for the short workshop on Copilot Fusion, live runs and replays, and the browser tools; the page source is [public/tutorials.html](public/tutorials.html). After a dashboard change, run `npm run screenshots` to retake its screenshots in [public/images/tutorial](public/images/tutorial). It replays recordings and runs the fixed checks, so it spends no AIU.
- Edit the architecture diagram in [docs/architecture.excalidraw](docs/architecture.excalidraw) and the request sequence in [docs/sequence.mmd](docs/sequence.mmd). The tutorials page uses a copy of the architecture PNG in [public/images/tutorial](public/images/tutorial), so update both.
- Read [About GitHub Copilot Fusion](https://docs.github.com/en/copilot/concepts/models/copilot-fusion) for current effort levels, availability and policies. Models, prices and routing change, so live results may differ from the recordings.
