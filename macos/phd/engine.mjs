/**
 * The PhD workspace's server side inside the Mac app: the code that the website's worker and scripts/dev.mjs run,
 * in a page without a window. Engine.swift loads it and passes each /api/ request to handle().
 */
import faculty from '../../phd-workspace/data/faculty.json';
import programs from '../../phd-workspace/data/programs.json';
import ranking from '../../phd-workspace/data/ranking.json';
import { createLocalApi } from '../../phd-workspace/scripts/local-api.mjs';
import { agent, linesOf, organizationOf, parseRobots, robotsAllow, runScrape } from '../../phd-workspace/scripts/scraper.mjs';
import { catalogSources, monitorStatus, runSweep } from '../../phd-workspace/src/watch.mjs';
import worker from '../../phd-workspace/src/worker.mjs';
import { connect, mac, readJson } from './bridge.mjs';
import { polishDraft } from './writing.mjs';

connect();

const HOUR = 3_600_000;
const pause = (ms) => mac('sleep', { ms });
const OFFLINE = 'This Mac is not connected to the internet. Checking reads public university pages, so connect and try again. Everything else works offline.';

const jobs = [];
/** Runs work that quitting would cut short. The Mac stays at full speed and asks before quitting meanwhile. */
async function asJob(reason, work) {
  jobs.push(reason);
  await mac('job', { text: reason });
  try { return await work(); } finally {
    jobs.splice(jobs.indexOf(reason), 1);
    await mac('job', { text: jobs.at(-1) ?? null });
  }
}

/* ---------- Refresh openings ---------- */

const api = createLocalApi({
  readJson,
  runScrape: (options) => asJob('A refresh is still reading university pages. If you quit now it stops, and the results from before it are kept.',
    () => runScrape({ ...options, root: new URL('file:///') })),
});

/* ---------- Source checks ---------- */

const catalog = { faculty, programs, ranking };
const MONITOR_FILE = 'data/live/monitor.json';
/** { hourly, values }: whether to check on a schedule, and what runSweep() stores. */
const monitor = readJson(MONITOR_FILE).then((saved) => ({ hourly: false, values: {}, ...saved }));
const saveMonitor = async () => mac('write', { path: MONITOR_FILE, text: JSON.stringify(await monitor) });
const store = {
  get: async (key) => (await monitor).values[key] ?? null,
  async put(key, value) {
    (await monitor).values[key] = JSON.parse(value);
    await saveMonitor();
  },
};
const total = catalogSources(catalog).flatMap((task) => task.sources).length;
let check = { running: false, done: 0, total };

const AT_ONCE = 8;
let reading = 0;
const queue = [];
/** Makes at most AT_ONCE requests at the same time, and none after `stop`. `urgent` ones go first. */
async function download(address, options, { timeout, stop, urgent }) {
  if (reading === AT_ONCE) await new Promise((resolve) => { queue[urgent ? 'unshift' : 'push'](resolve); });
  else reading += 1;
  try {
    stop.throwIfAborted();
    return await fetch(address, { ...options, signal: AbortSignal.any([stop, AbortSignal.timeout(timeout)]) });
  } finally {
    if (queue.length) queue.shift()();
    else reading -= 1;
  }
}

const sites = new Map();
/** How a site wants to be read, from its robots.txt. Asked again after a day. */
function siteOf(host, stop) {
  if (!(sites.get(host)?.askedAt > Date.now() - 24 * HOUR)) {
    const rules = download(`https://${host}/robots.txt`, { headers: { 'user-agent': agent } }, { timeout: 4_000, stop })
      .then((response) => (response.ok ? response.text() : ''), () => {
        if (stop.aborted) sites.delete(host); // Not known yet, so the next check asks again.
        return '';
      }).then(parseRobots);
    sites.set(host, { rules, askedAt: Date.now(), free: Promise.resolve(), forward: '' });
  }
  return sites.get(host);
}

const inLine = linesOf(pause);
/** Reads a page the way a refresh does: robots.txt decides, and a university gets one request at a time with a pause after it. */
async function visit(address, options, stop) {
  const { host, pathname, search } = new URL(address);
  const site = siteOf(host, stop);
  const rules = await site.rules;
  stop.throwIfAborted();
  if (!robotsAllow(rules, pathname + search)) throw new Error('Source asks automated readers to skip this page. Open it yourself.');
  let asked = false;
  const ask = () => {
    asked = !stop.aborted;
    return download(address, options, { timeout: 9_000, stop, urgent: true }); // Before the robots.txt of other sites.
  };
  // A redirect within the site is part of the same visit, so it does not wait.
  const answer = site.forward === address ? ask() : site.free.then(() => inLine(organizationOf(host), ask, () => (asked ? 1000 : 0)));
  // A site that asks for a longer pause holds up only its own pages, not the university's other sites.
  site.free = Promise.allSettled([site.free, answer]).then(() => asked && pause(rules.delayMs));
  const stopped = new Promise((_, reject) => { stop.addEventListener('abort', () => reject(stop.reason), { once: true }); });
  const response = await Promise.race([answer, stopped]);
  site.forward = response.status >= 300 && response.status < 400 ? new URL(response.headers.get('location') ?? '', address).href : '';
  return response;
}

let stopCheck = new AbortController();
let sweeping = Promise.resolve();
/** Checks the sources that were checked longest ago. A new sweep ends the one before, because each stores the whole list. */
function sweep(options) {
  stopCheck.abort();
  const { signal: stop } = stopCheck = new AbortController();
  const done = sweeping.then(async () => {
    const { lastRun } = await monitorStatus(store);
    const now = Math.max(Date.now(), (Date.parse(lastRun) || 0) + 1); // Also after the clock was set back.
    await runSweep(catalog, store, now, (address, request) => visit(address, request, stop), { stop, ...options });
  });
  sweeping = done.catch(() => {});
  return done;
}

/**
 * The website's server checks a few sources each hour. Asked for, all of them are checked in one go. All pages wait at
 * the same time, each for its own university, so one that is slow holds up only its own pages.
 */
function checkAll(current) {
  let savedAt = Date.now();
  return sweep({
    pages: Infinity, together: Infinity,
    async onPage(sources, save) {
      current.done += sources;
      if (Date.now() - savedAt < 2000) return;
      savedAt = Date.now();
      await save();
    },
  });
}

async function updates(method, body) {
  if (method === 'PUT') {
    (await monitor).hourly = JSON.parse(body).hourly === true;
    await saveMonitor();
  }
  if (method === 'DELETE') {
    check.running = false;
    stopCheck.abort();
    await sweeping; // The answer includes what was read until now.
  }
  if (method === 'POST' && !check.running) {
    if (!(await mac('online'))) return [503, { error: OFFLINE }];
    const current = check = { running: true, done: 0, total };
    asJob('Sources are still being checked. If you quit now, the ones checked so far are kept.', () => checkAll(current))
      .catch((error) => { current.error = String(error?.message ?? error); })
      .finally(() => { current.running = false; });
  }
  return [200, { ...await monitorStatus(store, await mac('canWrite')), hourly: (await monitor).hourly, check }];
}

async function checkHourly() {
  while (true) {
    const { hourly, values } = await monitor;
    const lastRun = Math.max(0, ...Object.values(values).map((value) => Date.parse(value.lastRun)));
    if (hourly && !check.running && Date.now() - lastRun >= HOUR && await mac('online')) await sweep().catch(() => {});
    await pause(60_000);
  }
}
void checkHourly();

/* ---------- AI-assisted drafts ---------- */

const ai = {
  async run(_model, { messages }) {
    return { response: await polishDraft(JSON.parse(messages.at(-1).content), (prompt, instructions) => mac('compose', { prompt, instructions })) };
  },
};

/** The worker only reads these parts of a request, and pages may not set the origin header on a real one. */
function polish(body) {
  const origin = 'https://workspace.invalid';
  const headers = new Headers({ 'content-type': 'application/json', origin });
  return worker.fetch({ method: 'POST', url: `${origin}/api/polish`, headers, body: new Response(body).body }, { AI: ai });
}

/* ---------- Requests from the workspace's page ---------- */

async function respond(method, path, body) {
  if (path === '/api/updates') return updates(method, body);
  if (path === '/api/polish') {
    const response = await polish(body);
    return [response.status, await response.json()];
  }
  if (path === '/api/refresh' && method === 'POST') return await mac('online') ? api.start(body) : [503, { error: OFFLINE }];
  if (path === '/api/refresh' && method === 'DELETE') return api.cancel();
  const value = await api.read(path);
  return value ? [200, value] : [404, { error: 'Not available in this workspace.' }];
}

globalThis.handle = async (method, path, body) => {
  const [status, value] = await respond(method, path, body).catch((error) => [500, { error: String(error?.message ?? error) }]);
  return { status, body: JSON.stringify(value) };
};
