import { CHECKS } from '/shared/checks.mjs';
import { $, h, fetchConfig, renderAccountLinks } from './ui.js';

const button = $('#run-checks');
const status = $('#checks-status');

$('#checks-body').replaceChildren(...CHECKS.map((check) =>
  h('tr', { 'data-check': check.id },
    h('th', { scope: 'row' }, check.check),
    h('td', {}, check.how),
    h('td', {}, check.expected),
    h('td', { class: 'measured' },
      h('span', { 'data-role': 'measured', class: 'muted' }, 'Not run yet'),
      h('details', { 'data-file': check.file },
        h('summary', {}, `Show the snippet (${check.file})`),
        h('pre', {}, h('code', {}, 'Loading…')))))));

for (const details of document.querySelectorAll('#checks-body details')) {
  details.addEventListener('toggle', async () => {
    if (!details.open || details.dataset.loaded) return;
    const code = $('code', details);
    try {
      const res = await fetch(`/checks/${details.dataset.file}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      code.textContent = await res.text();
      details.dataset.loaded = '1';
    } catch (err) {
      code.textContent = `Couldn’t load the snippet: ${err.message}`;
    }
  });
}

try {
  const { access } = await fetchConfig();
  renderAccountLinks(access);
  if (access.admin) {
    button.hidden = button.disabled = false;
    button.addEventListener('click', runChecks);
  } else {
    status.textContent = 'Only the admin can run these checks.';
  }
} catch (err) {
  status.textContent = `Could not load server access: ${err.message}`;
}

async function runChecks() {
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = 'Running the snippets in a browser…';
  try {
    const res = await fetch('/api/checks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
    for (const result of body.results) {
      const cell = $(`#checks-body tr[data-check="${result.id}"] [data-role="measured"]`);
      cell.className = result.matchesExpected ? 'match' : 'mismatch';
      cell.replaceChildren(
        result.matchesExpected ? '✔ ' : '✖ ',
        h('span', { class: 'visually-hidden' }, result.matchesExpected ? 'Found as expected: ' : 'Not as expected: '),
        result.error ? `Error: ${result.error}` : result.measured,
      );
    }
    const matches = body.results.filter((r) => r.matchesExpected).length;
    status.textContent = `${matches} of ${body.results.length} checks found the problem built into the page.`;
  } catch (err) {
    status.textContent = `The checks didn’t run: ${err.message}`;
  } finally {
    button.disabled = false;
  }
}
