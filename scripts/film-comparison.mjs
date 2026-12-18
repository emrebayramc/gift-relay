import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read=name=>JSON.parse(readFileSync(`entry/${name}.json`,'utf8'));
const image=name=>`data:image/png;base64,${readFileSync(`entry/${name}.png`).toString('base64')}`;
const still='entry/packing-comparison.png';

export function comparisonData(success,stopped) {
  const a=success.draft.proof, b=stopped.draft.proof;
  assert.notEqual(a.draft,b.draft);
  assert.deepEqual(success.draft.delta,stopped.draft.delta);
  assert.deepEqual(a.manifest,b.manifest);
  assert.equal(a.manifest.length,4);
  assert.equal(a.sha256,b.sha256);
  assert.equal(a.denied,'EACCES');
  assert.equal(b.denied,'EACCES');
  assert.equal(success.status,200);
  assert.equal(success.checked.sha256,a.sha256);
  assert.deepEqual(success.checked.labels,a.manifest);
  assert.equal(stopped.status,409);
  assert.match(stopped.message,/No approval saved/);
  assert.equal(stopped.unchanged,true);
  return {digest:a.sha256.slice(0,16),pairs:a.manifest.map(({tag,unit})=>`${tag} : ${unit}`)};
}

export async function renderComparison(browser,url) {
  const data=comparisonData(read('packing-check'),read('packing-stopped'));
  const page=await browser.newPage({viewport:{width:1440,height:996}});
  await page.goto(url);
  await page.evaluate(async ({digest,pairs,approved,stopped})=>{
    document.body.innerHTML=`
      <style>
        body{background:#f7f8f4;text-align:center}
        .top{background:#103e34;color:white;padding:20px;font-size:23px;font-weight:600}
        h1{font-size:52px;margin:22px 0 16px}
        .labels{display:flex;gap:36px;justify-content:center;font:22px monospace;color:#355348}
        .runs{margin:23px 60px 0;display:grid;grid-template-columns:1fr 1fr;gap:28px}
        .run{border-top:6px solid var(--tone);background:white;padding:18px 22px 0}
        .run h2{font-size:29px;color:var(--tone);justify-content:space-between}
        .run h2 b{font:600 23px monospace}
        .run p{font-size:23px;margin:10px 0 16px;text-align:left}
        .capture{height:514px;display:grid;grid-template:100% / 100%;place-items:center;background:#edf0ed;overflow:hidden}
        #ok{width:auto;max-height:500px;object-fit:contain}
        #stop{width:500px;height:530px;object-fit:none;object-position:center;transform:scale(.94);border-radius:8px}
        footer{position:absolute;bottom:0;width:100%;background:#103e34;color:#fff;padding:19px 0;font-size:25px}
        footer b{color:#ffca9a}
      </style>
      <div class="top">Gift Relay &nbsp; / &nbsp; NVIDIA OpenShell &nbsp; / &nbsp; Two recorded runs</div>
      <h1>Same four labels. Only one approval.</h1>
      <div class="labels"></div>
      <div class="runs">
        <section class="run" style="--tone:#186349">
          <h2>VM running <b>HTTP 200</b></h2>
          <p>Fresh readback matched. Approval saved.</p>
          <div class="capture"><img id="ok"></div>
        </section>
        <section class="run" style="--tone:#a93820">
          <h2>VM stopped after staging <b>HTTP 409</b></h2>
          <p>Gift Relay refused. Browser storage unchanged.</p>
          <div class="capture"><img id="stop"></div>
        </section>
      </div>
      <footer>In both runs, <b>OpenShell blocked the test write</b> (EACCES).<br>
        The 409 came from <b>Gift Relay</b> when it could not recheck the draft.</footer>`;
    for (const text of [...pairs,`SHA-256: ${digest}...`]) {
      const span=document.createElement('span');
      span.textContent=text;
      document.querySelector('.labels').append(span);
    }
    document.querySelector('#ok').src=approved;
    document.querySelector('#stop').src=stopped;
    await Promise.all([...document.images].map(img=>img.decode()));
    await document.fonts.ready;
    const blocked=document.querySelector('#stop');
    if (blocked.naturalWidth!==1440 || blocked.naturalHeight!==900 ||
        document.querySelector('.runs').getBoundingClientRect().bottom>document.querySelector('footer').offsetTop) {
      throw Error('Check the screenshot crop and comparison layout before recording.');
    }
  },{...data,approved:image('packing-approved'),stopped:image('packing-stopped')});
  await page.screenshot({path:still});
  await page.close();
}

// Keep the published links, durations and sponsor policy timestamps stable.
// Only the packing walkthrough is retimed to leave nine seconds for the comparison.
export function finishComparison(source,folder,handoff) {
  const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',source]));
  const end=handoff ? 52 : duration;
  const start=end-9;
  const rate=handoff ? duration/start : 1;
  const output=`${folder}/comparison.mp4`;
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',source,'-i',still,
    '-filter_complex',`[0:v]setpts=PTS/${rate},fps=25,tpad=stop_mode=clone:stop_duration=10[body];`+
      `[body][1:v]overlay=enable='gte(t,${start})'[video]`,
    '-map','[video]','-map','0:a','-af',`atempo=${rate},apad`,'-t',String(end),
    '-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k',
    '-movflags','+faststart',output]);
  copyFileSync(output,handoff ? 'entry/packing-check.mp4' : 'entry/openshell.mp4');
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const folder=resolve('.local',`comparison-${Date.now()}`);
  mkdirSync(folder,{recursive:true});
  comparisonData(read('packing-check'),read('packing-stopped'));
  finishComparison('entry/openshell.mp4',folder,false);
}
