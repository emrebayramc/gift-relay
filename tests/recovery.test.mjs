import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../plugin/match.mjs';
import { rescue } from '../web/recovery.mjs';
import { winterHall } from '../sample/winter-hall.mjs';
import sample from '../sample/holly-house.json' with { type:'json' };
import { compare } from '../web/compare.mjs';
import turn from '../sample/winter-replay.mjs';

test('the 200-tag case preserves all 40 wraps and has a two-unit solution', () => {
  const {drive,delta} = winterHall();
  const p = plan(drive,delta);
  assert.equal(turn.note,winterHall().note);
  assert.deepEqual([...turn.delta.lost].sort(),delta.lost);
  assert.deepEqual(turn.delta.back,[]);
  const solve = turn.events.findLast(e=>e.name==='relay_solve').result;
  assert.deepEqual(solve.changes,p.changes);
  assert.deepEqual(solve.shortage,p.shortage);
  assert.ok(turn.events.at(-1).result.staged);
  assert.equal(p.drive.tags.length,200);
  assert.equal(p.drive.gifts.length,212);
  assert.equal(p.drive.tags.filter(t=>t.wrapped).length,40);
  assert.deepEqual(p.drive.tags.filter(t=>t.wrapped),drive.tags.filter(t=>t.wrapped));
  const {direct, ranked, relay} = compare(drive,delta,[],p);
  assert.equal(direct.matches,188);
  assert.equal(ranked.matches,198);
  assert.equal(ranked.reprints,38);
  assert.equal(relay.reprints,33);
  assert.equal(relay.matches,198);
  const {back,possible} = rescue(p);
  assert.equal(back.length,2);
  assert.equal(possible,200);
  assert.equal(plan(p.drive,{back}).matched,200);
  assert.equal(p.drive.missing.length,12);
});

test('recovery respects holds and does not suggest any gift for an impossible gap', () => {
  const hold = ['T03'];
  const p = plan(sample,{lost:['G01'],hold});
  assert.deepEqual(rescue(p,hold),{possible:12,back:['G01']});
  const impossible = {name:'Test',gifts:[{id:'A',name:'Kit'},{id:'B',name:'Book'}],
    tags:[{id:'X',wishes:['A'],assigned:'A'},{id:'Y',wishes:['A']}],missing:['B']};
  assert.deepEqual(rescue(plan(impossible)),{possible:1,back:[]});
});

test('minimum return count and achievable coverage agree with every subset on small drives', () => {
  for (const lost of [['G01','G03','G05'],['G10','G12','G02','G14'],['G01','G02','G03','G04','G05']]) {
    const p = plan(sample,{lost});
    const {back,possible} = rescue(p);
    const all = Array.from({length:2 ** lost.length},(_,mask) => lost.filter((_,i)=>mask & (1<<i)));
    const trials = all.map(units=>({ n:units.length, matches:plan(p.drive,{back:units}).matched }));
    const max = Math.max(...trials.map(t=>t.matches));
    assert.equal(possible,max);
    assert.equal(plan(p.drive,{back}).matched,max);
    assert.equal(back.length,Math.min(...trials.filter(t=>t.matches===max).map(t=>t.n)));
  }
});
