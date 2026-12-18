import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { build } from 'esbuild';
import { forecastNames, names } from '../plugin/actions.mjs';
import { checkEvidence } from '../plugin/evidence.mjs';
import { plan } from '../plugin/match.mjs';
import { labelBatch } from '../plugin/labels.mjs';
import { cli, environment, root, version } from './local.mjs';

const box = 'relay-packing';
const expected = {
  version:1,
  filesystem_policy:{
    include_workdir:false, read_only:['/usr','/bin','/lib','/etc','/proc','/dev/urandom','/sandbox'],
    read_write:['/tmp','/dev/null']
  },
  landlock:{compatibility:'hard_requirement'}
};

export function checkPolicy(status) {
  if (status.name !== box || status.phase !== 'Ready' || status.policy_source !== 'sandbox' ||
      !isDeepStrictEqual(status.policy,expected) || !status.main_process_instance_id ||
      !Number.isInteger(status.current_policy_version) || status.current_policy_version < 1) {
    throw Error('Expected a ready OpenShell packing VM with exactly the restricted policy.');
  }
  return { instance:status.main_process_instance_id, revision:status.current_policy_version, policy:status.policy };
}

export function verifyManifest(input,note,{delta,manifest},receipt,id) {
  checkEvidence(input.gifts,note,delta);
  const result = plan(input,delta);
  const {labels} = labelBatch(result.changes);
  const sha256 = createHash('sha256').update(JSON.stringify({delta,labels})).digest('hex');
  if (!isDeepStrictEqual(Object.keys(delta).sort(),['back','lost']) ||
      !isDeepStrictEqual(manifest,{delta,labels}) || receipt.labels !== labels.length ||
      receipt.draft !== `/tmp/relay-${id}/packing.json` || receipt.approval !== `/sandbox/approved-${id}.json` ||
      receipt.sha256 !== sha256 || receipt.syscall !== 'open' || receipt.denied !== 'EACCES' ||
      !Number.isInteger(receipt.guestUid) || receipt.guestUid <= 0 || receipt.guestUid !== receipt.ownerUid ||
      !(parseInt(receipt.ownerMode,8) & 0o200)) {
    throw Error('OpenShell evidence does not match this plan.');
  }
  return { delta, labels };
}

export function verifyHandoff(input,note,readback,receipt,id) {
  const {delta,labels}=verifyManifest(input,note,readback,receipt,id);
  const {remove}=labelBatch(plan(input,delta).changes);
  if (readback.sha256!==receipt.sha256 || !isDeepStrictEqual(remove,readback.remove)) {
    throw Error('OpenShell label list changed. Run a fresh update.');
  }
  return {delta,labels,remove,sha256:receipt.sha256};
}

function command(args, payload) {
  try {
    const target = ['--gateway','openshell','--gateway-endpoint','https://127.0.0.1:17674'];
    return JSON.parse(execFileSync(cli,[...target,...args],{env:environment(),encoding:'utf8',timeout:25000,
      maxBuffer:2**21,input:payload && JSON.stringify(payload),stdio:['pipe','pipe','pipe']}));
  } catch {
    throw Error('OpenShell command failed. Check the local gateway and relay-packing sandbox.');
  }
}

export async function runProbe() {
  const policy = () => checkPolicy(command(['sandbox','get',box,'-o','json']));
  const initial = policy();
  const id = randomUUID().replaceAll('-','');
  const buildResult = await build({entryPoints:[join(root,'openshell/guest.mjs')],bundle:true,platform:'node',
    format:'cjs',target:'node24',minify:true,write:false});
  const bundle = buildResult.outputFiles[0].text;
  const hostChecks = [
    { label:'workspace_package', path:join(root,'package.json') },
    { label:'local_private_dir', path:join(root,'.local') },
    { label:'openshell_tls_dir', path:join(root,'.local/openshell',version,'tls') }
  ];
  const probe = command(['sandbox','exec','--no-login-shell','--no-tty','--timeout','20',
    box,'--','/usr/local/bin/node','-e',bundle],{id,action:'probe',hostChecks});
  if (!isDeepStrictEqual(initial,policy())) throw Error('OpenShell policy changed during containment probe.');
  return { version, box, revision:initial.revision, policy:initial.policy, probe };
}

export async function connect(dir,drive,note,forecastOnly=false) {
  const policy = () => checkPolicy(command(['sandbox','get',box,'-o','json']));
  const initial = policy();
  const id = randomUUID().replaceAll('-','');
  const buildResult = await build({entryPoints:[join(root,'openshell/guest.mjs')],bundle:true,platform:'node',
    format:'cjs',target:'node24',minify:true,write:false});
  const bundle = buildResult.outputFiles[0].text;
  const exec = (action,fields={}) => command(['sandbox','exec','--no-login-shell','--no-tty','--timeout','20',
    box,'--','/usr/local/bin/node','-e',bundle],{id,action,...fields});
  if (!exec('seed',{drive,note,forecastOnly}).ready) throw Error('Could not initialize isolated turn.');
  const permitted = forecastOnly ? forecastNames : names;

  // Only structured tool arguments cross this per-turn socket. Gateway
  // credentials, the VM command and its paths are never model inputs.
  let receipt;
  const server = createServer(async (req,res) => {
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 32768) throw Error('Tool input too large.');
      }
      const {name,params} = JSON.parse(body);
      if (req.method !== 'POST' || req.url !== '/' || !permitted.includes(name)) throw Error('Unknown tool.');
      const result = exec(name,{params});
      if (name === 'relay_stage' && result.staged) receipt = result.receipt;
      res.end(JSON.stringify(result));
    } catch (error) { res.end(JSON.stringify({error:error.message})); }
  });
  server.listen(join(dir,'guest.sock'));
  await once(server,'listening');
  return {
    close:()=>server.close(),
    verifyInstance() {
      if (!isDeepStrictEqual(initial,policy())) throw Error('OpenShell policy changed during the forecast.');
    },
    finish() {
      if (!receipt || !isDeepStrictEqual(initial,policy())) throw Error('OpenShell did not verify the staged turn.');
      const { delta,labels } = verifyManifest(drive,note,exec('readback'),receipt,id);
      const recheck=()=>{
        if (!isDeepStrictEqual(initial,policy())) throw Error('The packing VM changed. Run a fresh update.');
        const readback=exec('handoff');
        if (!readback?.manifest || !isDeepStrictEqual(initial,policy())) throw Error('OpenShell draft unavailable. Run a fresh update.');
        return verifyHandoff(drive,note,readback,receipt,id);
      };
      return {delta,recheck,proof:{...receipt,manifest:labels,version,box,revision:initial.revision,policy:initial.policy,readback:true}};
    }
  };
}
