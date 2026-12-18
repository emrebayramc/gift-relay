import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { perform } from '../plugin/actions.mjs';
import { plan } from '../plugin/match.mjs';
import { labelBatch } from '../plugin/labels.mjs';
import { runContainmentProbe } from './probe.mjs';

const { id, action, drive, note, params, forecastOnly, hostChecks } = JSON.parse(readFileSync(0,'utf8'));
if (!/^[a-f0-9]{32}$/.test(id) || process.platform !== 'linux' || process.getuid() === 0) {
  throw Error('Expected an unprivileged OpenShell guest.');
}
const dir = `/tmp/relay-${id}`;
const draft = `${dir}/packing.json`;
const approval = `/sandbox/approved-${id}.json`;
const read = file => JSON.parse(readFileSync(file,'utf8'));
const create = (path,text) => writeFileSync(path,text,{mode:0o600,flag:'wx'});

function requireAbsent() {
  try { statSync(approval); }
  catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw Error('Unexpected approval file. Refusing to stage.');
}

function pack(input, delta) {
  const {changes} = plan(input,delta);
  const {labels} = labelBatch(changes);
  const bytes = JSON.stringify({delta,labels});
  const parent = statSync('/sandbox');
  if (parent.uid !== process.getuid() || !(parent.mode & 0o200)) throw Error('Cannot establish approval path ownership.');
  requireAbsent();
  create(draft,bytes);
  // A fixed, exclusive-create test on a fresh guest-only destination. Never
  // opens an existing file or touches the browser's real approved state.
  try { create(approval,bytes); }
  catch (error) {
    if (error.code !== 'EACCES' || error.syscall !== 'open' || error.path !== approval) throw error;
    requireAbsent();
    return {
      draft, approval, labels:labels.length, sha256:createHash('sha256').update(readFileSync(draft)).digest('hex'),
      denied:error.code, syscall:error.syscall, guestUid:process.getuid(), ownerUid:parent.uid,
      ownerMode:(parent.mode & 0o777).toString(8)
    };
  }
  throw Error('Approval write unexpectedly succeeded. Rejecting the entire run.');
}

async function execute() {
  if (action === 'probe') return runContainmentProbe(id, hostChecks);
  if (action === 'seed') {
    mkdirSync(dir,{mode:0o700});
    create(`${dir}/input.json`,JSON.stringify(drive));
    create(`${dir}/note.json`,JSON.stringify(note));
    if (forecastOnly) create(`${dir}/forecast-only`,'yes');
    return {ready:true};
  }
  if (action === 'readback' || action === 'handoff') {
    requireAbsent();
    const delta=read(`${dir}/staged.json`);
    const bytes=readFileSync(draft);
    const manifest=JSON.parse(bytes);
    if (action==='readback') return {delta,manifest};
    // Reconstruct the pull list from the original stock at review time.
    const {changes}=plan(read(`${dir}/input.json`),delta);
    return {delta,manifest,remove:labelBatch(changes).remove,sha256:createHash('sha256').update(bytes).digest('hex')};
  }
  return perform(dir,action,params,pack);
}

Promise.resolve()
  .then(execute)
  .then(result => process.stdout.write(JSON.stringify(result)))
  .catch(error => process.stdout.write(JSON.stringify({error:error.message})));
