import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { plan, validate } from './match.mjs';
import { checkEvidence, references } from './evidence.mjs';

export const names = ['relay_stock', 'relay_solve', 'relay_stage'];

// The local desk and optional VM execute the same three state transitions.
export function perform(dir, name, params, pack) {
  const path = file => join(dir, file);
  const read = file => JSON.parse(readFileSync(path(file), 'utf8'));
  if (existsSync(path('staged.json'))) throw Error('Already staged. Stop calling tools.');
  const input = validate(read('input.json'));
  const note = read('note.json');
  if (name === 'relay_stock') {
    const { gifts, missing, tags } = input;
    const fixed = new Set(tags.filter(t => t.wrapped).map(t => t.assigned));
    const mentioned = new Set(references(gifts,note));
    const stock = gifts.filter(g => mentioned.has(g.id)).map(({ id, name }) => [id, name,
      missing.includes(id) ? 'missing' : fixed.has(id) ? 'wrapped' : 'in stock']);
    writeFileSync(path('inspected'), 'yes');
    return {
      stock, total:gifts.length,
      next:stock.length ? 'Call relay_solve only for confirmed changes among these references. Omit unchanged gifts. Never change a wrapped item.' :
        'No clear inventory reference. Stop and request the unit ID.'
    };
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
