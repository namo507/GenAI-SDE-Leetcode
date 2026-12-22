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
  if (pathname === '/api/live') {
    const live = await readOptionalJson('data/live/live.json');
    // Findings for people added in the browser stay in the gitignored private folder.
    const custom = await readOptionalJson('private/live-custom.json');
    return live && custom ? { ...live, custom: custom.pi ?? {} } : live;
  }
  if (pathname === '/api/refresh') return refreshStatus();
  if (pathname === '/api/private') {
    const evidence = await readOptionalJson('private/slack-evidence.json');
    const insights = await readOptionalJson('private/slack-insights.json');
    const cvReference = await readOptionalJson('private/cv-reference.json');
    // Notes on figures that conflict with the source documents; the CV checks show them as detail.
    const claimAudit = await readOptionalJson('private/claim-audit.json');
    if (!evidence && !insights && !cvReference && !claimAudit) return null;
    return { cvReference, evidence: Array.isArray(evidence) ? evidence : evidence?.evidence ?? [], insights: insights ?? evidence?.insights ?? null,
      claimAudit: claimAudit?.checks ?? null };
  }
  return undefined;
}
// ---- manual deep refresh: one job at a time, started from the tracker's Refresh button ----
let job = null;
let lastJob = null;
const MAX_REFRESH_BODY = 64 * 1024;

function refreshStatus() {
  const view = item => item && {
    id: item.id, mode: item.mode, scope: item.scope, startedAt: item.startedAt, finishedAt: item.finishedAt, state: item.state,
    progress: item.progress, summary: item.summary, error: item.error, log: item.log.slice(-12),
  };
  return { available: true, running: job?.state === 'running', job: view(job ?? lastJob) };
}

const idPattern = /^[a-z0-9][a-z0-9:._-]{0,119}$/i;
function safeHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(url.hostname)) return '';
    url.hash = '';
    return url.href;
  } catch { return ''; }
}

/** Accept only the refresh settings the tracker sends; anything else is a 400. */
function refreshOptions(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const allowed = new Set(['mode', 'scope', 'ids', 'cycle', 'custom', 'works']);
  if (Object.keys(input).some(key => !allowed.has(key))) return null;
  const mode = input.mode ?? 'standard';
  const scope = input.scope ?? 'all';
  if (!['quick', 'standard', 'deep'].includes(mode) || !['all', 'targets'].includes(scope)) return null;
  const ids = input.ids ?? [];
  if (!Array.isArray(ids) || ids.length > 300 || ids.some(id => typeof id !== 'string' || !idPattern.test(id))) return null;
  const cycle = input.cycle ?? 'Fall 2027';
  if (typeof cycle !== 'string' || !/^(?:Fall|Spring|Summer|Winter) 20\d{2}$/.test(cycle)) return null;
  const custom = input.custom ?? [];
  if (!Array.isArray(custom) || custom.length > 25) return null;
  const people = [];
  for (const person of custom) {
    if (!person || typeof person !== 'object' || typeof person.id !== 'string' || !idPattern.test(person.id)) return null;
    if (typeof person.name !== 'string' || !person.name.trim() || person.name.length > 120) return null;
    const url = safeHttpsUrl(person.url);
    if (!url) return null;
    const labUrl = person.labUrl ? safeHttpsUrl(person.labUrl) : '';
    if (person.labUrl && !labUrl) return null;
    people.push({ id: person.id, name: person.name.trim(), url, recruitingUrl: url, labUrl: labUrl || undefined, programId: typeof person.programId === 'string' && idPattern.test(person.programId) ? person.programId : undefined });
  }
  if (input.works !== undefined && typeof input.works !== 'boolean') return null;
  return { mode, scope, ids, cycle, custom: people, works: input.works !== false };
}

async function startRefresh(incoming) {
  const sameOrigin = [origin, `http://localhost:${port}`].includes(incoming.headers.origin ?? '');
  if (!sameOrigin) return [403, { error: 'Start a refresh from the workspace itself.' }];
  if (!/^application\/json(?:\s*;|$)/i.test(incoming.headers['content-type'] ?? '')) return [415, { error: 'Refresh settings must use JSON.' }];
  if (job?.state === 'running') return [409, { error: 'A refresh is already running.', ...refreshStatus() }];
  let body = '';
  for await (const chunk of incoming) {
    body += chunk;
    if (body.length > MAX_REFRESH_BODY) return [413, { error: 'Refresh settings are too large.' }];
  }
  let options;
  try { options = refreshOptions(JSON.parse(body || '{}')); } catch { options = null; }
  if (!options) return [400, { error: 'Check the refresh settings.' }];
  const { runScrape } = await import('./scraper.mjs');
  const controller = new AbortController();
  const current = {
    id: Date.now().toString(36), mode: options.mode, scope: options.scope, startedAt: new Date().toISOString(), state: 'running',
    progress: { phase: 'starting', label: 'Starting', done: 0, total: 0, message: 'Starting' }, log: [], controller,
  };
  job = current;
  runScrape({
    ...options, signal: controller.signal,
    onProgress(progress) {
      if (current.progress.phase !== progress.phase) current.log.push({ at: new Date().toISOString(), text: progress.label });
      current.progress = progress;
    },
  }).then(result => {
    current.summary = result.summary;
    current.state = result.summary.cancelled ? 'cancelled' : 'done';
  }).catch(error => {
    current.state = 'failed';
    current.error = error instanceof Error ? error.message : 'The refresh stopped unexpectedly.';
    console.error('Refresh failed:', current.error);
  }).finally(() => {
    current.finishedAt = new Date().toISOString();
    delete current.controller;
    lastJob = current;
    if (job === current) job = null;
  });
  return [202, refreshStatus()];
}

function cancelRefresh(incoming) {
  const sameOrigin = [origin, `http://localhost:${port}`].includes(incoming.headers.origin ?? '');
  if (!sameOrigin) return [403, { error: 'Cancel a refresh from the workspace itself.' }];
  if (job?.state !== 'running') return [409, { error: 'No refresh is running.' }];
  job.controller?.abort();
  job.log.push({ at: new Date().toISOString(), text: 'Cancelling after the pages already in progress' });
  return [202, refreshStatus()];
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
    if (requestUrl.pathname === '/api/refresh' && ['POST', 'DELETE'].includes(incoming.method)) {
      const [status, body] = incoming.method === 'POST' ? await startRefresh(incoming) : cancelRefresh(incoming);
      outgoing.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
      return;
    }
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
