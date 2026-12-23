// The endpoints that only a local copy of the workspace has: saved research data, private evidence and the Refresh job.
// Shared by the dev server (scripts/dev.mjs) and the Mac app (macos/phd/engine.mjs).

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

/**
 * @param {object} host
 * @param {(path: string) => Promise<any>} host.readJson a parsed file of the workspace folder, or null when it is missing or damaged.
 * @param {(options: object) => Promise<{ summary: object }>} host.runScrape see scripts/scraper.mjs.
 */
export function createLocalApi({ readJson, runScrape }) {
  // One refresh at a time, started from the tracker's Refresh button.
  let job = null;
  let lastJob = null;

  function status() {
    const view = item => item && {
      id: item.id, mode: item.mode, scope: item.scope, startedAt: item.startedAt, finishedAt: item.finishedAt, state: item.state,
      progress: item.progress, summary: item.summary, error: item.error, log: item.log.slice(-12),
    };
    return { available: true, running: job?.state === 'running', job: view(job ?? lastJob) };
  }

  /** Data for a GET request, read from disk every time. Null when this copy has none, undefined when the path is not a local one. */
  async function read(pathname) {
    if (pathname === '/api/live') {
      const live = await readJson('data/live/live.json');
      // Findings for people added in the browser stay in the gitignored private folder.
      const custom = await readJson('private/live-custom.json');
      return live && custom ? { ...live, custom: custom.pi ?? {} } : live;
    }
    if (pathname === '/api/refresh') return status();
    if (pathname === '/api/private') {
      const evidence = await readJson('private/slack-evidence.json');
      const insights = await readJson('private/slack-insights.json');
      const cvReference = await readJson('private/cv-reference.json');
      // Notes on figures that conflict with the source documents; the CV checks show them as detail.
      const claimAudit = await readJson('private/claim-audit.json');
      if (!evidence && !insights && !cvReference && !claimAudit) return null;
      return { cvReference, evidence: Array.isArray(evidence) ? evidence : evidence?.evidence ?? [], insights: insights ?? evidence?.insights ?? null,
        claimAudit: claimAudit?.checks ?? null };
    }
    return undefined;
  }

  /** Start a refresh from the request's JSON text. Returns an HTTP status and a body. */
  function start(text) {
    if (job) return [409, { error: 'A refresh is already running.', ...status() }];
    let options;
    try { options = refreshOptions(JSON.parse(text || '{}')); } catch { options = null; }
    if (!options) return [400, { error: 'Check the refresh settings.' }];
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
      job = null;
    });
    return [202, status()];
  }

  function cancel() {
    if (!job) return [409, { error: 'No refresh is running.' }];
    job.controller.abort();
    job.log.push({ at: new Date().toISOString(), text: 'Cancelling after the pages already in progress' });
    return [202, status()];
  }

  return { read, start, cancel };
}
