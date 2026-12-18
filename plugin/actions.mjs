import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { plan, validate } from './match.mjs';
import { checkEvidence, checkWithdrawals, references } from './evidence.mjs';
import { wrapSummary } from './forecast.mjs';

export const names = ['relay_stock', 'relay_solve', 'relay_stage'];
export const forecastNames = ['relay_stock','relay_forecast'];

// The local desk and optional VM enforce the same per-turn tool list.
export function perform(dir, name, params, pack) {
  const path = file => join(dir, file);
  const read = file => JSON.parse(readFileSync(path(file), 'utf8'));
  if (existsSync(path('staged.json'))) throw Error('Already staged. Stop calling tools.');
  const input = validate(read('input.json'));
  const note = read('note.json');
  const forecastOnly = existsSync(path('forecast-only'));
  if (!(forecastOnly ? forecastNames : names).includes(name)) throw Error('Tool unavailable in this mode.');
  if (name === 'relay_stock') {
    const { gifts, missing, tags } = input;
    const fixed = new Set(tags.filter(t => t.wrapped).map(t => t.assigned));
    const mentioned = new Set(references(gifts,note));
    const stock = gifts.filter(g => mentioned.has(g.id)).map(({ id, name }) => [id, name,
      missing.includes(id) ? 'missing' : fixed.has(id) ? 'wrapped' : 'in stock']);
    const inStock = stock.filter(row => row[2] === 'in stock').map(row => row[0]);
    const missingIds = stock.filter(row => row[2] === 'missing').map(row => row[0]);
    const wrappedIds = stock.filter(row => row[2] === 'wrapped').map(row => row[0]);
    writeFileSync(path('inspected'), 'yes');
    return {
      stock, inStock, missing: missingIds, wrapped: wrappedIds, total:gifts.length,
      next:stock.length ? (forecastOnly ? 'Call relay_forecast now with pending set to the uncertain in-stock gift IDs only. Omit confirmed or wrapped items.' :
        'Call relay_solve with lost=[in-stock IDs being cancelled or unusable] and back=[missing IDs being restored]. Never change wrapped or confirmed items; omit unchanged ones.') :
        'No clear inventory reference. Stop and request the unit ID.'
    };
  }
  if (name === 'relay_forecast') {
    if (!existsSync(path('inspected'))) throw Error('Read relay_stock first.');
    const allowed = new Set(references(input.gifts,note));
    if (!Array.isArray(params.pending) || params.pending.some(id => !allowed.has(id))) {
      throw Error('Use only the gift IDs identified in the note.');
    }
    checkWithdrawals(input.gifts,note,params.pending);
    const summary = wrapSummary(input,params.pending);
    return { ...summary, next:'Forecast complete. Stop. Nothing was changed.' };
  }
  if (name === 'relay_solve') {
    if (!existsSync(path('inspected'))) throw Error('Read relay_stock first.');
    const draft = path('draft.json');
    writeFileSync(draft, 'null');
    const { lost = [], back = [] } = params;
    const { matched, changes, shortage, drive: next } = plan(input, { lost, back });
    checkEvidence(input.gifts,note,{lost,back});
    writeFileSync(draft, JSON.stringify({ lost, back }));
    return { matched, total: next.tags.length, changes, shortage, next: 'Required final step: call relay_stage with {} now. Do not respond until staged.' };
  }
  if (name !== 'relay_stage') throw Error('Unknown tool.');
  const draft = existsSync(path('draft.json')) && read('draft.json');
  if (!draft) throw Error('Run relay_solve first.');
  const receipt = pack?.(input,draft);
  writeFileSync(path('staged.json'), JSON.stringify(draft), { flag: 'wx' });
  return { staged: true, ...(receipt && { receipt }), next: 'Done. Reply with one short sentence. No more calls.' };
}
