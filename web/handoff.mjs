import { labelBatch } from '../plugin/labels.mjs';

export function reviewMode(draft,hold) {
  if (!draft.proof) return 'local';
  if (draft.source==='Corrected' || hold.length) return 'edited';
  return draft.source==='Sample replay' ? 'recorded' : 'live';
}

export async function checkBatch(draft,changes,recheck) {
  const {proof,delta,events}=draft;
  const {remove,labels}=labelBatch(changes);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const solved=events.findLast(e=>e.name==='relay_solve' && !e.result.error);
  const staged=events.findLast(e=>e.name==='relay_stage' && e.result.staged);
  const bytes=new TextEncoder().encode(JSON.stringify({delta,labels}));
  const raw=await crypto.subtle.digest('SHA-256',bytes);
  const sha256=Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('');
  if (!proof.readback || proof.denied!=='EACCES' || proof.labels!==labels.length ||
      !same(proof.manifest,labels) || !same(solved?.result.changes,changes) ||
      !staged?.result.receipt || staged.result.receipt.draft!==proof.draft || staged.result.receipt.sha256!==sha256 ||
      proof.sha256!==sha256) throw Error('The reviewed labels differ from the receipt. Run a fresh update.');
  if (draft.source==='Sample replay') return 'recorded';
  const batch=await recheck(proof.draft);
  if (batch.sha256!==sha256 || !same(batch.delta,delta) || !same(batch.labels,labels) || !same(batch.remove,remove)) {
    throw Error('The packing lists differ from the live draft. No approval saved.');
  }
  return 'live';
}

export async function recheckGuest(draft) {
  let response;
  try {
    response=await fetch('/api/handoff',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({draft,openShell:true}),signal:AbortSignal.timeout(30000)});
  } catch {
    throw Error('Live OpenShell check unavailable. No approval saved.');
  }
  const result=await response.json();
  if (!response.ok) throw Error(result.error || 'OpenShell check failed.');
  return result;
}
