import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { runAgent, model } from '../scripts/agent.mjs';
import { inventory, notes } from './notes.mjs';
import { score } from './score.mjs';

// Retain failed attempts in the original log. Only retry technical failures
// with zero calls, never an incorrect delta or a model that stopped early.
const source = process.argv[2] ?? 'bench/turns.jsonl';
const parse = path => readFileSync(path,'utf8').trim().split('\n').map(JSON.parse);
const output = '.local/retry.jsonl';
const retried = new Set(existsSync(output) ? parse(output).map(r=>r.id) : []);
for (const original of parse(source)) {
  const {id,version} = original;
  if (original.failure !== 'TURN_FAILED' || original.calls.length || retried.has(id)) continue;
  const test = notes.find(t=>t.id === id);
  const start = performance.now();
  const calls = [];
  const row = {id,version,model,jobs:1,calls};
  try {
    const turn = await runAgent(inventory(test.missing),test.note,({name,params,result})=>{
      calls.push({name,params,error:result.error,matched:result.matched,staged:result.staged});
    });
    row.delta = turn.delta;
    row.matched = turn.result.matched;
  } catch (error) {
    if (!['NOT_STAGED','TURN_FAILED'].includes(error.code)) throw error;
    row.failure = error.code;
  }
  row.ms = Math.round(performance.now()-start);
  appendFileSync(output,JSON.stringify(row)+'\n');
  console.log(id,score(test,row).outcome);
}
