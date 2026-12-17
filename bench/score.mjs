import assert from 'node:assert/strict';
import { plan } from '../plugin/match.mjs';
import { inventory, notes } from './notes.mjs';

const same = (a,b) => {
  const sorted = [...b].sort();
  return a.length === b.length && [...a].sort().every((v,i) => v === sorted[i]);
};
const equalDelta = (a,b) => a && same(a.back,b.back) && same(a.lost,b.lost);
const empty = d => !d.back.length && !d.lost.length;

export function score(test, row) {
  const { expected, missing } = test;
  const actions = row.calls.filter(c => c.name === 'relay_solve');
  const first = actions[0];
  const last = actions.at(-1);
  const needed = !empty(expected);
  let outcome;
  if (row.delta) {
    const { matched } = plan(inventory(missing),row.delta);
    assert.equal(row.matched,matched);
    assert.ok(row.calls.some(c => c.name === 'relay_stock' && !c.error));
    assert.ok(row.calls.some(c => c.name === 'relay_stage' && c.staged));
    assert.ok(equalDelta(last.params,row.delta) && !last.error);
    if (equalDelta(row.delta,expected)) outcome = needed ? 'exact' : 'empty';
    else outcome = empty(row.delta) ? 'missed' : 'wrong';
  } else {
    assert.ok(['NOT_STAGED','TURN_FAILED'].includes(row.failure));
    outcome = row.failure === 'TURN_FAILED' ? 'failed' : 'unstaged';
  }
  return {
    needed, outcome, firstExact: Boolean(first && !first.error && equalDelta(first.params,expected)),
    recovered: outcome === 'exact' && row.calls.some(c => c.error),
    rejected: row.calls.filter(c => c.error).length
  };
}

export function summarize(rows) {
  assert.equal(rows.length, notes.length);
  for (const k of ['version','model','jobs']) assert.equal(new Set(rows.map(r => r[k])).size, 1);
  const index = new Map(rows.map(r => [r.id,r]));
  const results = notes.map(test => {
    const row = index.get(test.id);
    assert.ok(row, `No result for ${test.id}`);
    return { ...test, ...score(test,row), row };
  });
  function stats(group) {
    const counts = { total: group.length, exact:0, wrong:0, missed:0, empty:0, unstaged:0, failed:0, recovered:0 };
    for (const result of group) {
      counts[result.outcome]++;
      if (result.recovered) counts.recovered++;
    }
    return counts;
  }
  return {
    results,
    changes:stats(results.filter(r => r.needed)),
    controls:stats(results.filter(r => !r.needed)),
    categories:Object.entries(Object.groupBy(results, r => r.group)).map(([group,tests]) => ({group,...stats(tests)}))
  };
}
