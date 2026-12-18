import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { runAgent, model } from './scripts/agent.mjs';
import { validate } from './plugin/match.mjs';

const port = Number(process.env.PORT || 4187);
const host = `127.0.0.1:${port}`;
const page = readFileSync(new URL('./dist/index.html', import.meta.url));
const openShell = process.env.RELAY_OPENSHELL === '1';
let busy = false;
// Only a turn created by this process can be rechecked. Client-provided IDs
// index callbacks, never filesystem paths or guest commands.
const reviews = new Map();

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  const fail = (status, error) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error }));
  };
  if (req.headers.host !== host) return fail(403, 'Use the local address.');
  if (req.method === 'GET' && req.url.split('?',1)[0] === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(page);
  }
  if (req.method === 'GET' && req.url === '/api/model') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    try {
      const response = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2000) });
      const ready = (await response.json()).models.some(m => m.name === model);
      return res.end(JSON.stringify({ model, ready, openShell }));
    } catch {
      return res.end(JSON.stringify({ model, ready: false, openShell }));
    }
  }
  const forecastOnly = req.url === '/api/forecast';
  const handoff = openShell && req.url === '/api/handoff';
  if ((!forecastOnly && !handoff && req.url !== '/api/turn') || req.method !== 'POST') return fail(404, 'Not found.');
  if (req.headers.origin !== `http://${host}` || req.headers['content-type'] !== 'application/json') {
    return fail(403, 'Use the local matching desk.');
  }
  let drive, note;
  try {
    const bytes = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 800000) return fail(413, 'Drive too large.');
      bytes.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(bytes).toString());
    if ((body.openShell ?? false) !== openShell) return fail(409, 'Execution mode changed. Reopen the update.');
    if (handoff) {
      const verify=reviews.get(body.draft);
      if (!verify) return fail(409,'This OpenShell draft expired. Run a fresh update.');
      try {
        const batch=verify();
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(batch));
      } catch {
        return fail(409,'OpenShell could not confirm this batch. No approval saved. Run a fresh update.');
      }
    }
    drive = validate(body.drive);
    note = body.note;
    if (typeof note !== 'string' || !note.trim() || note.length > 500) throw Error('Use a note of 1-500 characters.');
  } catch (error) {
    return fail(400, error.message);
  }
  if (busy) return fail(409, 'OpenClaw is already working on an update.');
  busy = true;
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
  const send = data => res.write(JSON.stringify(data) + '\n');
  try {
    const { delta, proof, forecast, recheck } = await runAgent(drive, note, event => send({ event }),openShell,forecastOnly);
    if (recheck) {
      reviews.set(proof.draft,recheck);
      if (reviews.size>16) reviews.delete(reviews.keys().next().value);
    }
    send(forecastOnly ? {forecast,model,openShell} : {delta,model,proof});
  } catch (error) {
    send({ error: error.message });
  } finally {
    busy = false;
    res.end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Gift Relay: http://${host}`));
