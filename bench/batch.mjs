import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { winterHall } from '../sample/winter-hall.mjs';
import { compare } from '../web/compare.mjs';
import { rescue } from '../web/recovery.mjs';
import { plan } from '../plugin/match.mjs';

// Independent coverage oracle: augment a bipartite matching one tag at a time.
// No assignment cost matrix, existing-tag preference or rank objective here.
function maxSize(drive, lost, direct = false) {
  const fixed = drive.tags.filter(t=>t.wrapped || (direct && !lost.includes(t.assigned)));
  const blocked = new Set([...lost,...fixed.map(t=>t.assigned)]);
  const owners = new Map();
  function give(tag,seen) {
    for (const id of tag.wishes) {
      if (blocked.has(id) || seen.has(id)) continue;
      seen.add(id);
      if (!owners.has(id) || give(owners.get(id),seen)) {
        owners.set(id,tag);
        return true;
      }
    }
    return false;
  }
  for (const t of drive.tags) if (!fixed.includes(t)) give(t,new Set());
  return fixed.length + owners.size;
}

const results = [];
for (let seed=1;seed<=50;seed++) {
  const {drive,delta} = winterHall(200,seed);
  const p = plan(drive,delta);
  const {direct,ranked,relay} = compare(drive,delta,[],p);
  assert.equal(direct.matches,maxSize(drive,delta.lost,true));
  assert.equal(relay.matches,maxSize(drive,delta.lost));
  assert.equal(relay.matches,ranked.matches);
  assert.ok(relay.reprints <= ranked.reprints);
  const {back,possible} = rescue(p);
  assert.equal(possible,200);
  assert.equal(back.length,200-relay.matches);
  assert.equal(plan(p.drive,{back}).matched,200);
  results.push({seed,lost:delta.lost,direct,ranked,relay,back});
}
writeFileSync('bench/drives.jsonl',results.map(r=>JSON.stringify(r)).join('\n')+'\n');
console.table(['direct','ranked','relay'].map(method=>({method,...Object.fromEntries(
  ['matches','first','reprints','displaced'].map(key=>[key,results.reduce((sum,r)=>sum+r[method][key],0)])
)})));
