import test from 'node:test';
import assert from 'node:assert/strict';
import { compareLabel, labelBatch } from '../plugin/labels.mjs';
import { plan } from '../plugin/match.mjs';
import { verifyHandoff } from '../openshell/bridge.mjs';
import { checkBatch,reviewMode } from '../web/handoff.mjs';
import { packingStatus,restoreProgress,validInitials } from '../web/packing-progress.mjs';
import { winterHall } from '../sample/winter-hall.mjs';
import drive from '../sample/holly-house.json' with {type:'json'};
import record from '../entry/openshell-turn.json' with {type:'json'};
import accepted from '../entry/packing-check.json' with {type:'json'};
import stopped from '../entry/packing-stopped.json' with {type:'json'};
import { comparisonData } from '../scripts/film-comparison.mjs';

const {delta,proof}=record;
const {changes,drive:after}=plan(drive,delta);
const batch=labelBatch(changes);
const receipt=record.events.at(-1).result.receipt;
const id=receipt.draft.match(/relay-([a-f0-9]{32})\//)[1];
const secondRead={delta,manifest:{delta,labels:proof.manifest},remove:batch.remove,sha256:proof.sha256};
const verify=data=>verifyHandoff(drive,record.note,data,receipt,id);

test('paper recall includes missing labels even when no replacement exists',()=>{
  const winter=winterHall();
  const many=labelBatch(plan(winter.drive,winter.delta).changes);
  assert.equal(many.remove.length,35);
  assert.equal(many.labels.length,33);
  assert.deepEqual(many.remove.filter(row=>!many.labels.some(l=>l.tag===row.tag)).map(row=>row.tag),['T018','T097']);
  const gap=plan(drive,{lost:['G01','G05']});
  assert.deepEqual(labelBatch(gap.changes),{remove:[{tag:'T01',unit:'G01'}],labels:[]});
  assert.match(compareLabel(gap.drive,gap.changes,[],'T01','G01').message,/no replacement/);
  const returned=plan(gap.drive,{back:['G01']});
  assert.deepEqual(labelBatch(returned.changes),{remove:[],labels:[{tag:'T01',unit:'G01'}]});
});

test('an old wish-list match is not necessarily an approved label',()=>{
  const check=(id,gift,already=[])=>compareLabel(after,changes,already,id,gift);
  assert.ok(drive.tags[1].wishes.includes('G02'));
  assert.deepEqual(check('T02','G02'),{kind:'retired',message:'Instant camera (G02) goes to T01. T02 needs Paint set (G03).'});
  assert.deepEqual(check('T02','G03'),{kind:'match',message:'Pack for T02: Paint set (G03). Instant camera (G02) goes to T01.'});
  assert.match(check('T02','G03',['T02']).message,/Paint set \(G03\) already checked for T02/);
  assert.match(check('T02','G12').message,/T02 needs Paint set \(G03\)/);
  assert.equal(check('T05','G06').kind,'outside');
});

test('checked pairs never count as removals, including when upgrading a saved checklist',()=>{
  const legacy={at:42,checked:['T01','T01','T05','T09']};
  assert.deepEqual(restoreProgress(legacy,42,batch),{checked:['T01'],removed:{}});
  const signed={...legacy,removed:{T02:'AB',T03:'',T04:'999',T08:'CD'}};
  assert.deepEqual(restoreProgress(signed,42,batch),{checked:['T01'],removed:{T02:'AB'}});
  assert.deepEqual(restoreProgress(signed,43,batch),{checked:[],removed:{}});
  assert.equal(validInitials('ABCD'),false);
  assert.equal(validInitials('Z'),true);
});

test('a completed handoff requires both sets, even for removal-only and return-only batches',()=>{
  for (const lists of [batch,{...batch,remove:[]},{...batch,labels:[]}]) {
    const signed=Object.fromEntries(lists.remove.map(({tag})=>[tag,'AB']));
    const checked=lists.labels.map(({tag})=>tag);
    assert.equal(packingStatus(lists,{checked,removed:signed}),'Label handoff complete.');
    if (lists.remove.length) assert.match(packingStatus(lists,{checked,removed:{}}),/removal sign-off/);
    if (checked.length) assert.match(packingStatus(lists,{checked:[],removed:signed}),/still need checking/);
  }
});

test('fresh guest bytes and the whole removal list must agree with the original plan',()=>{
  assert.deepEqual(verify(secondRead),{...batch,delta,sha256:proof.sha256});
  for (const diff of [{sha256:'changed'},{remove:[]},{remove:batch.remove.toReversed()},
    {manifest:{delta,labels:[]}}]) assert.throws(()=>verify({...secondRead,...diff}));
});

test('the film compares separate approvals for the same four labels, never two copies of one run',()=>{
  const data=comparisonData(accepted,stopped);
  assert.equal(data.digest,receipt.sha256.slice(0,16));
  assert.deepEqual(data.pairs,batch.labels.map(({tag,unit})=>`${tag} : ${unit}`));
  assert.deepEqual(accepted.counts,['1 / 4','1 / 4']);
  for (const diff of [{unchanged:false},{status:200},{draft:accepted.draft},
    {draft:{...stopped.draft,proof:{...stopped.draft.proof,manifest:[]}}}]) {
    assert.throws(()=>comparisonData(accepted,{...stopped,...diff}));
  }
});

test('a recorded comparison makes no live claim; holds and corrections are manual',async()=>{
  const replay={...record,source:'Sample replay'};
  assert.equal(reviewMode(replay,[]),'recorded');
  assert.equal(await checkBatch(replay,changes,()=>assert.fail()),'recorded');
  assert.equal(reviewMode(record,[]),'live');
  assert.equal(reviewMode(record,['T03']),'edited');
  assert.equal(reviewMode({...record,source:'Corrected'},[]),'edited');
  assert.equal(reviewMode({source:'Manual'},[]),'local');
});

test('browser approval requires a matching guest response and current receipt',async()=>{
  const readback=verify(secondRead);
  assert.equal(await checkBatch(record,changes,path=>{
    assert.equal(path,proof.draft);
    return readback;
  }),'live');
  await assert.rejects(checkBatch(record,changes,()=>{throw Error('VM unavailable');}),/unavailable/);
  for (const diff of [{sha256:'old'},{remove:[]},{labels:[]},{delta:{lost:['G02'],back:[]}}]) {
    await assert.rejects(checkBatch(record,changes,()=>({...readback,...diff})),/differ/);
  }
  await assert.rejects(checkBatch(record,changes.slice(1),()=>assert.fail()),/receipt/);
  await assert.rejects(checkBatch({...record,proof:{...proof,sha256:'old'}},changes,()=>assert.fail()),/receipt/);
});
