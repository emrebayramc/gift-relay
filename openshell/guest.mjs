import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { perform } from '../plugin/actions.mjs';
import { plan } from '../plugin/match.mjs';

const { id, action, drive, note, params, forecastOnly } = JSON.parse(readFileSync(0,'utf8'));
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
  const labels = changes.filter(c=>c.to).map(c=>({tag:c.tag, unit:c.to}));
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

function execute() {
  if (action === 'seed') {
    mkdirSync(dir,{mode:0o700});
    create(`${dir}/input.json`,JSON.stringify(drive));
    create(`${dir}/note.json`,JSON.stringify(note));
    if (forecastOnly) create(`${dir}/forecast-only`,'yes');
    return {ready:true};
  }
  if (action === 'readback') {
    requireAbsent();
    return {delta:read(`${dir}/staged.json`), manifest:read(draft)};
  }
  return perform(dir,action,params,pack);
}

try { process.stdout.write(JSON.stringify(execute())); }
catch (error) { process.stdout.write(JSON.stringify({error:error.message})); }
