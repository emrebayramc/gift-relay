import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { compareLabel, labelBatch } from '../plugin/labels.mjs';
import { plan } from '../plugin/match.mjs';
import { winterHall } from '../sample/winter-hall.mjs';

const drives=readFileSync('bench/drives.jsonl','utf8').trim().split('\n').map(JSON.parse);
const totals={drives:drives.length,withGaps:0,remove:0,reprint:0,noReplacement:0,oldStillOnHandAndWishedFor:0,
  movedToAnotherTag:0,oldRejected:0,newAccepted:0,duplicatesIgnored:0};
for (const {seed,lost,relay} of drives) {
  const {drive:original}=winterHall(200,seed);
  const {drive,changes}=plan(original,{lost});
  const {remove,labels}=labelBatch(changes);
  assert.equal(remove.length,relay.displaced);
  assert.equal(labels.length,relay.reprints);
  const before=new Map(original.tags.map(t=>[t.id,t]));
  const after=new Map(drive.tags.map(t=>[t.id,t]));
  const changed=drive.tags.filter(t=>before.get(t.id).assigned!==t.assigned);
  assert.deepEqual(remove,changed.map(t=>({tag:t.id,unit:before.get(t.id).assigned})));
  assert.deepEqual(labels,changed.filter(t=>t.assigned).map(t=>({tag:t.id,unit:t.assigned})));
  totals.remove+=remove.length;
  totals.reprint+=labels.length;
  if (remove.length>labels.length) totals.withGaps++;
  for (const {tag,unit} of remove) {
    if (!after.get(tag).assigned) totals.noReplacement++;
    if (!drive.missing.includes(unit) && after.get(tag).wishes.includes(unit)) totals.oldStillOnHandAndWishedFor++;
    if (drive.tags.some(t=>t.id!==tag && t.assigned===unit)) totals.movedToAnotherTag++;
    assert.equal(compareLabel(drive,changes,[],tag,unit).kind,'retired');
    totals.oldRejected++;
  }
  const checked=[];
  for (const {tag,unit} of labels) {
    assert.equal(compareLabel(drive,changes,checked,tag,unit).kind,'match');
    totals.newAccepted++;
    checked.push(tag);
    assert.equal(compareLabel(drive,changes,checked,tag,unit).kind,'repeat');
    totals.duplicatesIgnored++;
  }
}
const output=JSON.stringify(totals,null,2)+'\n';
if (process.argv.includes('--write')) writeFileSync('bench/labels.json',output);
else assert.equal(readFileSync('bench/labels.json','utf8'),output);
console.log(output);
