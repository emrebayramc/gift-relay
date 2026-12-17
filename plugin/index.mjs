import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { plan, validate } from './match.mjs';
import { checkEvidence, references } from './evidence.mjs';

const idList = {
  type: 'array', items: { type: 'string', pattern: '^[A-Z0-9][A-Z0-9_-]{0,11}$' },
  uniqueItems: true, maxItems: 250
};

export default {
  id: 'gift-relay',
  name: 'Gift Relay',
  register(api) {
    const path = file => join(api.pluginConfig.runDir, file);
    const read = file => JSON.parse(readFileSync(path(file), 'utf8'));
    const drive = () => validate(read('input.json'));
    const note = () => read('note.json');
    const tool = (name, description, properties, run) => api.registerTool({
      name, label: name, description,
      parameters: { type: 'object', properties, additionalProperties: false, required: Object.keys(properties) },
      async execute(_call, params) {
        let result;
        try {
          if (existsSync(path('staged.json'))) throw Error('Already staged. Stop calling tools.');
          result = run(params);
        } catch (error) {
          result = { error: error.message };
        }
        appendFileSync(path('events.jsonl'), JSON.stringify({ name, params, result, at: Date.now() }) + '\n');
        return { content: [{ type: 'text', text: JSON.stringify(result) }], details: result };
      }
    });

    tool('relay_stock', 'Read current gift IDs, names and availability. Always call this first.', {}, () => {
      const { gifts, missing, tags } = drive();
      const fixed = new Set(tags.filter(t => t.wrapped).map(t => t.assigned));
      const mentioned = new Set(references(gifts,note()));
      const stock = gifts.filter(g => mentioned.has(g.id)).map(({ id, name }) => [id, name,
        missing.includes(id) ? 'missing' : fixed.has(id) ? 'wrapped' : 'in stock']);
      writeFileSync(path('inspected'), 'yes');
      return {
        stock, total:gifts.length,
        next:stock.length ? 'Call relay_solve only for confirmed changes among these references. Omit unchanged gifts. Never change a wrapped item.' :
          'No clear inventory reference. Stop and request the unit ID.'
      };
    });

    tool('relay_solve', 'Simulate stock changes and find the best legal matches. Do not include gifts that are still coming.', {
      lost: { ...idList, description: 'Gift IDs that just became unavailable. Otherwise [].' },
      back: { ...idList, description: 'Missing gift IDs newly returned. Otherwise [].' }
    }, ({ lost = [], back = [] }) => {
      if (!existsSync(path('inspected'))) throw Error('Read relay_stock first.');
      const draft = path('draft.json');
      writeFileSync(draft, 'null');
      const input = drive();
      const { matched, changes, shortage, drive: next } = plan(input, { lost, back });
      checkEvidence(input.gifts,note(),{lost,back});
      writeFileSync(draft, JSON.stringify({ lost, back }));
      return { matched, total: next.tags.length, changes, shortage, next: 'Required final step: call relay_stage with {} now. Do not respond until staged.' };
    });

    tool('relay_stage', 'Stage the last successful simulation for human review. This does not commit any changes.', {}, () => {
      const draft = existsSync(path('draft.json')) && read('draft.json');
      if (!draft) throw Error('Run relay_solve first.');
      writeFileSync(path('staged.json'), JSON.stringify(draft), { flag: 'wx' });
      return { staged: true, next: 'Done. Reply with one short sentence. No more calls.' };
    });
  }
};
