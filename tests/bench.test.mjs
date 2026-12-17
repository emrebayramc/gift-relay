import test from 'node:test';
import assert from 'node:assert/strict';
import { notes, inventory } from '../bench/notes.mjs';
import { score, summarize } from '../bench/score.mjs';
import { plan } from '../plugin/match.mjs';
import { compare } from '../web/compare.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};

test('the 100 distinct human-readable prompts have feasible stock expectations', () => {
  assert.equal(notes.length,100);
  assert.equal(new Set(notes.map(n => n.id)).size,100);
  assert.equal(new Set(notes.map(n => n.note)).size,100);
  assert.equal(notes.filter(n => n.expected.lost.length || n.expected.back.length).length,80);
  for (const n of notes) plan(inventory(n.missing),n.expected);
});

test('no false credit for technical failures, skipped staging, no-ops or the wrong gift', () => {
  function staged(delta) {
    return {delta, matched:plan(sample,delta).matched, calls:[
      {name:'relay_stock'}, {name:'relay_solve',params:delta}, {name:'relay_stage',staged:true}
    ]};
  }
  const good = staged(notes[0].expected);
  good.calls.splice(1,0,{name:'relay_solve',params:{lost:['G08'],back:[]},error:'Locked'});
  assert.equal(score(notes[0],good).recovered,true);
  assert.equal(score(notes[0],good).firstExact,false);
  assert.equal(score(notes[1],good).outcome,'wrong');
  assert.equal(score(notes[0],staged({lost:[],back:[]})).outcome,'missed');
  assert.equal(score(notes[80],staged({lost:[],back:[]})).outcome,'empty');
  assert.equal(score(notes[90],good).outcome,'wrong');
  assert.equal(score(notes[0],{failure:'NOT_STAGED',calls:[]}).outcome,'unstaged');
  assert.equal(score(notes[80],{failure:'TURN_FAILED',calls:[]}).outcome,'failed');
  assert.throws(() => summarize([good]));
});

test('direct substitution and rank-only preserve all physical locks', () => {
  const delta = { lost:['G01'],back:[] };
  const result = compare(sample,delta);
  assert.equal(result.direct.matches,11);
  assert.equal(result.relay.matches,12);
  assert.equal(result.ranked.matches,12);
  assert.equal(result.relay.reprints,4);
  const held = compare(sample,delta,['T03']);
  assert.equal(held.relay.matches,11);
  assert.equal(held.ranked.matches,11);
  assert.equal(held.direct.matches,11);
});
