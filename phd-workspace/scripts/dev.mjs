import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const port = Number(process.env.PORT ?? 4177);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error('PORT must be a number from 1024 through 65535.');
}
const host = '127.0.0.1';
const origin = `http://${host}:${port}`;
const bundle = new URL('../build/worker.mjs', import.meta.url);
const { default: worker } = await import(bundle).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') {
    throw new Error('Build the workspace before starting the local server.', { cause: error });
  }
  throw error;
});

const watch = process.argv.includes('--watch');
const workspace = new URL('../', import.meta.url);

async function readOptionalJson(relative) {
  try { return JSON.parse(await readFile(new URL(relative, workspace), 'utf8')); } catch { return null; }
}

/** Local-only data: the latest scraper output and private lab evidence, read from disk on every request. */
async function localData(pathname) {
  if (pathname === '/api/live') return readOptionalJson('data/live/live.json');
  if (pathname === '/api/private') {
    const evidence = await readOptionalJson('private/slack-evidence.json');
    const insights = await readOptionalJson('private/slack-insights.json');
    if (!evidence && !insights) return null;
    return { evidence: Array.isArray(evidence) ? evidence : evidence?.evidence ?? [], insights: insights ?? evidence?.insights ?? null };
  }
  return undefined;
}
const snapshot = new Map();
const env = watch ? {
  UPDATES: {
    async get(key, options) {
      const value = snapshot.get(key);
      return value === undefined ? null : options?.type === 'json' ? JSON.parse(value) : value;
    },
    async put(key, value) {
      snapshot.set(key, value);
    },
  },
} : {};

const server = createServer(async (incoming, outgoing) => {
  if (incoming.headers.host !== `${host}:${port}` && incoming.headers.host !== `localhost:${port}`) {
    outgoing.writeHead(421).end();
    return;
  }
  try {
    const requestUrl = new URL(`http://${incoming.headers.host}${incoming.url ?? '/'}`);
    const local = ['GET', 'HEAD'].includes(incoming.method) ? await localData(requestUrl.pathname) : undefined;
    if (local !== undefined) {
      const body = local === null ? JSON.stringify({ error: 'Not available in this workspace.' }) : JSON.stringify(local);
      outgoing.writeHead(local === null ? 404 : 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      outgoing.end(incoming.method === 'HEAD' ? undefined : body);
      return;
    }
    const request = new Request(requestUrl, {
      method: incoming.method,
      headers: incoming.headers,
      ...(['GET', 'HEAD'].includes(incoming.method) ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }),
    });
    const response = await worker.fetch(request, env);
    outgoing.writeHead(response.status, [...response.headers].flatMap(([name, value]) => [name, value]));
    if (!response.body || incoming.method === 'HEAD') {
      outgoing.end();
      return;
    }
    await pipeline(Readable.fromWeb(response.body), outgoing);
  } catch {
    if (outgoing.headersSent) outgoing.destroy();
    else outgoing.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Local preview request failed.');
  }
});

server.listen(port, host, () => {
  console.log(`PhD workspace available at ${origin}/`);
  if (watch) {
    const refresh = () => worker.scheduled({ scheduledTime: Date.now() }, env)
      .catch(() => console.error('The local source monitor did not finish its sweep.'));
    void refresh();
    const timer = setInterval(refresh, 60 * 60 * 1000);
    server.once('close', () => clearInterval(timer));
  }
});
