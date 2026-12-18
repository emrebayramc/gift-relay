import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { finishComparison, renderComparison } from './film-comparison.mjs';

const url = `http://127.0.0.1:${Number(process.env.PORT || 4187)}`;
const isolated = process.argv.includes('--openshell');
const forecast = process.argv.includes('--forecast');
const handoff = process.argv.includes('--handoff');
if ([forecast,isolated,handoff].filter(Boolean).length>1) throw Error('Choose one film.');
const viewport = { width: 1440, height: 900 };
const folder = resolve('.local', `film-${Date.now()}`);
mkdirSync(folder, { recursive: true });
mkdirSync('entry', { recursive: true });
const browser = await chromium.launch();
const frames = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let clock = performance.now();

function caption(chapter, text, sound = 0) {
  const at = frames.length ? (performance.now() - clock) / 1000 : 0;
  console.log(at.toFixed(1), text);
  frames.push({ at, chapter, text, sound });
}

async function record() {
  const setup = await browser.newContext();
  const first = await setup.newPage();
  await first.goto(url);
  await first.getByRole('button', { name: 'Discard' }).click();
  const storageState = await setup.storageState();
  await setup.close();
  const context = await browser.newContext({ storageState, viewport, recordVideo: { dir: folder, size: viewport } });
  clock = performance.now();
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const btn = name => page.getByRole('button', { name, exact: true }).first();
  async function highlight(locator) {
    await locator.evaluate(el => el.animate([
      { outline: '3px solid #db733600', outlineOffset:'4px' },
      { outline: '3px solid #db7336', outlineOffset:'1px', offset:.28 },
      { outline: '3px solid #db7336', outlineOffset:'1px', offset:.7 },
      { outline: '3px solid #db733600', outlineOffset:'4px' }
    ], { duration: 880 }).finished);
  }
  async function click(name) {
    await highlight(btn(name));
    await btn(name).click();
    await page.mouse.move(1, 1);
  }
  await page.goto(forecast ? `${url}/?forecast=1` : url);
  await page.evaluate(() => document.fonts.ready);
  if (handoff) {
    const { filmHandoff } = await import('./film-handoff.mjs');
    await filmHandoff({page,caption,click,pause,highlight});
    await context.close();
    return page.video().path();
  }
  if (forecast) {
    const { filmForecast } = await import('./film-forecast.mjs');
    await filmForecast({page,caption,click,pause,highlight});
    await context.close();
    return page.video().path();
  }
  caption('Gift Relay', 'Twelve wish tags. One donor just cancelled. Who goes without?', 1);
  await pause(2100);
  await click('New update');
  await btn('Run OpenClaw').waitFor();
  if (isolated) await page.getByText('Tool execution: NVIDIA OpenShell MicroVM').waitFor();
  caption('The note', 'The telescope is out. The paint set is still coming.');
  await pause(3300);
  await click('Run OpenClaw');
  caption('Local run', isolated ? 'OpenClaw calls three tools in NVIDIA OpenShell. Startup trimmed.' :
    'OpenClaw runs with Qwen3 4B Instruct. Startup wait shortened.', 1);
  await page.locator('.events summary').first().waitFor({timeout: 95000});
  caption('Live run', 'First, the agent looks up gift IDs and wrapped items.');
  await page.locator('.source',{hasText:'Live run'}).or(page.getByRole('alert')).waitFor({timeout:95000});
  if (await page.getByRole('alert').count()) throw Error(await page.getByRole('alert').innerText());
  const record = await page.evaluate(() => JSON.parse(localStorage.getItem('gift-relay-desk-v1')).draft);
  assert.deepEqual(record.delta, {lost:['G01'],back:[]});
  assert.equal(record.events.at(-1).result.staged, true);
  assert.equal(Boolean(record.proof),isolated);
  if (isolated) {
    assert.equal(record.proof.denied,'EACCES');
    assert.equal(record.proof.readback,true);
    assert.equal(record.proof.labels,4);
  }
  writeFileSync(isolated ? 'entry/openshell-turn.json' : 'entry/live-turn.json', JSON.stringify(record,null,2)+'\n');
  if (!isolated) await page.screenshot({path:'entry/desk.png'});
  caption('The draft', 'The agent stages a plan. It cannot approve it.', 2);
  await pause(1900);
  await click(`View ${record.events.length} tool calls`);
  const retry = record.events.find(e => e.result.error === 'Gift G03 is not missing.');
  caption('Tool receipts', retry ? 'A false return was rejected. OpenClaw corrected it and retried.' :
    'Three tools: inspect stock, solve the assignment, stage for review.');
  await pause(1500);
  await highlight(page.locator('summary', { hasText: retry ? 'not missing' : 'Matched' }).first());
  await pause(1900);
  await click('Close');
  await click('Changes (4)');
  caption('The relay', 'The spare kite frees the ukulele, then the paint set, then the camera.', 1);
  for (const index of [3,2,1,0]) await highlight(page.locator('.changed .proposed .item').nth(index));
  await pause(1100);
  if (isolated) {
    await click('OpenShell receipt');
    caption('OpenShell', 'The worker saved four labels to its writable draft directory.', 2);
    await highlight(page.locator('.decision').first());
    await pause(2900);
    await page.getByText('Effective policy',{exact:true}).click();
    caption('Live policy','The gateway reports /tmp writable and /sandbox read-only.');
    await highlight(page.locator('.policy pre'));
    await pause(4750);
    await page.getByText('Effective policy',{exact:true}).click();
    await page.screenshot({path:'entry/openshell-receipt.png'});
    caption('Denied','Test: same bytes to a new approval file. OpenShell denied the write.');
    await highlight(page.locator('.decision.blocked'));
    await pause(4250);
    caption('Readback','A second guest process read the draft. The host checked every label.');
    await highlight(page.locator('.decision').last());
    await pause(3600);
    await click('Close');
  } else {
    caption('What if?', 'What if the volunteer at T03 has to keep the paint set?');
    await pause(1450);
    await click('Hold T03');
    await page.getByText('1 still unmatched').waitFor();
    await page.evaluate(() => window.scrollTo({top: 266,behavior:'smooth'}));
    await pause(850);
    caption('Proof', 'Two tags can now use only one camera. No rearrangement can fix that.');
    await highlight(page.locator('.deficit'));
    await pause(3950);
    await click('Release T03');
    caption('The rescue', 'Release that hold. All 12 covered. No wrapped gift moves.', 2);
  }
  await page.evaluate(() => window.scrollTo({top: 0,behavior:'smooth'}));
  await pause(3200);
  await click('Review plan');
  caption('Approval', 'Only the browser can approve. This demo scripts the review click.');
  await pause(3600);
  await click('Approve plan');
  caption('Handoff', 'Only four labels need reprinting. No names or contact details.');
  await pause(1700);
  await click('Print 4 changed tags');
  if (isolated) {
    const labels = await page.locator('.labelCard').evaluateAll(cards=>cards.map(card=>({
      tag:card.querySelector('b').textContent,unit:card.querySelector('small').textContent
    })));
    assert.deepEqual(labels,record.proof.manifest);
  }
  await pause(2600);
  caption('Gift Relay', 'One cancellation. Four swaps. Nobody goes without.', 3);
  await pause(4200);
  await context.close();
  return page.video().path();
}

async function titles(length) {
  const page = await browser.newPage({viewport:{width:1440,height:96}});
  await page.goto(url);
  await page.evaluate(() => {
    document.body.innerHTML = `<div style="background:#103e34;height:96px;color:white;display:flex;align-items:center;padding:0 46px;gap:34px">
      <b style="color:#ffb698;font-size:23px;border-right:1px solid #729c89;min-width:190px"></b>
      <span style="font-size:28px;font-weight:580"></span></div>`;
  });
  const list = [];
  for (const [i, frame] of frames.entries()) {
    await page.evaluate(({chapter,text}) => {
      document.querySelector('b').textContent=chapter;
      document.querySelector('span').textContent=text;
    }, frame);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path:`${folder}/${i}.png`});
    list.push(`file '${i}.png'`, `duration ${(frames[i+1]?.at ?? length + 1) - frame.at}`);
  }
  list.push(`file '${frames.length-1}.png'`);
  writeFileSync(`${folder}/titles.txt`,list.join('\n') + '\n');
}

// Small original bell motif, synthesized from decaying partials.
function chimes(length) {
  const rate = 48000;
  const audio = new Float32Array(Math.ceil(length * rate));
  for (const {at,sound} of frames) {
    if (!sound) continue;
    const notes = [[],[523,784],[659,784,1047],[523,659,784,988,1047]][sound];
    notes.forEach((hz, n) => {
      const offset = Math.floor(rate * (at + 0.15 + n * 0.19));
      for (let i = 0; i < rate*2 && i + offset < audio.length; i++) {
        const t = i / rate;
        const phase = 2 * Math.PI * hz * t;
        audio[offset+i] += 0.105 * Math.min(1,t*105) * Math.exp(-3.8*t) *
          (Math.sin(phase)+.36*Math.sin(phase*2.003)+.15*Math.sin(phase*3.99));
      }
    });
  }
  writeFileSync(`${folder}/bells.f32`,Buffer.from(audio.buffer));
}

try {
  const video = await record();
  const elapsed = frames.at(-1).at + 4.2;
  const duration = Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration',
    '-of','csv=p=0',video], {encoding:'utf8'}));
  // Chromium's captured media clock can drift from the runner's wall clock.
  const skip = Math.max(0, frames[3].at - frames[2].at - 3.8);
  const trimAt = frames[2].at + 2;
  for (const frame of frames.slice(3)) frame.at -= skip;
  const length = elapsed - skip;
  const align = `setpts=PTS*${elapsed/duration},fps=25,select='not(between(t,${trimAt},${trimAt+skip}))',setpts=N/25/TB`;
  await titles(length);
  chimes(length);
  const output=handoff || isolated ? `${folder}/body.mp4` : forecast ? 'entry/wrap-ahead.mp4' : 'entry/gift-relay.mp4';
  execFileSync('ffmpeg', ['-loglevel','error','-y','-i',video,'-f','concat','-safe','0','-i',`${folder}/titles.txt`,
    '-f','f32le','-ar','48000','-ac','1','-i',`${folder}/bells.f32`,
    '-filter_complex',`[0:v]${align}[desk];[1:v]fps=25,format=yuv420p[bar];[desk][bar]vstack=inputs=2:shortest=1[out]`,
    '-map','[out]','-map','2:a','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p',
    '-c:a','aac','-b:a','96k','-movflags','+faststart',output]);
  if (handoff || isolated) {
    await renderComparison(browser,url);
    finishComparison(output,folder,handoff);
  }
} finally { await browser.close(); }
