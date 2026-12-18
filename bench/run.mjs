import { appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runAgent, model } from '../scripts/agent.mjs';
import { inventory, notes } from './notes.mjs';

const jobs = Number(process.argv[2] ?? 1);
if (![1,2,3,4].includes(jobs)) throw Error('Set concurrency to 1, 2, 3 or 4.');
const fingerprint = createHash('sha256');
for (const path of ['scripts/agent.mjs','plugin/index.mjs','plugin/actions.mjs','plugin/match.mjs','plugin/evidence.mjs','plugin/forecast.mjs','sample/holly-house.json',
  'bench/notes.mjs','bench/run.mjs','package-lock.json']) fingerprint.update(readFileSync(path));
const version = fingerprint.digest('hex').slice(0,16);
mkdirSync('.local', {recursive:true});
const path = `.local/notes-${version}.jsonl`;
const done = existsSync(path) ? readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const queue = notes.filter(n => !done.some(r => r.id === n.id));
console.log(path, 'remaining:', queue.length);

async function worker() {
  while (queue.length) {
    const {id,note,missing} = queue.shift();
    const calls = [];
    const start = performance.now();
    const row = { id, model, version, jobs, calls };
    try {
      const turn = await runAgent(inventory(missing), note, ({name,params,result}) => {
        calls.push({name, params, error:result.error, matched:result.matched, staged:result.staged});
      });
      row.delta = turn.delta;
      row.matched = turn.result.matched;
    } catch (e) {
      if (!['NOT_STAGED','TURN_FAILED'].includes(e.code)) throw e;
      row.failure = e.code;
    }
    row.ms = Math.round(performance.now()-start);
    appendFileSync(path, JSON.stringify(row)+'\n');
    done.push(row);
    console.log(done.length, id, row.ms, row.delta ?? row.failure, calls.length);
  }
}
await Promise.all(Array.from({length: jobs}, worker));
