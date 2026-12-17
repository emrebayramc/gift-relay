import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import sample from '../sample/holly-house.json' with { type: 'json' };

mkdirSync('.local', { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  for (const [width, height] of [[1440,900], [1024,800], [768,1024], [390,844], [320,658]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    const button = name => page.getByRole('button', { name, exact: true }).first().click();
    const bound = async () => assert.deepEqual(await page.evaluate(() =>
      [...document.querySelectorAll('body, .row, .item, h1, button, .proposed, .metrics, .review, dialog[open]')]
        .filter(el => el.clientWidth && el.scrollWidth - el.clientWidth > 1)
        .map(el => [el.className, el.textContent])), [], `${width} overflow`);
    await page.goto(width === 320 ? new URL('../dist/index.html', import.meta.url).href : `http://127.0.0.1:${Number(process.env.PORT || 4187)}`);
    await page.waitForSelector('.review');
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `.local/desk-${width}.png` });
    await bound();
    await button('View 4 tool calls');
    assert.equal(await page.locator('summary').count(), 4);
    await button('Close');
    await button('Changes (4)');
    assert.equal(await page.locator('.changed').count(), 4);
    await button('Hold T03');
    await page.getByText('1 still unmatched').waitFor();
    await bound();
    await button('Release T03');
    await page.getByText('All 12 wishes covered').waitFor();
    await button('Review plan');
    await bound();
    await button('Approve plan');
    await page.reload();
    await button('Print 4 changed tags');
    assert.equal(await page.locator('.labelCard').count(), 4);
    assert.ok(!(await page.locator('.sheet').innerText()).includes('Telescope'));
    if (width === 1440) await page.pdf({path: '.local/print.pdf', format:'A4', printBackground:true});
    await button('Close');
    await button('Inventory');
    await page.getByText('Missing').last().waitFor();
    await button('Return');
    await button('Calculate matches');
    await page.getByText(/Telescope returned/).waitFor();
    await button('Discard');
    await button('Activity');
    await button('View tool calls');
    await button('Close');
    await button('Holly House');
    await page.locator('input[type=file]').setInputFiles({name:'sample.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({ ...sample, name:'Drive B' }))});
    await button('Replace drive');
    await button('Wrap T02');
    await button('Mark wrapped');
    await button('Drive B');
    await button('Reset sample');
    await button('Replace drive');
    await page.getByText('Sample replay').waitFor();
    assert.deepEqual(errors, []);
    console.log(width, 'passed');
    await page.close();
  }
} finally {
  await browser.close();
}
