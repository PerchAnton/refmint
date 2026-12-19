import test from 'node:test';
import assert from 'node:assert/strict';
import { latestLookup } from '../shared/latest-lookup.mjs';
test('disposing a view invalidates pending work without publishing to the unmounted view', async () => {
  let resolve;
  const seen = [];
  const lookup = latestLookup(v => seen.push(v), () => new Promise(r => { resolve = r; }));
  const pending = lookup.submit('old');
  lookup.dispose();
  resolve({ ok: true, canonical: 'old' });
  await pending;
  assert.deepEqual(seen, [null]);
});
test('an edit invalidates a pending successful response', async () => {
  let resolve;
  const seen = [];
  const lookup = latestLookup(v => seen.push(v), () => new Promise(r => { resolve = r; }));
  const pending = lookup.submit('old');
  lookup.invalidate();
  resolve({ ok: true, canonical: 'old' });
  await pending;
  assert.deepEqual(seen, [null, null]);
});
test('only the newest request may publish, including network failures', async () => {
  const finish = [];
  const seen = [];
  const lookup = latestLookup(v => seen.push(v), () => new Promise((resolve, reject) => finish.push({ resolve, reject })));
  const first = lookup.submit('first');
  const second = lookup.submit('second');
  finish[1].resolve({ ok: true, canonical: 'second' });
  await second;
  finish[0].reject(new Error('offline'));
  await first;
  assert.deepEqual(seen, [null, null, { ok: true, canonical: 'second' }]);
});

test('a late error cannot replace a newer success for the same text after edits', async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const requests = [first, second];
  const seen = [];
  const lookup = latestLookup(value => seen.push(value), () => requests.shift().promise);

  let field = 'A';
  function edit(value) {
    field = value;
    lookup.invalidate();
  }
  const older = lookup.submit(field);
  edit('B');
  edit('A');
  const newer = lookup.submit(field);

  const result = { ok: true, canonical: 'A' };
  second.resolve(result);
  await newer;
  assert.deepEqual(seen, [null, null, null, null, result]);

  first.reject(new Error('offline'));
  await older;
  assert.deepEqual(seen, [null, null, null, null, result]);
});

test('independent forms keep their own newest response when successes arrive out of order', async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const other = Promise.withResolvers();
  const seen = [];
  const separate = [];
  const lookup = latestLookup(value => seen.push(value), key => key === 'A' ? first.promise : second.promise);
  const sibling = latestLookup(value => separate.push(value), () => other.promise);
  const old = lookup.submit('A');
  const pending = sibling.submit('A');
  const current = lookup.submit('B');
  second.resolve({ ok: true, canonical: 'B' });
  await current;
  first.resolve({ ok: true, canonical: 'A' });
  other.resolve({ ok: true, canonical: 'A' });
  await Promise.all([old, pending]);
  assert.deepEqual(seen, [null, null, { ok: true, canonical: 'B' }]);
  assert.deepEqual(separate, [null, { ok: true, canonical: 'A' }]);
});
