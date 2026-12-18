import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { plan } from '../plugin/match.mjs';
import { forecast } from '../plugin/forecast.mjs';
import { checkEvidence } from '../plugin/evidence.mjs';
import { winterHall } from '../sample/winter-hall.mjs';
import { inventory,notes } from './notes.mjs';
import { score } from './score.mjs';

const read = name => readFileSync(`bench/${name}.jsonl`,'utf8').trim().split('\n').map(JSON.parse);
const totals = {drives:0, onHand:0, wrapNow:0, keepOpen:0, ifLate:0, ifAllWrapped:0};
for (const {seed,lost,direct,relay} of read('drives')) {
  const {drive,delta}=winterHall(200,seed);
  assert.deepEqual(delta.lost,lost);
  const f=forecast(drive,lost);
  const locked=plan(drive,{lost,hold:f.stable});
  assert.equal(locked.matched,relay.matches);
  assert.equal(f.ifLate,relay.matches);
  assert.equal(f.ifAllWrapped,direct.matches);
  assert.equal(f.stable.length+f.flexible.length+f.waiting.length+f.wrapped.length,200);
  assert.equal(f.waiting.length,12);
  assert.equal(f.wrapped.length,40);
  totals.drives++;
  totals.wrapNow+=f.stable.length;
  totals.keepOpen+=f.flexible.length;
  totals.onHand+=f.stable.length+f.flexible.length;
  totals.ifLate+=f.ifLate;
  totals.ifAllWrapped+=f.ifAllWrapped;
}
const replay={acceptedExact:0,rejectedWrong:[],totalProposals:0};
for (const row of read('revised')) {
  if (!row.delta) continue;
  const test=notes.find(n=>n.id===row.id);
  const {outcome}=score(test,row);
  if (outcome==='exact') {
    checkEvidence(inventory(test.missing).gifts,test.note,row.delta);
    replay.acceptedExact++;
  } else {
    assert.equal(outcome,'wrong');
    assert.throws(()=>checkEvidence(inventory(test.missing).gifts,test.note,row.delta),/explicitly confirmed/);
    replay.rejectedWrong.push(test.id);
  }
  replay.totalProposals++;
}
const output=JSON.stringify({totals,replay},null,2)+'\n';
if (process.argv.includes('--write')) writeFileSync('bench/wrapping.json',output);
else assert.equal(readFileSync('bench/wrapping.json','utf8'),output);
console.log(output);
