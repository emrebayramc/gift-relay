import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, validate } from '../plugin/match.mjs';
import sample from '../sample/holly-house.json' with { type: 'json' };
import capture from '../sample/turn.json' with { type: 'json' };

test('recorded tool calls reproduce a four-change rescue without changing input', () => {
  const { changes, matched, direct, drive, shortage } = plan(sample, capture.delta);
  const solved = capture.events.find(e => e.result.changes);
  assert.deepEqual(solved.params, capture.delta);
  assert.deepEqual(changes, solved.result.changes);
  assert.equal(capture.events.at(-1).result.staged, true);
  assert.deepEqual(changes.map(c => c.to), ['G02','G03','G04','G05']);
  assert.equal(matched, 12);
  assert.equal(direct, 11);
  assert.equal(shortage, null);
  assert.deepEqual(sample.missing, []);
  assert.equal(drive.tags[4].assigned, 'G06');
  assert.deepEqual(plan(drive, { back: ['G01'] }).changes, []);
});

test('an additional lock gives a witness, not an invented substitute', () => {
  const result = plan(sample, { lost: ['G01'], hold: ['T03'] });
  assert.deepEqual(result.shortage, {
    tags: ['T01','T02'], gifts: ['G02'], blocked: ['G01','G06','G03'], gap: 1
  });
  assert.equal(result.matched, 11);
  assert.equal(result.drive.tags[2].assigned, 'G03');
});

test('wrapped, duplicate, unknown, and inconsistent changes fail closed', () => {
  assert.throws(() => plan(sample, {lost:['G06']}), /locked/);
  assert.throws(() => plan(sample, {lost:['G15']}), /not in stock/);
  assert.throws(() => plan(sample, {lost:['G01','G01']}), /not in stock/);
  assert.throws(() => plan(sample, {back:['G03']}), /not missing/);
  assert.throws(() => validate({...sample, missing:['G01']}), /unavailable/);
  assert.throws(() => validate({...sample, gifts:[...sample.gifts,sample.gifts[0]]}), /Duplicate/);
  assert.throws(() => validate({...sample, tags:[{id:'A',wishes:['G16']}]}), /wish list/);
  assert.throws(() => plan(sample, {hold:['T99']}), /held/);
  assert.equal(validate({...sample, donor:'unused'}).donor, undefined);
});

test('all locked, no stock, and equal ranked choices', () => {
  assert.deepEqual(plan({...sample, tags:sample.tags.map(t => ({...t,wrapped:true}))}).changes, []);
  const drive = { ...sample, tags: [{ id:'A', wishes:['G01','G02'] }] };
  assert.equal(plan(drive).drive.tags[0].assigned, 'G01');
  assert.equal(plan(drive,{lost: sample.gifts.map(g => g.id)}).shortage.gap, 1);
});

// Independent enumeration: no assignment costs and no Hungarian solver.
function exhaustive(tags, unavailable) {
  let best = [Infinity, Infinity, Infinity];
  function visit(i, gaps, moves, rank) {
    if (i === tags.length) {
      if (gaps < best[0] || gaps === best[0] && (moves < best[1] || moves === best[1] && rank < best[2])) {
        best = [gaps, moves, rank];
      }
      return;
    }
    const t = tags[i];
    if (t.wrapped) return visit(i + 1, gaps, moves, rank + t.wishes.indexOf(t.assigned));
    visit(i + 1, gaps + 1, moves + Number(!!t.assigned), rank);
    t.wishes.forEach((gift, r) => {
      if (unavailable.has(gift)) return;
      unavailable.add(gift);
      visit(i + 1, gaps, moves + Number(!!t.assigned && t.assigned !== gift), rank + r);
      unavailable.delete(gift);
    });
  }
  visit(0, 0, 0, 0);
  return best;
}

test('500 seeded drives agree with exhaustive coverage, disruption, and rank optima', () => {
  let seed = 84;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 500; n++) {
    const gifts = sample.gifts.slice(0, Math.floor(random()*6)+1);
    const tags = sample.tags.slice(0, Math.floor(random()*6)+1).map(({id},i) => {
      const wishes = gifts.filter(() => random() < 0.55).map(g => g.id);
      const assigned = gifts[i] && random() < 0.75 ? gifts[i].id : null;
      if (assigned && !wishes.includes(assigned)) wishes.push(assigned);
      if (!wishes.length) wishes.push(gifts[0].id);
      return { id, wishes, assigned, wrapped: !!assigned && random() < 0.25 };
    });
    const locked = tags.filter(t => t.wrapped).map(t => t.assigned);
    const lost = gifts.map(g => g.id).filter(g => !locked.includes(g) && random() < 0.23);
    const { drive, matched, changes, shortage } = plan({name:'Test',gifts,tags},{lost});
    const rank = drive.tags.reduce((r,t) => r + (t.assigned ? t.wishes.indexOf(t.assigned) : 0),0);
    const score = [tags.length - matched, changes.filter(c => c.from).length, rank];
    assert.deepEqual(score, exhaustive(tags, new Set([...locked,...lost])));
    assert.equal(shortage?.gap ?? 0, score[0]);
    assert.deepEqual(drive.tags.filter(t => t.wrapped), tags.filter(t => t.wrapped));
  }
});
