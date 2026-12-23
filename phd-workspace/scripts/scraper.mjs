// On-demand research scraper for the PI & Program Tracker.
// The workspace's Refresh button (scripts/dev.mjs → POST /api/refresh) and the command line (scripts/scrape.mjs) both run
// it. It reads official admissions, recruiting, faculty-directory and lab pages, follows a PI's "join us" or
// "prospective students" links, extracts each PI's stated expectations, and refreshes recent papers from OpenAlex.
// It never edits the curated catalog: findings land in data/live/live.json as evidence with a quote, a source and a time.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import {
  academicTitle, fetchOfficial, inspectDirectory, inspectOpening, isSectionPath, looksLikePersonName, nameOnPage, personOf, readPersonPage, sectionsOf,
} from '../src/watch.mjs';
import { combinePolicies, isAiPolicyPage, missingQuotes, readAiPolicy } from '../src/aipolicy.mjs';
import { closedAdmissions, inspectDeadline, inspectGreRule, lateApplications, pausedAdmissions } from '../src/admissions.mjs';
import {
  clientRedirect, extractPage, findJoinLinks, findPersonalLinks, forPeople, isAggregator, isCitation, isHome, isProfilePage, mergePages, openingFor, personalHost, placedElsewhere,
  recruitingDetail, recruitingFor,
} from '../src/expectations.mjs';
import { computeFit, themeAffinity } from '../src/fit.mjs';
import { newPapers, pickAuthors, recentPapers, theirWorks } from '../src/papers.mjs';
import { changesReport, changesSince, eachPerson, nameKey } from './changes.mjs';

export const agent = 'PhDWorkspaceSourceMonitor/1.1 (+manual academic research check)';
export const modes = {
  quick: { label: 'Quick check', pages: 90, profiles: 6, works: 0, worksMaxAgeDays: 7, concurrency: 6, hostGapMs: 1_000, follow: 0, leadsPerProgram: 1, programPages: 'gre' },
  standard: { label: 'Standard refresh', pages: 560, profiles: 60, works: 140, worksMaxAgeDays: 7, concurrency: 6, hostGapMs: 1_000, follow: 1, leadsPerProgram: 3, programPages: 'gre' },
  deep: { label: 'Deep refresh', pages: 1_700, profiles: 180, works: 400, worksMaxAgeDays: 1, concurrency: 8, hostGapMs: 900, follow: 3, leadsPerProgram: 6, programPages: 'all' },
};
const phases = {
  programs: 'Admissions and AI-policy pages', policies: 'Graduate-school AI policies', faculty: 'PI pages and openings',
  directories: 'Faculty directories', leads: 'New faculty profiles', papers: 'Recent papers (OpenAlex)', saving: 'Saving results',
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clip = (text, max = 280) => (text && text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text || '');
const fallOf = (text, otherwise) => /Fall 20\d{2}/i.exec(text ?? '')?.[0] ?? otherwise;
// Addresses are compared without their last slash and requested as written: some sites answer the other form with an
// extra redirect, or with one to an insecure address.
const stripSlash = url => String(url ?? '').replace(/\/$/, '');
const distinct = urls => urls.filter((url, index) => url && urls.findIndex(other => stripSlash(other) === stripSlash(url)) === index);

/** "unc.edu" for every site of the University of North Carolina: one firewall often guards them all. */
export const organizationOf = host => host.split('.').slice(-2).join('.');
/** A line for each key: its tasks run one after another, with a pause of `gap` ms (or what `gap()` says) after each. */
export function linesOf(pause = sleep) {
  const lines = new Map();
  return (key, task, gap) => {
    const result = (lines.get(key) ?? Promise.resolve()).then(task);
    lines.set(key, result.then(() => {}, () => {}).then(() => pause(typeof gap === 'function' ? gap() : gap)));
    return result;
  };
}

// A page that is gone, or not meant for a reader like this one, will not be different tomorrow. Any other failure can pass.
const LASTING = /HTTP (?:404|410)\b|robots\.txt|only in a browser|No linked names/;
const canPass = message => Boolean(message) && !LASTING.test(message);

/**
 * A page that could not be read this time keeps what was found on it before, under that date, with a note on the failed
 * try. A page read less than a day before needs no note.
 */
export function keepEarlier(observations, previous, at) {
  for (const [key, value] of Object.entries(observations)) {
    const before = previous?.[key];
    if (value.status === 'skipped' && before) observations[key] = before;
    else if (value.status === 'unreachable' && canPass(value.message) && ['ok', 'review'].includes(before?.status)) {
      observations[key] = new Date(at) - new Date(before.checkedAt) < 86_400_000 ? before : { ...before, lastAttemptAt: at, attempt: value.message };
    }
  }
  return observations;
}

async function readJson(url, fallback) {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
}

async function writeAtomic(url, text) {
  const temporary = new URL(`${url.pathname.split('/').at(-1)}.tmp`, url);
  await writeFile(temporary, text);
  await rename(temporary, url);
}

/** robots.txt rules for this agent: Allow and Disallow patterns with * and $, plus any Crawl-delay (capped at 30 s). */
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line.includes(':')) continue;
    const field = line.slice(0, line.indexOf(':')).trim().toLowerCase();
    const value = line.slice(line.indexOf(':') + 1).trim();
    if (field === 'user-agent') {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [], delay: 0 }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if ((field === 'allow' || field === 'disallow') && value) {
      const anchored = value.endsWith('$');
      const body = anchored ? value.slice(0, -1) : value;
      const pattern = body.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
      current.rules.push({ allow: field === 'allow', regex: new RegExp(`^${pattern}${anchored ? '$' : ''}`), length: value.length });
    } else if (field === 'crawl-delay' && Number.isFinite(Number(value))) current.delay = Number(value);
  }
  const own = groups.filter(group => group.agents.some(name => name && name !== '*' && /phdworkspace/i.test(name)));
  const chosen = own.length ? own : groups.filter(group => group.agents.includes('*'));
  return {
    rules: chosen.flatMap(group => group.rules),
    delayMs: Math.min(30_000, Math.max(0, ...chosen.map(group => group.delay)) * 1_000),
  };
}

/** The longest matching rule decides; Allow wins a tie, and no matching rule means allowed. */
export function robotsAllow(parsed, path) {
  let best = null;
  for (const rule of parsed.rules ?? []) {
    if (!rule.regex.test(path)) continue;
    if (!best || rule.length > best.length || (rule.length === best.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

/**
 * Run one refresh.
 * @param {object} options
 * @param {'quick'|'standard'|'deep'} [options.mode]
 * @param {'all'|'targets'} [options.scope] targets: only `ids` (faculty or program ids) and `custom` people.
 * @param {string[]} [options.ids]
 * @param {{id:string,name:string,url:string,programId?:string}[]} [options.custom] people added in the browser.
 * @param {string} [options.cycle] intake used to summarize openings, such as "Fall 2027".
 * @param {(progress: object) => void} [options.onProgress]
 * @param {AbortSignal} [options.signal]
 * @param {boolean} [options.works] set false to skip OpenAlex.
 * @param {number} [options.hostGapMs] pause between two pages of one university. Only tests with invented sites shorten it.
 * @param {URL} [options.root] workspace folder.
 */
export async function runScrape(options = {}) {
  const mode = modes[options.mode] ? options.mode : 'standard';
  const limits = { ...modes[mode], ...(options.hostGapMs === undefined ? {} : { hostGapMs: options.hostGapMs }) };
  const scope = options.scope === 'targets' ? 'targets' : 'all';
  const cycle = /^(?:Fall|Spring|Summer|Winter) 20\d{2}$/.test(options.cycle ?? '') ? options.cycle : 'Fall 2027';
  const root = options.root ?? new URL('../', import.meta.url);
  const liveDir = new URL('data/live/', root);
  const signal = options.signal;
  const onProgress = options.onProgress ?? (() => {});
  const openAlexKey = process.env.OPENALEX_API_KEY?.trim();

  const data = Object.fromEntries(await Promise.all(['ranking', 'programs', 'faculty', 'profile', 'policies']
    .map(async name => [name, await readJson(new URL(`data/${name}.json`, root), name === 'policies' ? [] : null)])));
  if (!data.ranking || !data.programs || !data.faculty || !data.profile) throw new Error('Catalog files are missing.');
  const previous = await readJson(new URL('live.json', liveDir), {});
  const previousCustom = await readJson(new URL('private/live-custom.json', root), {});
  const now = new Date();
  const nowIso = now.toISOString();
  const started = Date.now();
  const schools = new Map(data.ranking.universities.map(school => [school.id, school]));
  const programs = new Map(data.programs.map(program => [program.id, program]));
  const run = {
    mode, scope, cycle, pagesRead: 0, failures: 0, skippedByRobots: 0, programsChecked: 0, facultyChecked: 0, piProfiles: 0, linksFollowed: 0,
    directoriesChecked: 0, profilesRead: 0, worksRefreshed: 0, worksCurrent: 0, cancelled: false, openAlex: openAlexKey ? 'api key' : 'shared free budget',
  };
  const progress = { phase: 'programs', label: phases.programs, done: 0, total: 0, message: 'Starting', found: { openings: 0, changes: 0, leads: 0, papers: 0 } };
  let lastEmit = 0;
  function emit(patch = {}, force = false) {
    Object.assign(progress, patch);
    const time = Date.now();
    if (!force && time - lastEmit < 250) return;
    lastEmit = time;
    onProgress({ ...progress, found: { ...progress.found }, pagesRead: run.pagesRead, failures: run.failures, elapsedMs: time - started });
  }
  function phase(id, total) {
    emit({ phase: id, label: phases[id], done: 0, total, message: phases[id] }, true);
  }
  const cancelled = () => Boolean(signal?.aborted);

  // ---- polite fetching: robots.txt, one request at a time per university, bounded concurrency and page budget ----
  const robots = new Map();
  const hostDelays = new Map();
  // A cancelled refresh asks for no more pages, so nobody in line waits for the pauses either.
  const stopped = new Promise(resolve => { signal?.addEventListener('abort', resolve, { once: true }); });
  const pause = ms => (cancelled() ? undefined : Promise.race([sleep(ms), stopped]));
  const inLine = linesOf(pause);
  let budget = limits.pages;
  let active = 0;
  const waiting = [];
  async function slot(task) {
    if (active >= limits.concurrency) await new Promise(resolve => waiting.push(resolve));
    active++;
    try { return await task(); } finally { active--; waiting.shift()?.(); }
  }
  /** A site that asks for a longer pause holds up only its own pages, not the university's other sites. */
  const inTurn = (host, task) => inLine(host, () => inLine(`all of ${organizationOf(host)}`, () => slot(task), limits.hostGapMs), hostDelays.get(host) ?? 0);
  async function robotsFor(url) {
    if (!robots.has(url.host)) robots.set(url.host, fetch(`https://${url.host}/robots.txt`, { headers: { 'user-agent': agent }, signal: AbortSignal.timeout(6_000) })
      .then(response => (response.ok ? response.text() : ''))
      .then(text => parseRobots(text.slice(0, 200_000)))
      .catch(() => parseRobots('')));
    return robots.get(url.host);
  }
  async function allowedByRobots(url) {
    const rules = await robotsFor(url);
    if (rules.delayMs) hostDelays.set(url.host, rules.delayMs);
    return robotsAllow(rules, `${url.pathname}${url.search}`);
  }
  const pageCache = new Map();
  function readPage(rawUrl) {
    const key = stripSlash(rawUrl);
    if (pageCache.has(key)) return pageCache.get(key);
    const promise = (async () => {
      let url;
      try { url = new URL(rawUrl); } catch { return { error: 'The URL is invalid.' }; }
      if (cancelled()) return { error: 'Refresh cancelled before this page was read.', skipped: true };
      if (budget <= 0) return { error: 'Skipped: this refresh reached its page budget.', skipped: true };
      if (!(await allowedByRobots(url))) { run.skippedByRobots++; return { error: 'Skipped: the site’s robots.txt disallows automated reading of this page.' }; }
      budget--;
      return inTurn(url.host, async () => {
        for (let again = false; ; again = true) {
          if (cancelled()) return { error: 'Refresh cancelled before this page was read.', skipped: true };
          try {
            const { html, url: finalUrl } = await fetchOfficial(url.href,
              (target, init) => fetch(target, { ...init, headers: { ...init.headers, 'user-agent': agent } }), { signal, maxBytes: 1_600_000, timeoutMs: 12_000 });
            run.pagesRead++;
            return { html, url: finalUrl };
          } catch (error) {
            if (cancelled()) return { error: 'Refresh cancelled while reading this page.', skipped: true };
            const answer = error instanceof Error && /^Source |^The catalog URL/.test(error.message) ? error.message : '';
            // A dropped connection or a busy server is worth one more try. A refusal stands.
            if (!again && (!answer || /HTTP (?:429|50[234])\b/.test(answer))) { await pause(limits.hostGapMs * 3); continue; }
            run.failures++;
            return { error: answer || 'The page could not be read.' };
          }
        }
      });
    })();
    pageCache.set(key, promise);
    return promise;
  }
  /** Read a page and, when it only forwards visitors elsewhere on its site or host platform, the page it names. */
  async function readFollowing(rawUrl) {
    const page = await readPage(rawUrl);
    if (page.error) return page;
    const forward = clientRedirect(page.html, page.url);
    if (!forward || stripSlash(forward) === stripSlash(page.url.href)) return page;
    const next = await readPage(forward);
    return next.error ? page : next;
  }

  const observations = {};
  function observe(key, record) {
    observations[key] = { key, checkedAt: nowIso, ...record };
  }

  // ---- 1. Admissions pages: the GRE rule, the deadline, paused admissions and the program's own rules on AI use ----
  const programAi = { ...(previous.programs ?? {}) };
  async function checkProgram(program) {
    const school = schools.get(program.universityId);
    const label = `${school?.name ?? program.universityId}: ${program.name}`;
    const intake = fallOf(program.cycle, cycle);
    const urls = distinct([program.greEvidenceUrl, program.deadlineUrl, program.aiPolicyUrl, ...(limits.programPages === 'all' ? [program.applicationNotesUrl, program.url] : [])]);
    const pages = [];
    for (const url of urls) {
      const page = await readPage(url);
      pages.push(page.error ? { asked: url, ...page } : { asked: url, url: page.url.href, html: page.html, sections: sectionsOf(page.html) });
    }
    const read = pages.filter(page => !page.error);
    const readUrls = read.map(page => page.url);
    // The page the catalog cites comes first. A rule that has moved is still found on the program's other pages.
    const first = url => [...read].sort((x, y) => Number(stripSlash(y.asked) === stripSlash(url)) - Number(stripSlash(x.asked) === stripSlash(url)));
    const cited = url => pages.find(page => stripSlash(page.asked) === stripSlash(url));
    const missed = (key, kind, url) => {
      const page = cited(url) ?? pages[0];
      if (page) observe(`${key}:${program.id}`, { kind, id: program.id, label, url: page.asked, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
    };
    if (read.length) {
      run.programsChecked++;
      const rules = first(program.greEvidenceUrl).map(page => ({ url: page.url, ...inspectGreRule(page.sections, program, intake) }));
      const rule = rules.find(item => item.verdict || item.flag) ?? rules[0];
      // While the page the catalog cites is down, silence on the other pages is no finding.
      if (cited(program.greEvidenceUrl)?.error && !rule.verdict && !rule.flag) missed('program', 'gre', program.greEvidenceUrl);
      else observe(`program:${program.id}`, {
        kind: 'gre', id: program.id, label, url: rule.url, status: rule.flag ? 'review' : 'ok', message: rule.flag || rule.message, snippet: clip(rule.text), value: rule.verdict || undefined,
      });
      const deadlinePage = program.deadlineUrl ?? program.applicationNotesUrl;
      const sources = first(deadlinePage);
      const notice = (read, value, words, known) => {
        const item = sources.map(page => ({ url: page.url, text: read(page.sections, { program, cycle: intake }) })).find(({ text }) => text);
        const flag = known ? '' : `The page says ${words} for ${intake}. The tracker does not show that yet.`;
        return item && { ...item, value, flag, message: `The page still says ${words} for ${intake}.` };
      };
      const due = inspectDeadline(sources, program, intake);
      // Once the date has passed, the question is whether late applications still have a chance.
      const today = nowIso.slice(0, 10);
      const past = Boolean(program.deadline) && program.deadline < today && !program.paused && !program.closed;
      const late = past ? sources.map(page => ({ url: page.url, text: lateApplications(page.sections, { program, today }) })).find(({ text }) => text) : null;
      const lateFinding = late ? {
        ...late, value: 'late', flag: program.lateNotes ? '' : 'The deadline has passed, but the page says late applications can still be considered. The tracker does not show that yet.',
        message: 'The deadline has passed. The page still says late applications can be considered.',
      } : past && program.lateNotes ? { ...due, value: 'final', flag: 'The deadline has passed, and the page no longer says that late applications are considered. Ask the program before applying.' } : null;
      const finding = notice(pausedAdmissions, 'paused', 'admissions are paused', program.paused)
        ?? notice(closedAdmissions, 'closed', 'applications are closed', program.closed || (past && !program.lateNotes)) ?? lateFinding ?? { ...due, value: due.iso || undefined };
      if (cited(deadlinePage)?.error && (!finding.value || finding.value === 'final')) missed('deadline', 'deadline', deadlinePage);
      else observe(`deadline:${program.id}`, {
        kind: 'deadline', id: program.id, label: `${label}: deadline`, url: finding.url || sources[0].url, status: finding.flag ? 'review' : 'ok',
        message: finding.flag || finding.message, snippet: clip(finding.text), value: finding.value,
      });
    } else { missed('program', 'gre', program.greEvidenceUrl); missed('deadline', 'deadline', program.deadlineUrl ?? program.applicationNotesUrl); }
    if (readUrls.length) {
      const rules = first(program.aiPolicyUrl).map(page => readAiPolicy(page.html, page.url, { dedicated: isAiPolicyPage(page.url) }));
      // A rule on AI use whose page is down stands until that page can be read again.
      const before = programAi[program.id];
      if (pages.some(page => canPass(page.error)) && before?.snippets?.some(item => item.url && !readUrls.some(url => stripSlash(url) === stripSlash(item.url)))) rules.push(before);
      programAi[program.id] = { checkedAt: nowIso, pages: readUrls, ...combinePolicies(rules) };
    } else if (programAi[program.id]) programAi[program.id] = { ...programAi[program.id], lastAttemptAt: nowIso, lastAttempt: 'unreachable' };
    emit({ done: progress.done + 1, message: label });
  }

  // ---- 2. University-wide AI policies named in data/policies.json ----
  // The catalog holds what a person read there. A refresh confirms that the quoted rules still stand, or asks for a new look.
  const policyResults = { ...(previous.policies ?? {}) };
  async function checkPolicy(entry) {
    const page = await readPage(entry.url);
    const report = record => observe(`policy:${entry.universityId}`, { kind: 'policy', id: entry.universityId, label: `${entry.scope}: AI policy`, ...record });
    if (page.error) {
      report({ url: entry.url, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
      policyResults[entry.universityId] = {
        ...(policyResults[entry.universityId] ?? {}), scope: entry.scope, url: entry.url, lastAttemptAt: nowIso,
        status: page.skipped ? 'skipped' : 'blocked', message: `${page.error} Open the policy and confirm what it allows.`,
        level: policyResults[entry.universityId]?.level ?? 'unknown',
      };
    } else {
      const policy = readAiPolicy(page.html, page.url.href, { dedicated: isAiPolicyPage(page.url) });
      const gone = missingQuotes(page.html, (entry.reviewed?.snippets ?? []).map(item => item.text));
      policyResults[entry.universityId] = { scope: entry.scope, url: page.url.href, checkedAt: nowIso, lastAttemptAt: nowIso, status: 'read', ...policy, ...(gone.length ? { gone } : {}) };
      report({
        url: page.url.href, status: gone.length ? 'review' : 'ok', snippet: clip(gone[0] ?? entry.reviewed?.snippets?.[0]?.text ?? ''), value: policy.level,
        message: gone.length ? 'The wording of this AI policy changed since it was last read by a person. Open it and confirm what it allows. The stricter reading applies until then.' : 'The quoted rules are still on the page.',
      });
    }
    emit({ done: progress.done + 1, message: entry.scope });
  }

  // ---- 3. Each PI's own pages: openings, contact rules, process, AI stance, agenda ----
  const pi = { ...(previous.pi ?? {}) };
  const customPi = { ...(previousCustom.pi ?? {}) };
  const sharedRecruiting = new Map();
  for (const person of data.faculty) sharedRecruiting.set(stripSlash(person.recruitingUrl), (sharedRecruiting.get(stripSlash(person.recruitingUrl)) ?? new Set()).add(person.name));
  const everyone = [...new Set(data.faculty.map(person => person.name))];

  async function checkPerson(person, { custom = false } = {}) {
    // A research-database record (OpenAlex, Scholar) is not a page about the person; their papers come from OpenAlex.
    const seeds = distinct([person.recruitingUrl, person.url, person.labUrl]).filter(url => !isAggregator(url));
    const pages = [];
    const visited = new Set(seeds.map(stripSlash));
    const links = [];
    const shared = !custom && (sharedRecruiting.get(stripSlash(person.recruitingUrl))?.size ?? 0) > 1;
    // The catalog's own addresses for the PI (a recruiting page shared by several PIs is a listing, not theirs).
    const { names, homeHosts } = personOf(person, shared);
    const reader = { names, homeHosts, others: everyone.filter(name => name !== person.name) };
    const home = programs.get(person.programId);
    // A joint program ("UCSF–UC Berkeley") has its faculty at either university.
    const homes = [home?.universityId, ...(home?.jointWith ?? [])].map(id => schools.get(id)).filter(Boolean);
    let elsewhere = null;
    const inBrowserOnly = 'This page shows its text only in a browser. Open it to check.';
    /** One page as a record. A page that names someone else, or shows no text to a reader without a browser, says nothing. */
    const record = (page, kind, options) => {
      const { own, thin, sections, roster } = readPersonPage(page.html, page.url, { ...reader, ...options });
      const url = page.url.href;
      if (thin) return { own, page: { url, kind, thin: true, message: inBrowserOnly } };
      if (!sections.length) return { own, page: { url, kind, notNamed: true, message: `${person.name} is not named on this page.` } };
      const extracted = extractPage(sections, url, own ? kind : 'listing', { names });
      if (roster) extracted.recruiting.statements.unshift(roster);
      const place = own && homes.length && !elsewhere ? placedElsewhere(sections, { names, schools: homes }) : null;
      if (place) elsewhere = { ...place, url };
      return { own, page: extracted };
    };
    let recruitingPage = null;
    for (const seed of seeds) {
      const is = url => stripSlash(seed) === stripSlash(url);
      const kind = is(person.recruitingUrl) ? 'recruiting' : is(person.labUrl) ? 'lab' : 'profile';
      const page = await readFollowing(seed);
      const result = page.error ? { page: { url: seed, kind, error: page.error } }
        : record(page, kind, { shared: shared && kind === 'recruiting', theirs: is(person.labUrl) });
      pages.push(result.page);
      if (kind === 'recruiting') recruitingPage = result.page;
      if (page.error || result.page.notNamed || !limits.follow) continue;
      // From a listing, only links that carry the person's name; from a department profile, their own website; from
      // their own site, its "join us" and "prospective students" pages.
      if (!result.own) links.push(...findPersonalLinks(page.html, page.url, names, 2, { strict: true }).map(link => ({ ...link, personal: true })));
      else if (isProfilePage(page.url) && !isHome(page.url, homeHosts)) links.push(...findPersonalLinks(page.html, page.url, names, 2).map(link => ({ ...link, personal: true })));
      else links.push(...findJoinLinks(page.html, page.url, 4, homeHosts));
    }
    const queue = [...new Map(links.filter(link => !visited.has(stripSlash(link.url))).map(link => [stripSlash(link.url), link])).values()]
      .sort((a, b) => Number(b.personal ?? 0) - Number(a.personal ?? 0) || b.score - a.score);
    let followed = 0;
    while (queue.length && followed < limits.follow && !cancelled()) {
      const link = queue.shift();
      if (visited.has(stripSlash(link.url))) continue;
      visited.add(stripSlash(link.url));
      followed++;
      const page = await readFollowing(link.url);
      const kind = link.personal ? 'lab' : 'linked';
      run.linksFollowed++;
      if (page.error) { pages.push({ url: link.url, kind, error: page.error }); continue; }
      // A site the PI's profile links to as theirs becomes one of their hosts. Every followed page, including a
      // "join us" link, must still be theirs: a department's PhD page linked from a PI's page is read only where it
      // names them.
      if (link.personal && personalHost(page.url, names)) homeHosts.add(page.url.hostname);
      const result = record(page, kind);
      pages.push(result.page);
      // The PI's own site, reached from a department profile, can lead one step further to its "join us" page; a
      // department profile reached from a listing leads on only to the PI's own site.
      if (link.personal && result.own) {
        const next = isProfilePage(page.url) && !isHome(page.url, homeHosts) ? findPersonalLinks(page.html, page.url, names, 2).map(item => ({ ...item, personal: true }))
          : findJoinLinks(page.html, page.url, 3, homeHosts).map(item => ({ ...item, personal: false }));
        for (const item of next) if (!visited.has(stripSlash(item.url))) queue.unshift(item);
      }
    }
    const store = custom ? customPi : pi;
    const before = store[person.id];
    const read = pages.filter(page => !page.error && !page.thin);
    const label = `${person.name}: recruiting statement`;
    const intake = fallOf(home?.cycle, cycle);
    const missed = page => {
      if (!custom) observe(`faculty:${person.id}`, { kind: 'recruiting', id: person.id, label, url: page.url, status: 'unreachable', message: page.error || page.message });
    };
    // A failed fetch never refreshes the verified date: the last successful record stays, with a note on the attempt.
    const attempt = { lastAttemptAt: nowIso, lastAttempt: 'unreachable' };
    const merged = mergePages(pages, nowIso);
    // The same goes for the page that stated an opening or a closure, unless another page now says one of the two.
    const told = recruitingFor(before?.recruiting?.statements ?? [], intake).statement;
    const down = told && !pages.some(page => !page.error && stripSlash(page.url) === stripSlash(told.url)) && pages.find(page => canPass(page.error));
    const decided = elsewhere || person.movedTo || ['current', 'closed', 'closedUndated'].includes(recruitingFor(merged.recruiting.statements, intake).state);
    if (!read.length) {
      // Cancelled before the first page: nothing was tried.
      if (!cancelled()) store[person.id] = before?.checkedAt ? { ...before, ...attempt } : { checkedAt: null, ...attempt, pages: merged.pages };
      if (pages.length && !cancelled()) missed(pages[0]);
    } else if (down && !decided) {
      store[person.id] = { ...before, ...attempt };
      missed(down);
    } else {
      store[person.id] = { ...merged, ...(elsewhere && !person.movedTo ? { elsewhere } : {}), lastAttemptAt: nowIso, lastAttempt: 'read' };
      run.piProfiles++;
      if (!custom) {
        const { statements } = store[person.id].recruiting;
        const result = inspectOpening(statements, {
          name: person.name, named: !recruitingPage?.notNamed || statements.length > 0, expected: person.recruiting, cycle: intake,
          movedTo: person.movedTo, elsewhere,
        });
        // Another page of theirs that says nothing does not speak for a recruiting page that could not be read.
        const unread = !statements.length && !elsewhere && !person.movedTo && (recruitingPage?.error || recruitingPage?.thin) ? recruitingPage.error || recruitingPage.message : '';
        observe(`faculty:${person.id}`, {
          kind: 'recruiting', id: person.id, label, url: result.url || recruitingPage?.url || read[0].url, status: unread ? 'unreachable' : result.flag ? 'review' : 'ok',
          message: unread || result.flag || result.message, snippet: clip(result.text),
        });
      }
    }
    if (!custom) run.facultyChecked++;
    emit({ done: progress.done + 1, message: person.name });
  }

  // ---- 4. Faculty directories → new leads scored against the profile ----
  const knownNames = new Set(data.faculty.flatMap(person => [person.name, ...(person.aliases ?? [])]).map(nameKey));
  const knownUrls = new Set(data.faculty.flatMap(person => [person.url, person.labUrl].filter(Boolean).map(stripSlash)));
  const profiled = { ...(previous.profiled ?? {}) };
  const eligibleGre = new Set(['notAccepted', 'notRequired', 'optional']);
  function summarize(sections) {
    const long = sections.filter(section => section.length > 60 && section.length < 900);
    // What someone says about their work reads better than titles from their list of publications.
    const prose = long.filter(section => !isCitation(section));
    const scored = (prose.length ? prose : long).map(section => {
      const { affinity } = themeAffinity(section);
      const score = Object.values(affinity).reduce((sum, value) => sum + value, 0) + (/\b(?:research|interests?|focus|work)\b/i.test(section) ? 0.5 : 0);
      return { section, score };
    }).filter(item => item.score > 0.4).sort((a, b) => b.score - a.score);
    return clip(scored.slice(0, 3).map(item => item.section).join(' '), 700);
  }
  const daysSince = time => (time ? (now - new Date(time)) / 86_400_000 : Infinity);
  /** The person as a lead: null when they are none, undefined when their page could not be read this time. */
  async function profileLead(candidate, program) {
    const page = await readPage(candidate.url);
    emit({ done: progress.done + 1, message: candidate.label });
    if (page.error) return canPass(page.error) ? undefined : null;
    run.profilesRead++;
    const { sections } = forPeople(sectionsOf(page.html));
    const research = summarize(sections);
    const title = academicTitle(sections);
    const keywords = Object.values(themeAffinity(research).matched ?? {}).flat().map(term => String(term).replace(/\*/g, '')).slice(0, 8);
    const fit = research ? computeFit({ themes: data.profile.themes, evidence: data.profile.evidence, faculty: { id: `lead:${candidate.url}`, research, keywords }, program }) : null;
    profiled[candidate.url] = { at: nowIso, score: fit?.score ?? 0 };
    if (!fit || !title || fit.score < 55) return null;
    let detail = recruitingDetail(sections, page.url.href);
    // A strong lead's own "join us" page is worth one more read for an explicit opening.
    if (limits.follow && fit.score >= 60) {
      const link = findJoinLinks(page.html, page.url, 1)[0];
      if (link) {
        const linked = await readFollowing(link.url);
        run.linksFollowed++;
        if (!linked.error) {
          const extra = recruitingDetail(sectionsOf(linked.html), linked.url.href);
          detail = { ...detail, statements: [...detail.statements, ...extra.statements].slice(0, 6), deadline: detail.deadline || extra.deadline };
        }
      }
    }
    const { state } = recruitingFor(detail.statements, cycle);
    const name = nameOnPage(page.html, candidate.label);
    const post = title.toLowerCase().startsWith(`${name.toLowerCase()} `) ? title.slice(name.length).replace(/^[\s,:–-]+/, '') : title;
    if (['closed', 'closedUndated'].includes(state) || knownNames.has(nameKey(name))) return null;
    const signal = ['current', 'undated'].includes(state) ? 'open' : state === 'general' ? 'general' : '';
    return {
      id: `lead:${program.id}:${candidate.url.replace(/^https:\/\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 80)}`,
      name, url: candidate.url, programId: program.id, title: clip(post, 140), research, keywords, recentWorks: [],
      recruitingSignal: signal || undefined, statements: detail.statements.slice(0, 3), score: fit.score,
      seenAt: previous.leads?.find(lead => lead.url === candidate.url)?.seenAt ?? nowIso, checkedAt: nowIso,
    };
  }
  async function scanDirectory(program, out) {
    const page = await readPage(program.directoryUrl);
    const school = schools.get(program.universityId);
    emit({ done: progress.done + 1, message: `${school?.name}: faculty directory` });
    if (page.error) {
      observe(`directory:${program.id}`, { kind: 'directory', id: program.id, label: `${school?.name}: faculty directory (${program.name})`, url: program.directoryUrl, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
      return;
    }
    run.directoriesChecked++;
    // Students and alumni share many directories with the faculty.
    const listed = [...inspectDirectory(page.html, page.url).values()].filter(({ url }) => !/\/(?:[a-z]+-)?(?:students?|alumni)\//i.test(url));
    if (!listed.length) {
      observe(`directory:${program.id}`, { kind: 'directory', id: program.id, label: `${school?.name}: faculty directory (${program.name})`, url: page.url.href, status: 'unreachable', message: 'No linked names could be read on this page. Open it to browse the faculty.' });
      return;
    }
    const found = listed
      .filter(candidate => !knownNames.has(nameKey(candidate.label)) && !knownUrls.has(stripSlash(candidate.url)));
    observe(`directory:${program.id}`, {
      kind: 'directory', id: program.id, label: `${school?.name}: faculty directory (${program.name})`, url: page.url.href, status: 'ok',
      message: `${found.length} listed ${found.length === 1 ? 'person is' : 'people are'} not yet in the tracker.`,
    });
    for (const candidate of found) out.push({ candidate, program });
  }

  // ---- 5. OpenAlex: recent papers with abstracts for catalog faculty ----
  const works = { ...(previous.works ?? {}) };
  const authors = { ...(previous.authors ?? {}) };
  const worksCheckedAt = { ...(previous.worksCheckedAt ?? {}) };
  let openAlexStopped = '';
  async function openAlex(path) {
    if (openAlexStopped) throw new Error(openAlexStopped);
    return inLine('api.openalex.org', async () => {
      const separator = path.includes('?') ? '&' : '?';
      const response = await fetch(`https://api.openalex.org/${path}${openAlexKey ? `${separator}api_key=${encodeURIComponent(openAlexKey)}` : ''}`, {
        headers: { 'user-agent': agent, accept: 'application/json' }, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
      });
      if (response.status === 429 || response.status === 402) {
        openAlexStopped = 'OpenAlex reports that today’s request budget is used up. Earlier papers were kept.';
        throw new Error(openAlexStopped);
      }
      if (!response.ok) throw new Error(`OpenAlex returned HTTP ${response.status}`);
      return response.json();
    }, 180);
  }
  async function refreshWorks(person) {
    const names = [person.name, ...(person.aliases ?? [])];
    const institutions = [...(schools.get(programs.get(person.programId)?.universityId)?.openAlexIds ?? []), ...(person.institutionIds ?? [])];
    try {
      // `authorIds` in the catalog were checked by hand. Anyone else is looked up by name at their university.
      const verified = Boolean(person.authorIds?.length);
      const authorIds = verified ? person.authorIds
        : pickAuthors((await openAlex(`authors?search=${encodeURIComponent(person.name)}&per-page=25&select=id,display_name,last_known_institutions,affiliations,works_count`)).results, { names, institutions });
      const link = authorIds.join('|');
      const relinked = (authors[person.id] ?? link) !== link;
      let papers = [];
      if (authorIds.length) {
        const since = `${now.getUTCFullYear() - 5}-01-01`;
        const result = await openAlex(`works?filter=author.id:${link},from_publication_date:${since}&sort=publication_date:desc&per-page=50&select=id,display_name,publication_year,publication_date,primary_location,doi,type,abstract_inverted_index,topics,cited_by_count,authorships`);
        papers = recentPapers(theirWorks(result.results, { authorIds, names, institutions, verified }));
        authors[person.id] = link;
      } else delete authors[person.id];
      if (!relinked) progress.found.papers += newPapers(papers, works[person.id], worksCheckedAt[person.id]).length;
      if (papers.length) works[person.id] = papers; else delete works[person.id];
      worksCheckedAt[person.id] = nowIso;
      run.worksRefreshed++;
    } catch (error) {
      if (!openAlexStopped && !cancelled()) run.failures++;
      if (error?.message === openAlexStopped) return;
    } finally {
      emit({ done: progress.done + 1, message: person.name });
    }
  }

  // ---- run the phases ----
  const wanted = new Set(options.ids ?? []);
  const inScope = item => scope === 'all' || wanted.has(item.id);
  const facultyInScope = data.faculty.filter(person => inScope(person) || (scope === 'targets' && wanted.has(person.programId)));
  const programIds = new Set(scope === 'all' ? data.programs.map(program => program.id)
    : [...wanted].filter(id => programs.has(id)).concat(facultyInScope.map(person => person.programId)));
  const programsInScope = (mode === 'quick' && scope === 'all'
    ? data.programs.filter(program => eligibleGre.has(program.gre)).sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')).slice(0, 12)
    : data.programs.filter(program => programIds.has(program.id)));
  const custom = (options.custom ?? []).slice(0, 25);

  phase('programs', programsInScope.length);
  await Promise.all(programsInScope.map(checkProgram));

  const universities = new Set(programsInScope.map(program => program.universityId));
  const policyEntries = data.policies.filter(entry => universities.has(entry.universityId));
  if (!cancelled() && policyEntries.length) {
    phase('policies', policyEntries.length);
    await Promise.all(policyEntries.map(checkPolicy));
  }

  const people = mode === 'quick' && scope === 'all' ? facultyInScope.filter(person => person.recruiting === 'confirmed').slice(0, 12) : facultyInScope;
  if (!cancelled()) {
    phase('faculty', people.length + custom.length);
    await Promise.all([...people.map(person => checkPerson(person)), ...custom.map(person => checkPerson(person, { custom: true }))]);
  }

  const candidates = [];
  const directoryPrograms = scope === 'all'
    ? [...new Map(data.programs.filter(program => eligibleGre.has(program.gre) && program.directoryUrl).map(program => [stripSlash(program.directoryUrl), program])).values()]
    : [];
  if (!cancelled() && directoryPrograms.length && mode !== 'quick') {
    phase('directories', directoryPrograms.length);
    await Promise.all(directoryPrograms.map(program => scanDirectory(program, candidates)));
  }

  // Read a few new profiles per program, rotating through each directory over successive refreshes.
  const perProgram = new Map();
  for (const item of candidates) {
    if (daysSince(profiled[item.candidate.url]?.at) < (mode === 'deep' ? 21 : 30)) continue;
    perProgram.set(item.program.id, [...(perProgram.get(item.program.id) ?? []), item]);
  }
  const rotation = Math.floor(now.getTime() / 86_400_000);
  const queue = [];
  for (const list of perProgram.values()) {
    const start = list.length ? rotation % list.length : 0;
    queue.push(...[...list.slice(start), ...list.slice(0, start)].slice(0, limits.leadsPerProgram));
  }
  const earlierLeads = (previous.leads ?? []).filter(lead => !knownNames.has(nameKey(lead.name)) && programs.has(lead.programId)
    && looksLikePersonName(lead.name) && academicTitle([lead.title ?? '']) && URL.canParse(lead.url) && !isSectionPath(new URL(lead.url).pathname)
    && daysSince(lead.seenAt) < 90);
  // After a week a deep refresh reads an earlier lead again: people move, stop recruiting or change their subject.
  const again = mode === 'deep' && scope === 'all' ? earlierLeads.filter(lead => daysSince(lead.checkedAt) >= 7) : [];
  const leadQueue = [...again.map(lead => ({ candidate: { label: lead.name, url: lead.url }, program: programs.get(lead.programId) })), ...queue].slice(0, limits.profiles);
  const looked = new Map();
  if (!cancelled() && leadQueue.length) {
    phase('leads', leadQueue.length);
    await Promise.all(leadQueue.map(async item => looked.set(item.candidate.url, await profileLead(item.candidate, item.program))));
  }
  const freshLeads = [...looked.values()].filter(Boolean);
  const keptLeads = earlierLeads.filter(lead => looked.get(lead.url) === undefined);
  const leads = [...freshLeads, ...keptLeads]
    .sort((a, b) => (recruitingFor(b.statements, cycle).state === 'current') - (recruitingFor(a.statements, cycle).state === 'current')
      || (b.recruitingSignal === 'open') - (a.recruitingSignal === 'open') || b.score - a.score)
    .slice(0, 80);
  progress.found.leads = freshLeads.filter(lead => !(previous.leads ?? []).some(old => old.url === lead.url)).length;

  if (options.works !== false && limits.works && !cancelled()) {
    const due = facultyInScope.filter(person => !worksCheckedAt[person.id] || (now - new Date(worksCheckedAt[person.id])) / 86_400_000 >= limits.worksMaxAgeDays
      || (mode === 'deep' && !(works[person.id] ?? []).some(work => work.abstract !== undefined || work.topics)))
      .sort((a, b) => (worksCheckedAt[a.id] ?? '').localeCompare(worksCheckedAt[b.id] ?? '')).slice(0, limits.works);
    run.worksCurrent = facultyInScope.filter(person => works[person.id]?.length && !due.includes(person)).length;
    if (due.length) {
      phase('papers', due.length);
      for (const person of due) {
        if (cancelled() || openAlexStopped) break;
        await refreshWorks(person);
      }
      if (openAlexStopped) run.openAlex = openAlexStopped;
    }
  }
  // Papers found through another author record than the catalog now names are not theirs, refreshed or not.
  for (const { id, authorIds } of data.faculty) {
    if (!authorIds?.length || !authors[id] || authors[id] === authorIds.join('|')) continue;
    delete works[id]; delete authors[id]; delete worksCheckedAt[id];
  }
  for (const id of Object.keys(works)) if (!data.faculty.some(person => person.id === id)) delete works[id];
  for (const id of Object.keys(pi)) if (!data.faculty.some(person => person.id === id)) delete pi[id];
  for (const id of Object.keys(programAi)) if (!programs.has(id)) delete programAi[id];
  for (const id of Object.keys(policyResults)) if (!data.policies.some(entry => entry.universityId === id)) delete policyResults[id];

  // Carry forward checks that were not repeated so every source still in the catalog shows its latest known result.
  const tracked = new Set([...programs.keys(), ...data.faculty.map(person => person.id), ...data.policies.map(entry => entry.universityId)]);
  for (const [key, value] of Object.entries(previous.observations ?? {})) if (!observations[key] && value.status !== 'skipped' && tracked.has(value.id)) observations[key] = value;
  keepEarlier(observations, previous.observations, nowIso);
  run.cancelled = cancelled();
  run.durationMs = Date.now() - started;

  // ---- what changed since the previous refresh, for the summary and CHANGES.md ----
  run.openingsForCycle = eachPerson(data.faculty.filter(person => openingFor(person, pi[person.id], cycle).state === 'current')).length;
  const live = {
    generatedAt: nowIso, run, changes: null, works, authors, worksCheckedAt, leads, observations, profiled, pi, programs: programAi, policies: policyResults,
  };
  const changes = live.changes = changesSince(previous, live, data.faculty, cycle);
  progress.found.openings = changes.openings.length;
  progress.found.changes = changes.closures.length + changes.statementChanges.length;
  progress.found.papers = changes.newPapers.length;

  emit({ phase: 'saving', label: phases.saving, done: 0, total: 1, message: 'Writing live.json' }, true);
  await mkdir(liveDir, { recursive: true });
  await writeAtomic(new URL('live.json', liveDir), `${JSON.stringify(live, null, 1)}\n`);
  if (custom.length || previousCustom.pi) {
    await mkdir(new URL('private/', root), { recursive: true });
    await writeAtomic(new URL('private/live-custom.json', root), `${JSON.stringify({ generatedAt: nowIso, pi: customPi }, null, 1)}\n`);
  }

  const lines = changesReport(live, {
    label: limits.label, worksMaxAgeDays: limits.worksMaxAgeDays, programName: id => programs.get(id)?.name ?? id,
    scope: scope === 'all' ? 'all universities' : `${facultyInScope.length} selected PI${facultyInScope.length === 1 ? '' : 's'}`,
  });
  const changesUrl = new URL('CHANGES.md', liveDir);
  // A refresh of selected PIs adds its notes above the last full refresh instead of replacing them.
  const earlier = scope === 'targets' ? await readFile(changesUrl, 'utf8').catch(() => '') : '';
  await writeAtomic(changesUrl, (earlier ? [...lines, '---', '', ...earlier.split('\n').slice(0, 600)] : lines).join('\n'));
  emit({ done: 1, total: 1, message: 'Done' }, true);
  return { live, changes, summary: { ...run, newOpenings: changes.openings.length, closures: changes.closures.length, newLeads: changes.newLeads.length, newPapers: changes.newPapers.length } };
}
