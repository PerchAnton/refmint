import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 360, height: 800 } });

test('opt in, copy from chat, retype from an image and turn the option back off', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { async writeText(text) { window.copiedText = text; } }
    });
  });
  await page.goto('/invoice/');
  const option = page.getByRole('checkbox');
  const result = page.locator('#result');
  await expect(option).not.toBeChecked();
  for (const on of [false, true, false]) {
    await option.setChecked(on);
    await expect(page.locator('#panel')).toBeVisible({ visible: on });
    await expect(page.locator('#number')).toHaveText('INV-1042');
    await expect(page.locator('#amount')).toHaveText('$840.00');
    await expect(page.locator('#pay')).toHaveAttribute('href', 'https://example.org/pay/1042');
    await expect(page.locator('#contact')).toHaveAttribute('href', 'mailto:billing@example.org');
    expect(await page.locator('#pay img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    const url = on ? 'invoice-with-reference.pdf' : 'invoice.pdf';
    await expect(page.locator('#pdf')).toHaveAttribute('href', url);
    const pdf = await page.request.get('/invoice/' + url);
    expect(pdf.headers()['content-type']).toBe('application/pdf');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    if (!on) continue;
    await page.locator('#copy').click();
    await expect(page.locator('#copied')).toHaveText('Copied');
    const copied = await page.evaluate(() => window.copiedText);
    expect(copied).toBe('ASK1AM72-58VY-RXJP-CH');
    const input = page.locator('#reference');
    await input.fill(' ' + copied + '\n');
    await page.locator('#submit').click();
    await expect(result).toHaveText('Found INV-1042 · $840.00');
    await input.clear();
    await expect(result).toBeEmpty();
    await input.pressSequentially('ask1am7258vyrxjpch');
    await page.locator('#submit').click();
    await expect(result).toHaveText('Found INV-1042 · $840.00');
  }
});

test('invalid input clears the previous result, stays intact and sends no request', async ({ page }) => {
  const requests = [];
  page.on('request', req => { if (req.url().endsWith('/invoice/lookup')) requests.push(req.postData()); });
  await page.goto('/invoice/');
  const input = page.locator('#reference');
  const result = page.locator('#result');
  await input.fill('ask1am7258vyrxjpch');
  await page.locator('#submit').click();
  await expect(result).toContainText('INV-1042');
  for (const [raw, hint] of [
    ['Ask1am7258vyrxjpch', 'uppercase'], ['ask1am72 58vyrxjpch', 'spaces'],
    ['ask1am-7258-vyrx-jpch', 'fours'], ['ASK1AM72-58VY-RXJP-C\u041d', 'ASCII'],
    ['ask1am7258vyrxjpcq', 'checksum']
  ]) {
    await input.fill(raw);
    await expect(result).toBeEmpty();
    await page.locator('#submit').click();
    await expect(result).toContainText(hint);
    await expect(input).toHaveValue(raw);
    await expect(result).not.toContainText('INV-1042');
  }
  expect(requests).toEqual(['ask1am7258vyrxjpch']);
});

test('a delayed result cannot replace validation feedback or reveal another workspace', async ({ page }) => {
  await page.goto('/invoice/');
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  await page.route('**/invoice/lookup', async route => {
    await wait;
    await route.continue();
  }, { times: 1 });
  const search = async value => {
    await page.locator('#reference').fill(value);
    await page.locator('#submit').click();
  };
  const result = page.locator('#result');
  const pending = page.waitForRequest('**/invoice/lookup');
  await search('ask1am7258vyrxjpch');
  await pending;
  await search('ask1am7258vyrxjpcq');
  const completed = page.waitForEvent('requestfinished', req => req.url().endsWith('/invoice/lookup'));
  release();
  await completed;
  await expect(result).toContainText('checksum');
  for (const value of ['ask1pwe7k9haz5s0hg', 'ask1qtt5yd8zksg2k6']) {
    await search(value);
    await expect(result).toHaveText('No accessible invoice found.');
  }
});

test('the desk derives its own scope, including when the input check is bypassed', async ({ request }) => {
  for (const data of ['ask1pwe7k9haz5s0hg', 'ask1qtt5yd8zksg2k6', 'ask1am7258vyrxjpcq']) {
    const res = await request.post('/invoice/lookup?workspace=south', { data });
    expect(res.status()).toBe(200);
    expect(await res.json()).toBeNull();
  }
  const tooLong = await request.post('/invoice/lookup', { data: 'a'.repeat(129) });
  expect(tooLong.status()).toBe(413);
  const valid = await request.post('/invoice/lookup', { data: ' ASK1AM72-58VY-RXJP-CH\n' });
  expect(await valid.json()).toEqual({ number: 'INV-1042', amount: '$840.00' });
});
