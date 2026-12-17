import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { winterHall } from '../sample/winter-hall.mjs';

const browser = await chromium.launch();
const runs = [];
try {
  for (const size of [12,200]) {
    const page = await browser.newPage({viewport:{width:1440,height:980}});
    const url = `http://127.0.0.1:${Number(process.env.PORT || 4187)}/${size === 200 ? '?drive=200' : ''}`;
    const click = name => page.getByRole('button',{name,exact:true}).first().click({timeout:6000});
    const expected = size === 200 ? winterHall().delta.lost : ['G01'];
    await page.goto(url);
    await click('New update');
    const run = page.getByRole('button',{ name:'Run OpenClaw',exact:true });
    await page.getByText('Local Ollama',{exact:false}).waitFor({timeout:5000});
    const start = performance.now();
    await run.click();
    await page.locator('.source', { hasText:'Live run' }).or(page.getByRole('alert')).waitFor({timeout:110000});
    const elapsedMs = Math.round(performance.now()-start);
    if (await page.getByRole('alert').count()) throw Error(await page.getByRole('alert').innerText());
    await page.getByText(size === 200 ? '198 of 200 wishes covered' : 'All 12 wishes covered').waitFor();
    const calls = await page.locator('.receiptLink').filter({hasText:'tool calls'}).innerText();
    await click(calls);
    const events = await page.locator('.events pre').evaluateAll(els=>els.map(el=>JSON.parse(el.textContent)));
    const solved = events.findLast(e=>e.name==='relay_solve' && !e.result.error);
    assert.deepEqual([...solved.params.lost].sort(),expected);
    assert.deepEqual(solved.params.back,[]);
    assert.ok(events.some(e=>e.name==='relay_stage' && e.result.staged));
    await click('Close');
    await click('Review plan');
    assert.equal(await page.locator('dialog .move').count(),size === 200 ? 35 : 4);
    await click('Back');
    const result = {size,elapsedMs,matched:solved.result.matched,lost:solved.params.lost,back:solved.params.back,
      tools:events.map(e=>e.name)};
    console.log(result);
    runs.push(result);
    await page.close();
  }
  writeFileSync('bench/browser-turns.json',JSON.stringify(runs,null,2)+'\n');
} finally { await browser.close(); }
