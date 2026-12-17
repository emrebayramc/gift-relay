import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { winterHall } from '../sample/winter-hall.mjs';
import { plan } from '../plugin/match.mjs';
import { compare } from '../web/compare.mjs';

const url = new URL('../dist/index.html',import.meta.url).href;
const smallOnly = process.argv.includes('--small');
const browser = await chromium.launch();
mkdirSync('.local',{recursive:true});
try {
  for (const [width,height] of [[1440,940],[1024,780],[768,1024],[390,844],[320,650]]) {
    const page = await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const button = name => page.getByRole('button',{name,exact:true}).first();
    const click = name => button(name).click();
    const link = name => page.getByRole('link',{name,exact:true}).click();
    const snap = async name => {
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:`.local/${name}-${width}.png`});
      const overflow = await page.evaluate(()=>[...document.querySelectorAll('body, .row, .item, h1, .open-tag, .trialbar, button, .proposed, .metrics, .review, dialog[open], table, .actions, .deskLinks')]
        .filter(el=>el.clientWidth && el.scrollWidth-el.clientWidth>1)
        .map(el=>[el.className,el.textContent.slice(0,65)]));
      assert.deepEqual(overflow,[],`${name} ${width}: ${JSON.stringify(overflow)}`);
    };
    await page.goto(url);
    await click('Compare plans');
    await snap('compare');
    assert.deepEqual(await page.locator('.score tbody tr:last-child td').allTextContents(),['12','8','4']);
    await click('Close');
    await link('Try by hand');
    await click('Start trial');
    await snap('trial');
    assert.equal(await button('Give G06 to T01').isEnabled(),false);
    assert.equal(await button('Give G01 to T01').isEnabled(),false);
    await click('Give G02 to T01');
    await click('Undo');
    for (let i=1; i<=4; i++) await click(`Give G0${i+1} to T0${i}`);
    await page.getByText(/You matched 12 tags in/).waitFor();
    await snap('solved');
    await click('Try again');
    await click('Start trial');
    await click('Reveal plan');
    await page.getByText('Trial stopped at 11 matches').waitFor();
    await link('Matching desk');
    await page.getByText('Sample replay').waitFor();
    await click('Edit stock');
    const paint = page.locator('label').filter({hasText:'Paint set'}).getByRole('checkbox');
    await paint.check();
    await click('Calculate matches');
    await page.getByText('Corrected',{exact:true}).waitFor();
    await page.getByText(/Paint set cancelled/).waitFor();
    await click('Edit stock');
    await paint.uncheck();
    await click('Calculate matches');
    await click('View 4 tool calls');
    await page.getByText('Staged for review').waitFor();
    await click('Close');
    await click('Holly House');
    await click('Reset sample');
    await click('Replace drive');
    if (!smallOnly) {
      const {drive,delta}=winterHall();
      const proposal=plan(drive,delta);
      const {relay}=compare(drive,delta,[],proposal);
      await link('200-tag drive');
      await page.getByText('Winter Hall',{exact:true}).waitFor();
      await snap('large');
      assert.equal(await page.locator('.row.changed').count(),proposal.changes.length);
      await click('View 3 tool calls');
      assert.equal(await page.locator('summary').filter({hasText:'relay_'}).count(),3);
      await click('Close');
      await click('Find minimum returns');
      await snap('recovery');
      assert.match(await page.locator('.request').inputValue(),/G018: Ukulele\nG097: Keyboard/);
      await click('Close');
      await click('Compare plans');
      await snap('compare-large');
      assert.deepEqual(await page.locator('.score tbody tr:last-child td').allTextContents(),
        [relay.matches,relay.first,relay.reprints].map(String));
      await click('Close');
      await click('Review plan');
      await snap('approve-large');
      await click(proposal.shortage?'Approve with gaps':'Approve plan');
      await click(`Print ${relay.reprints} changed tags`);
      assert.equal(await page.locator('.labelCard').count(),relay.reprints);
      await click('Close');
      await link('Try by hand');
      await click('Start trial');
      await snap('trial-large');
      assert.equal(await page.locator('.open-tag').count(),12);
      await link('Matching desk');
      await link('12-tag drive');
      await page.getByText('Sample replay').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(width,'passed');
    await page.close();
  }
} finally { await browser.close(); }
