import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferences } from '../dist/index.js';
import { references, sample, validate } from '../examples/invoice-lookup/model.mjs';
import { lookup } from '../examples/invoice-lookup/desk.mjs';

test('the body ends in groups of one to four, with one fixed length per namespace', () => {
  const lengths = new Set();
  for (const [i, id] of [
    sample.code, 'ask10f3ajvm5qvu3v7r', 'ask169c899djrhdysyle', 'ask1xtrmr64f0ryh3x6xh'
  ].entries()) {
    const ref = createReferences({ prefix: 'ask', randomLength: 8 + i });
    const printed = ref.format(id);
    lengths.add(printed.split('-').at(-1).length);
    for (const text of [id, printed, id.toUpperCase(), printed.toUpperCase()]) {
      assert.equal(ref.parse(' \t' + text + '\r\n').id, id);
    }
    if (i) assert.equal(validate(id).ok, false);
  }
  assert.deepEqual([...lengths].sort(), [1, 2, 3, 4]);
});

test('copy and manual entry reach the same invoice', () => {
  const { number, amount, code } = sample;
  assert.equal(references.format(code).toUpperCase(), 'ASK1AM72-58VY-RXJP-CH');
  for (const input of [code, code.toUpperCase(), 'ask1am72-58vy-rxjp-ch', ' ASK1AM72-58VY-RXJP-CH\n']) {
    assert.equal(validate(input).id, code);
    assert.deepEqual(lookup(input, 'north'), { number, amount });
  }
});

test('reject a damaged reference without guessing a replacement', () => {
  for (const [value, error] of [
    ['ask1am7258vyrxjpcH', 'case'], ['ask1am72 58vyrxjpch', 'character'],
    ['ask1am-7258-vyrx-jpch', 'format'], ['ask1am72-58vy-rxjp-ch-', 'format'],
    ['ASK1AM72-58VY-RXJP-C\u041d', 'character'], ['ask1am7258vyrxjpcq', 'checksum']
  ]) {
    const result = validate(value);
    assert.equal(result.error, error);
    assert.ok(result.hint);
    assert.equal(lookup(value, 'north'), null);
  }
});

test('a valid ID is neither proof of identity nor proof of access', () => {
  const other = 'ask1pwe7k9haz5s0hg';
  const missing = 'ask1qtt5yd8zksg2k6';
  assert.equal(validate(missing).ok, true);
  assert.equal(lookup(other, 'south').number, 'INV-1044');
  assert.equal(lookup(other, 'north'), null);
  assert.equal(lookup(missing, 'north'), null);
  assert.equal(lookup(sample.code, undefined), null);
  assert.equal(lookup('ask1tpfqks6sy2nmj9', 'north').number, 'INV-1043');
});
