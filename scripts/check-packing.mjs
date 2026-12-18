import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { labelBatch } from '../plugin/labels.mjs';

const live=process.argv.includes('--live');
const stop=process.argv.includes('--stop-vm');
if (stop && !live) throw Error('Use --stop-vm only with --live and the local test VM.');
const base=live ? `http://127.0.0.1:${Number(process.env.PORT || 4187)}/` :
  new URL('../dist/index.html',import.meta.url).href;
mkdirSync('.local',{recursive:true});
const browser=await chromium.launch();
try {
  for (const width of live ? [1440] : [1440,1024,768,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (m.type()==='error' && !(stop && m.text().includes('409'))) errors.push(m.text());});
    page.setDefaultTimeout(6500);
    const click=name=>page.getByRole('button',{name,exact:true}).first().click();
    const stored=()=>page.evaluate(()=>JSON.stringify(localStorage));
    const capture=async label=>{
      await page.evaluate(()=>document.fonts.ready);
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('body,dialog,.pack-bar,button,.pair-form,.pair-result,.recall,th,td')]
        .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.textContent.slice(0,50)]));
      assert.deepEqual(overflow,[]);
      await page.screenshot({path:`.local/packing-${label}-${width}.png`});
    };
    const tag=page.getByLabel('Tag ID',{exact:true});
    const unit=page.getByLabel('Gift ID',{exact:true});
    const initials=page.getByLabel('Removal initials',{exact:true});
    const removed=id=>page.getByRole('checkbox',{name:`Old label removed ${id}`,exact:true});
    const counts=async (old,verified)=>assert.deepEqual(await page.locator('.pack-counts b').allTextContents(),[old,verified]);
    const result=()=>page.getByRole('status').innerText();
    if (!live) {
      await page.goto(base+'?handoff=1');
      const before=await stored();
      await click('Check pair');
      assert.match(await result(),/Instant camera \(G02\) goes to T01/);
      await counts('0 / 4','0 / 4');
      await capture('recall');
      await removed('T02').click();
      assert.equal(await removed('T02').isChecked(),false);
      await page.getByRole('alert').waitFor();
      await initials.fill('ab');
      await removed('T02').check();
      await counts('1 / 4','0 / 4');
      await unit.fill('g03');
      await unit.press('Enter');
      assert.match(await result(),/Pack for T02: Paint set \(G03\). Instant camera \(G02\) goes to T01/);
      await tag.fill('t02');
      await tag.press('Enter');
      await unit.fill('G03');
      await click('Check pair');
      assert.match(await result(),/Already checked/);
      await counts('1 / 4','1 / 4');
      await click('Undo check T02');
      await counts('1 / 4','0 / 4');
      await removed('T02').uncheck();
      await counts('0 / 4','0 / 4');
      await page.goto(base+'?drive=200&handoff=1');
      await page.getByText(/2 tags have no replacement/).waitFor();
      assert.equal(await page.locator('.recall tbody tr').count(),35);
      assert.deepEqual(await page.locator('tr:has(.warning) th').allTextContents(),['T018','T097']);
      await tag.fill('T018');
      await unit.fill('G018');
      await click('Check pair');
      assert.match(await result(),/T018 has no replacement/);
      await counts('0 / 35','0 / 33');
      assert.equal(await page.locator('.signoff-box input').count(),35);
      await initials.fill('AB');
      await removed('T018').check();
      await initials.fill('CD');
      await removed('T097').check();
      await counts('2 / 35','0 / 33');
      assert.deepEqual(await page.locator('tr:has(.warning) .signoff-box span').allTextContents(),['AB','CD']);
      await capture('winter');
      if (width===1440) {
        await page.pdf({path:'.local/recall-200.pdf',format:'A4'});
        await removed('T018').uncheck();
        await removed('T097').uncheck();
        const pairs=await page.locator('.recall tbody tr:not(:has(.warning))').evaluateAll(rows=>
          rows.map(row=>[row.querySelector('th').textContent,row.querySelector('td:last-child b').textContent]));
        for (const [id,gift] of pairs) {
          await removed(id).check();
          await tag.fill(id);
          await unit.fill(gift);
          await click('Check pair');
        }
        await counts('33 / 35','33 / 33');
        await page.getByText('2 old labels still need removal sign-off.').waitFor();
        await removed('T018').check();
        await page.getByText('1 old label still needs removal sign-off.').waitFor();
        await removed('T097').check();
        await counts('35 / 35','33 / 33');
        await page.getByText('Label handoff complete.').waitFor();
        await click('Undo check T006');
        await counts('35 / 35','32 / 33');
        await page.getByText('1 replacement still needs checking.').waitFor();
      }
      await page.reload();
      await page.getByText(/2 tags have no replacement/).waitFor();
      await counts('0 / 35','0 / 33');
      assert.equal(await stored(),before);
    }
    await page.goto(base+'?openshell=1');
    if (live) {
      await click('New update');
      await page.getByText('Tool execution: NVIDIA OpenShell MicroVM').waitFor();
      await click('Run OpenClaw');
      await page.locator('.source',{hasText:'Live run'}).or(page.getByRole('alert')).waitFor({timeout:110000});
      if (await page.getByRole('alert').count()) throw Error(await page.getByRole('alert').innerText());
      await page.reload();
      await page.getByText('Live run',{exact:true}).waitFor();
    } else {
      await click('Hold T03');
      await click('Review plan');
      await page.getByText(/Manual review/).waitFor();
      await click('Back');
      await click('Release T03');
    }
    await click('Review plan');
    await page.getByText(/4 labels to remove, 4 to print/).waitFor();
    const before=await stored();
    if (stop) {
      // Explicit local negative control; leave the test VM stopped.
      execFileSync(process.execPath,['openshell/local.mjs','sandbox','stop','relay-packing'],{timeout:60000});
    }
    const read=live && page.waitForResponse(r=>r.url().endsWith('/api/handoff'),{timeout:38000});
    await click('Approve plan');
    if (stop) {
      const response=await read;
      assert.equal(response.status(),409);
      const message=await page.getByRole('alert').innerText();
      assert.match(message,/No approval saved/);
      assert.equal(await stored(),before);
      assert.deepEqual(errors,[]);
      await page.screenshot({path:'entry/packing-stopped.png'});
      const initial=JSON.parse(JSON.parse(before)['gift-relay-openshell-v1']);
      writeFileSync('entry/packing-stopped.json',JSON.stringify({draft:initial.draft,
        action:'Stop relay-packing before approval',status:response.status(),message,unchanged:true},null,2)+'\n');
      console.log('Stopped VM: HTTP 409, browser state unchanged.');
      continue;
    }
    if (live) {
      const response=await read;
      assert.equal(response.status(),200);
      await page.getByText('OpenShell rechecked at approval').waitFor();
      const {log:[entry]}=JSON.parse(JSON.parse(await stored())['gift-relay-openshell-v1']);
      assert.deepEqual(await response.json(),{delta:entry.delta,...labelBatch(entry.changes),sha256:entry.proof.sha256});
    }
    await click('Check labels');
    if (!live) await page.getByText(/Recorded OpenShell draft/).waitFor();
    const approved=await stored();
    await click('Check tag T02');
    await unit.fill('G02');
    await click('Check pair');
    assert.match(await result(),/Remove old label/);
    await unit.fill('G03');
    await click('Check pair');
    await counts('0 / 4','1 / 4');
    await initials.fill('MK');
    await removed('T02').check();
    await counts('1 / 4','1 / 4');
    await capture('correct');
    if (width===1440) await page.pdf({path:'.local/recall.pdf',format:'A4'});
    await click('Close');
    await page.reload();
    await click('Check labels');
    await counts('1 / 4','1 / 4');
    assert.equal(await removed('T02').isChecked(),true);
    assert.equal(await initials.inputValue(),'');
    assert.equal(await page.locator('.signoff-box:has(:checked) span').innerText(),'MK');
    await removed('T02').uncheck();
    await counts('0 / 4','1 / 4');
    assert.equal(await stored(),approved);
    assert.deepEqual(errors,[]);
    console.log(width,live?'live':'replay','passed');
    await page.close();
  }
} finally { await browser.close(); }
