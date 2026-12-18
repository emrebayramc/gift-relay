import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { runAgent, forecastExample, model } from './agent.mjs';
import sample from '../sample/holly-house.json' with {type:'json'};

const turn = await runAgent(sample,forecastExample,e=>console.log(e.name,e.params),undefined,true);
assert.deepEqual(turn.forecast.pending,['G01']);
assert.equal(turn.forecast.ifLate,12);
assert.equal(turn.forecast.ifAllWrapped,11);
assert.deepEqual(turn.forecast.wrapNow,['T06','T08','T09','T11']);
assert.deepEqual(turn.forecast.keepOpen,['T02','T03','T04']);
assert.deepEqual(turn.events.map(e=>e.name),['relay_stock','relay_forecast']);
writeFileSync('sample/forecast.json',JSON.stringify({note:forecastExample,model,...turn},null,2)+'\n');
console.log(turn.forecast);
