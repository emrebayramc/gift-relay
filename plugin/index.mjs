import { appendFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { perform } from './actions.mjs';

function isolated(socketPath, name, params) {
  return new Promise((resolve,reject) => {
    const req = request({socketPath, method:'POST', path:'/', timeout:30000}, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data',chunk => { body += chunk; });
      response.on('error',reject);
      response.on('end',()=>{
        try { resolve(JSON.parse(body)); } catch { reject(Error('Invalid OpenShell response.')); }
      });
    });
    req.on('timeout',()=>req.destroy(Error('OpenShell request timed out.')));
    req.on('error',()=>reject(Error('OpenShell worker unavailable. No local fallback.')));
    req.end(JSON.stringify({name,params}));
  });
}

const idList = {
  type: 'array', items: { type: 'string', pattern: '^[A-Z0-9][A-Z0-9_-]{0,11}$' },
  uniqueItems: true, maxItems: 250
};

export default {
  id: 'gift-relay',
  name: 'Gift Relay',
  register(api) {
    const { runDir, openShell, forecastOnly } = api.pluginConfig;
    const tool = (name, description, properties) => api.registerTool({
      name, label: name, description,
      parameters: { type: 'object', properties, additionalProperties: false, required: Object.keys(properties) },
      async execute(_call, params) {
        let result;
        try {
          result = openShell
            ? await isolated(join(runDir,'guest.sock'),name,params)
            : perform(runDir,name,params);
        } catch (error) {
          result = { error: error.message };
        }
        appendFileSync(join(runDir,'events.jsonl'), JSON.stringify({ name, params, result, at: Date.now() }) + '\n');
        return { content: [{ type: 'text', text: JSON.stringify(result) }], details: result };
      }
    });

    tool('relay_stock', 'Read current gift IDs, names and availability. Always call this first.', {});
    if (forecastOnly) {
      tool('relay_forecast', 'Plan wrapping if the pending delivery does not arrive. No stock or wrapping changes.', {
        pending: { ...idList, minItems:1, description:'Only uncertain gift IDs from relay_stock. Exclude confirmed gifts.' }
      });
      return;
    }

    tool('relay_solve', 'Simulate stock changes and find the best legal matches. Do not include gifts that are still coming.', {
      lost: { ...idList, description: 'Gift IDs that just became unavailable. Otherwise [].' },
      back: { ...idList, description: 'Missing gift IDs newly returned. Otherwise [].' }
    });

    tool('relay_stage', 'Stage the last successful simulation for human review. This does not commit any changes.', {});
  }
};
