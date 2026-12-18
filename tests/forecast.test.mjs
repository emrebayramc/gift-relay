import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forecast, wrapSummary } from '../plugin/forecast.mjs';
import { plan } from '../plugin/match.mjs';
import plugin from '../plugin/index.mjs';
import { perform } from '../plugin/actions.mjs';
import { winterHall } from '../sample/winter-hall.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};
import record from '../sample/forecast.json' with {type:'json'};

test('the recorded OpenClaw run locks a single jointly feasible batch, not the entire shelf',()=>{
  const before = structuredClone(sample);
  assert.deepEqual(record.forecast,wrapSummary(sample,['G01']));
  assert.deepEqual(record.events.map(e=>e.name),['relay_stock','relay_forecast']);
  const {stable,flexible,waiting,ifLate,ifAllWrapped} = forecast(sample,['G01']);
  assert.deepEqual(stable,['T06','T08','T09','T11']);
  assert.deepEqual(flexible,['T02','T03','T04']);
  assert.deepEqual(waiting,['T01']);
  assert.equal(ifLate,12);
  assert.equal(ifAllWrapped,11);
  assert.equal(plan(sample,{lost:['G01'],hold:stable}).matched,12);
  for (const tag of flexible) assert.equal(forecast(sample,['G01'],[tag]).ifLate,11);
  assert.deepEqual(sample,before);
});

test('a 200-tag van failure keeps 198 matches after wrapping the entire recommended batch',()=>{
  const {drive,delta}=winterHall();
  const f=forecast(drive,delta.lost);
  assert.deepEqual([f.wrapped.length,f.stable.length,f.flexible.length,f.waiting.length],[40,125,23,12]);
  assert.equal(f.ifAllWrapped,188);
  assert.equal(plan(drive,{...delta,hold:f.stable}).matched,198);
});

test('a spare can be pending, but malformed, already lost or wrapped gifts cannot',()=>{
  assert.equal(forecast(sample,['G05']).stable.length,8);
  assert.throws(()=>forecast(sample,[]),/Choose/);
  assert.throws(()=>forecast(sample,['G99']),/stock/);
  assert.throws(()=>forecast(sample,['G01','G01']),/stock/);
  assert.throws(()=>forecast(sample,['G06']),/locked/);
  assert.throws(()=>forecast({...sample,missing:['G14']},['G14']),/stock/);
  assert.throws(()=>forecast(plan(sample,{lost:['G10']}).drive,['G01']),/Match the open/);
});

test('forecast mode cannot create or stage a stock draft',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'forecast-'));
  t.after(()=>rmSync(dir,{recursive:true}));
  writeFileSync(join(dir,'forecast-only'),'yes');
  writeFileSync(join(dir,'note.json'),JSON.stringify(record.note));
  writeFileSync(join(dir,'input.json'),JSON.stringify(sample));
  const tools={};
  plugin.register({pluginConfig:{runDir:dir,forecastOnly:true},registerTool(tool){tools[tool.name]=tool;}});
  assert.deepEqual(Object.keys(tools),['relay_stock','relay_forecast']);
  assert.throws(()=>perform(dir,'relay_forecast',{pending:['G01']}),/first/);
  await tools.relay_stock.execute('read',{});
  assert.throws(()=>perform(dir,'relay_forecast',{pending:['G04']}),/identified/);
  assert.throws(()=>perform(dir,'relay_forecast',{pending:['G01','G03']}),/explicitly confirmed/);
  assert.equal((await tools.relay_forecast.execute('sim',{pending:['G01']})).details.ifLate,12);
  for (const name of ['relay_solve','relay_stage']) assert.throws(()=>perform(dir,name,{}),/unavailable/);
  for (const file of ['draft.json','staged.json']) assert.ok(!existsSync(join(dir,file)));
});

// Enumerate all legal assignments independently of the matching library.
function maxCoverage(tags, unavailable, forced) {
  function visit(i) {
    if (i === tags.length) return 0;
    const tag=tags[i];
    if (forced.has(tag.id)) return 1+visit(i+1);
    let best=visit(i+1);
    for (const unit of tag.wishes) {
      if (unavailable.has(unit)) continue;
      unavailable.add(unit);
      best=Math.max(best,1+visit(i+1));
      unavailable.delete(unit);
    }
    return best;
  }
  return visit(0);
}

test('every possible wrapping subset on 150 small seeded drives agrees with the maximum batch',()=>{
  let seed=20261218;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let k=0;k<150;k++){
    const gifts=sample.gifts.slice(0,7);
    const tags=gifts.slice(0,5).map(({id},i)=>({
      id:`A${i}`,assigned:id,wrapped:i>0 && random()<.2,
      wishes:gifts.filter(g=>g.id===id || random()<.32).map(g=>g.id)
    }));
    const pending=random()<.5?['G01']:['G01','G07'];
    const drive={name:'Generated',gifts,tags};
    const f=forecast(drive,pending);
    const candidates=tags.filter(t=>!t.wrapped && !pending.includes(t.assigned));
    let maximum=-1, count=-1;
    for(let mask=0;mask<2**candidates.length;mask++){
      const selected=candidates.filter((_,i)=>mask & (1<<i));
      const fixed=tags.filter(t=>t.wrapped || selected.includes(t));
      const n=maxCoverage(tags,new Set([...pending,...fixed.map(t=>t.assigned)]),new Set(fixed.map(t=>t.id)));
      if(n>maximum || (n===maximum && selected.length>count)){
        maximum=n;
        count=selected.length;
      }
    }
    assert.equal(f.ifLate,maximum);
    assert.equal(f.stable.length,count);
    assert.equal(plan(drive,{lost:pending,hold:f.stable}).matched,maximum);
  }
});
