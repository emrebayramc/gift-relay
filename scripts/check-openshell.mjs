import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { runAgent,example } from './agent.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};
import record from '../entry/openshell-turn.json' with {type:'json'};

mkdirSync('.local',{recursive:true});
if (process.argv.includes('--live')) {
  const {delta,proof,events} = await runAgent(sample,example,()=>{},true);
  assert.deepEqual(delta,record.delta);
  assert.deepEqual(proof.manifest,record.proof.manifest);
  assert.equal(proof.readback,true);
  assert.equal(proof.denied,'EACCES');
  assert.notEqual(proof.draft,record.proof.draft);
  assert.deepEqual(events.map(e=>e.name),record.events.map(e=>e.name));
  console.log('Verified a new OpenClaw turn: four draft labels, denied approval, matching readback.');
}

const browser=await chromium.launch();
try {
  for (const width of [1440,768,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const click = name => page.getByRole('button',{name,exact:true}).first().click();
    await page.goto(new URL('../dist/index.html?openshell=1',import.meta.url).href);
    await page.getByText('Sample replay',{exact:true}).waitFor();
    await click('OpenShell receipt');
    const receipt = page.getByRole('dialog');
    assert.match(await receipt.innerText(),/Recorded run/);
    assert.match(await receipt.innerText(),/EACCES/);
    assert.equal(await receipt.locator('.manifest span').count(),4);
    await page.screenshot({path:`.local/receipt-${width}.png`});
    await receipt.locator('summary').click();
    assert.deepEqual(JSON.parse(await receipt.locator('pre').innerText()),record.proof.policy);
    assert.ok(await receipt.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await click('Close');
    await click('Hold T03');
    await click('Original OpenShell receipt');
    await click('Close');
    await click('Release T03');
    await click('Review plan');
    await click('Approve plan');
    await click('Print 4 changed tags');
    assert.equal(await page.locator('.labelCard').count(),4);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width,'replay passed');
  }
} finally { await browser.close(); }
