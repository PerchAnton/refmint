import { sample, references, validate } from './model.mjs';

const byId = id => document.getElementById(id);
const input = byId('reference');
const status = byId('result');
const enabled = byId('enabled');
const display = references.format(sample.code).toUpperCase();
let generation = 0;

byId('number').textContent = sample.number;
byId('amount').textContent = sample.amount;
byId('pay').href = sample.payment;
byId('contact').href = sample.contact;
byId('code').textContent = display;

function showOption() {
  byId('panel').hidden = !enabled.checked;
  byId('pdf').href = enabled.checked ? 'invoice-with-reference.pdf' : 'invoice.pdf';
  byId('copied').textContent = '';
}
enabled.checked = false;
showOption();
enabled.addEventListener('change', showOption);
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(display);
    byId('copied').textContent = 'Copied';
  } catch {
    byId('copied').textContent = 'Select and copy the code above.';
  }
});

function clearResult() {
  generation++;
  status.textContent = '';
  status.removeAttribute('data-state');
  input.removeAttribute('aria-invalid');
}

input.addEventListener('input', clearResult);
byId('search').addEventListener('submit', async event => {
  event.preventDefault();
  clearResult();
  const current = generation;
  const parsed = validate(input.value);
  if (!parsed.ok) {
    input.setAttribute('aria-invalid', 'true');
    status.dataset.state = 'invalid';
    status.textContent = parsed.hint;
    return;
  }

  status.textContent = 'Searching…';
  try {
    const response = await fetch('lookup', { method: 'POST', body: parsed.id });
    if (!response.ok) throw new Error('Lookup failed');
    const row = await response.json();
    if (generation !== current) return;
    status.dataset.state = row ? 'found' : 'missing';
    status.textContent = row ? 'Found ' + row.number + ' · ' + row.amount : 'No accessible invoice found.';
  } catch {
    if (generation !== current) return;
    status.dataset.state = 'error';
    status.textContent = 'Search unavailable. Please try again.';
  }
});
