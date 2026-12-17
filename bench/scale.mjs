import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { winterHall } from '../sample/winter-hall.mjs';
import { plan } from '../plugin/match.mjs';
import { compare } from '../web/compare.mjs';

const size = Number(process.argv[2] || 200);
const { drive, delta, note } = winterHall(size);
const rounds = 31;
const scores = compare(drive, delta);
const times = [];
for (let i = 0; i < rounds + 3; i++) {
  const start = performance.now();
  const result = plan(drive, delta);
  if (i >= 3) times.push(+(performance.now() - start).toFixed(2));
  const used = new Set(delta.lost);
  for (const [j,t] of result.drive.tags.entries()) {
    if (drive.tags[j].wrapped) assert.equal(t.assigned, drive.tags[j].assigned);
    if (t.assigned === null) continue;
    assert.ok(!used.has(t.assigned) && drive.tags[j].wishes.includes(t.assigned));
    used.add(t.assigned);
  }
  assert.equal(result.matched, scores.ranked.matches);
  assert.ok(scores.relay.reprints <= scores.ranked.reprints);
}
const ordered = [...times].sort((a,b) => a-b);
const report = {
  note, tags: size, gifts: drive.gifts.length, wrapped: drive.tags.filter(t => t.wrapped).length, scores,
  solver: { model: cpus()[0].model, node: process.version, warmups:3, rounds, ms:times,
    median:ordered[Math.floor(rounds/2)], p95:ordered[Math.ceil(rounds*0.95)-1] }
};
console.log(report);
if (size === 200) writeFileSync('bench/scale.json',JSON.stringify(report,null,2)+'\n');
