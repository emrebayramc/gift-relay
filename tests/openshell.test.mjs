import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPolicy,verifyManifest } from '../openshell/bridge.mjs';
import { plan } from '../plugin/match.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};
import record from '../entry/openshell-turn.json' with {type:'json'};

const { proof, note, delta } = record;
const status = {
  name:proof.box, phase:'Ready', policy_source:'sandbox', policy:proof.policy,
  main_process_instance_id:'test-instance', current_policy_version:proof.revision
};
const [,,stage] = record.events;
const receipt = stage.result.receipt;
const id = receipt.draft.match(/relay-([a-f0-9]{32})\//)[1];
const manifest = {delta,labels:proof.manifest};
const verify = (candidate,body = manifest) => verifyManifest(sample,note,{delta,manifest:body},candidate,id);

test('OpenShell capture agrees with the recorded policy, tool sequence and all four printed units',()=>{
  assert.deepEqual(record.events.map(e=>e.name),['relay_stock','relay_solve','relay_stage']);
  assert.equal(checkPolicy(status).revision,proof.revision);
  assert.equal(proof.readback,true);
  assert.equal(plan(sample,delta).matched,12);
  assert.deepEqual(verify(receipt),{delta,labels:proof.manifest});
  assert.deepEqual(proof.manifest.map(x=>x.unit),['G02','G03','G04','G05']);
  for (const [key,value] of Object.entries(receipt)) assert.equal(proof[key],value);
});

test('missing VM, weaker policy, broad write access or network rules fail before execution',()=>{
  for (const change of [{phase:'Stopped'},{main_process_instance_id:null},{policy:null},
    {policy_source:'global'},{current_policy_version:0}]) {
    assert.throws(()=>checkPolicy({...status,...change}),/restricted policy/);
  }
  for (const change of [
    p=>{p.landlock.compatibility='best_effort';},
    p=>{p.filesystem_policy.read_write.push('/sandbox');},
    p=>{p.filesystem_policy.include_workdir=true;},
    p=>{p.network_policies={unexpected:{}};}
  ]) {
    const policy = structuredClone(status.policy);
    change(policy);
    assert.throws(()=>checkPolicy({...status,policy}),/restricted policy/);
  }
});

test('a missing path, wrong receipt, non-owner, stale nonce or edited unit is not verified',()=>{
  for (const changes of [{denied:'ENOENT'},{denied:'EPERM'},{syscall:'stat'},{labels:0},{sha256:'invalid'},
    {ownerMode:'555'},{guestUid:0},{ownerUid:0},{approval:'/sandbox/other.json'},{draft:'/tmp/other.json'}]) {
    assert.throws(()=>verify({...receipt,...changes}),/evidence/);
  }
  assert.throws(()=>verify(receipt,{...manifest,labels:manifest.labels.slice(1)}),/evidence/);
});
