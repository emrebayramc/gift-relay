import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const live = process.argv.includes('--live');
const base = live ? `http://127.0.0.1:${Number(process.env.PORT || 4187)}/` :
  new URL('../dist/index.html',import.meta.url).href;
mkdirSync('.local',{recursive:true});
const browser=await chromium.launch();
try {
  for (const width of live ? [1440] : [1440,1024,768,390,320]) {
    const page=await browser.newPage({viewport:{width,height:width===1440 ? 940 : 844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7000);
    const button=name=>page.getByRole('button',{name,exact:true}).first();
    const click=name=>button(name).click();
    const snap=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:`.local/wrap-${name}-${width}.png`});
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('body,nav,button,.item,.wrap-line,.wrap-tabs,.workspace,.wrap-main,dialog,.wrap-sheet section>div')]
        .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1)
        .map(el=>[el.className,el.textContent.slice(0,65)]));
      assert.deepEqual(overflow,[],`${width}: ${JSON.stringify(overflow)}`);
    };
    await page.goto(base+'?forecast=1');
    await page.getByText('4 ready to wrap').waitFor();
    const stored=()=>page.evaluate(()=>JSON.stringify(localStorage));
    const before=await stored();
    if(live){
      await click('Pending delivery');
      await page.getByRole('dialog').getByRole('button',{name:'OpenClaw'}).click();
      await click('Run forecast');
      await page.locator('.source',{hasText:'Live run'}).or(page.getByRole('alert')).waitFor({timeout:112000});
      if(await page.getByRole('alert').count()) throw Error(await page.getByRole('alert').innerText());
      await page.getByText('4 ready to wrap').waitFor();
    }
    await snap(live?'live':'sample');
    await click('View forecast calls');
    const calls=await page.locator('.events pre').evaluateAll(els=>els.map(el=>JSON.parse(el.textContent)));
    assert.deepEqual(calls.map(e=>e.name),['relay_stock','relay_forecast']);
    assert.deepEqual(calls[1].params.pending,['G01']);
    await click('Close');
    await click('Test wrapping T03');
    await page.getByText('1 fewer match if wrapped').waitFor();
    assert.match(await page.locator('.handoff-step.stopped').innerText(),/Paint set/);
    assert.ok(await button('Test batch 7').isVisible());
    assert.equal(await page.getByText('Wrap now',{exact:true}).count(),0);
    assert.ok(await button('Wrap list').isDisabled());
    await snap('loss');
    await click('Reset test');
    await click('Wrap list');
    const rows=await page.locator('.wrap-sheet section:first-of-type div b').allTextContents();
    assert.deepEqual(rows,['T06','T08','T09','T11']);
    await snap('sheet');
    if(width===1440) await page.pdf({path:'.local/wrap-list.pdf',format:'A4',printBackground:true});
    await click('Close');
    await click('Pending delivery');
    await click('Clear (1)');
    assert.ok(await button('Forecast 0 pending').isDisabled());
    await page.getByLabel('Find unit').fill('G05');
    await page.getByLabel('Pending G05').check();
    await click('Forecast 1 pending');
    await page.getByText('8 ready to wrap').waitFor();
    assert.equal(await stored(),before);
    await click('Matching desk');
    await page.getByText('All 12 wishes covered').waitFor();
    await page.goto(base+'?drive=200&forecast=1');
    await page.getByText('125 ready to wrap').waitFor();
    await snap('large');
    await click('Wrap list');
    assert.equal(await page.locator('.wrap-sheet section:first-of-type div').count(),125);
    await page.emulateMedia({media:'print'});
    assert.ok(await page.locator('.wrap-sheet').isVisible());
    if(width===1440) await page.pdf({path:'.local/wrap-200.pdf',format:'A4',printBackground:true});
    await page.emulateMedia({media:'screen'});
    await click('Close');
    assert.deepEqual(errors,[]);
    console.log(width,live?'live':'offline','passed');
    await page.close();
  }
} finally { await browser.close(); }
