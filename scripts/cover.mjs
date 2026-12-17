import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('entry', {recursive:true});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({viewport:{width:1600,height:672}});
  await page.goto(new URL('../dist/index.html', import.meta.url).href);
  await page.waitForSelector('.proposed .toy');
  await page.evaluate(() => {
    const bow = document.querySelector('.brand svg').outerHTML;
    const toys = [...document.querySelectorAll('.proposed .toy')].map(el => el.outerHTML);
    const tag = (num, left, top, deg, bg) => `
      <div style="position:absolute;left:${left}px;top:${top}px;transform:rotate(${deg}deg);filter:drop-shadow(0 10px 8px #052b2540)">
        <div style="width:225px;height:330px;background:${bg};clip-path:polygon(25% 0,75% 0,100% 17%,100% 100%,0 100%,0 17%);border-radius:12px;text-align:center;padding-top:22px;color:#103e34">
          <div style="margin:auto;width:30px;height:30px;border:5px solid #dcaa54;background:#103e34;border-radius:50%"></div>
          ${toys[num-1]}<div style="font-size:34px;font-weight:760">T0${num}</div>
        </div>
        <div style="position:absolute;bottom:288px;left:107px;width:11px;height:360px;border-radius:5px;background:#ff795d"></div>
      </div>`;
    const sparkle = (x,y,s) => `<svg style="position:absolute;left:${x}px;top:${y}px" width="${s}" height="${s}" viewBox="0 0 64 64"><path d="M32 0Q34 29 64 32Q34 35 32 64Q29 35 0 32Q29 29 32 0" fill="#ffce73"/></svg>`;
    document.body.innerHTML = `<style>.toy{width:165px;height:165px;margin:22px auto 8px}:root,body{background:#103e34;overflow:hidden}</style>
      <div style="padding:105px 0 0 90px;color:#fff7e7;">
        <div style="display:flex;gap:16px;align-items:center;font:560 43px Fraunces">${bow}
          Gift Relay <span style="margin-left:20px;font:540 28px DM;color:#acd8c9;border-left:2px solid #729c89;padding-left:30px">Built with OpenClaw</span></div>
        <div style="margin-top:66px;font:540 91px/1.15 Fraunces">One cancellation.<br><span style="color:#ff937a">Four swaps.</span><br>Twelve wishes.</div>
      </div>
      ${tag(1,985,119,14,'#fff2d8')}${tag(4,1230,215,-12,'#f5edcf')}
      ${sparkle(886,326,63)}${sparkle(1160,515,42)}${sparkle(1467,139,57)}${sparkle(927,385,18)}${sparkle(1199,565,18)}`;
  });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path:'entry/cover.png'});
} finally { await browser.close(); }
