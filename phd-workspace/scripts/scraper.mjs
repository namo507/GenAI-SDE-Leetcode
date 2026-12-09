// On-demand research scraper for the PI & Program Tracker.
// The workspace's Refresh button (scripts/dev.mjs → POST /api/refresh) and the command line (scripts/scrape.mjs) both run
// it. It reads official admissions, recruiting, faculty-directory and lab pages, follows a PI's "join us" or
// "prospective students" links, extracts each PI's stated expectations, and refreshes recent papers from OpenAlex.
// It never edits the curated catalog: findings land in data/live/live.json as evidence with a quote, a source and a time.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import {
  academicTitle, bodySections, fetchOfficial, inspectDirectory, inspectGre, inspectRecruiting, isSectionPath, looksLikePersonName,
  recruitingSignal,
} from '../src/watch.mjs';
import {
  aboutPerson, clientRedirect, extractPage, findJoinLinks, findPersonalLinks, homeHostsFor, isAggregator, isProfilePage, mergePages, personalHost,
  programAiPolicy, recruitingDetail, recruitingFor, rosterStatement,
} from '../src/expectations.mjs';
import { computeFit, themeAffinity } from '../src/fit.mjs';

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
const normalizeName = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const surnameOf = name => name.replace(/,.*$/, '').trim().split(/\s+/).at(-1);
const stripSlash = url => String(url ?? '').replace(/\/$/, '');

async function readJson(url, fallback) {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
}

async function writeAtomic(url, text) {
  const temporary = new URL(`${url.pathname.split('/').at(-1)}.tmp`, url);
  await writeFile(temporary, text);
  await rename(temporary, url);
}

/** Sections of a page, preferring its <main> region when that region carries the content. */
function sectionsOf(html) {
  const main = bodySections(html, true);
  return main.length >= 6 ? main : bodySections(html, false);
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
 * @param {URL} [options.root] workspace folder.
 */
export async function runScrape(options = {}) {
  const mode = modes[options.mode] ? options.mode : 'standard';
  const limits = modes[mode];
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

  // ---- polite fetching: robots.txt, one request at a time per host, bounded concurrency and page budget ----
  const robots = new Map();
  const hostDelays = new Map();
  const hostQueues = new Map();
  let budget = limits.pages;
  let active = 0;
  const waiting = [];
  async function slot(task) {
    if (active >= limits.concurrency) await new Promise(resolve => waiting.push(resolve));
    active++;
    try { return await task(); } finally { active--; waiting.shift()?.(); }
  }
  function perHost(host, task, gap = limits.hostGapMs) {
    const before = hostQueues.get(host) ?? Promise.resolve();
    const next = before.catch(() => {}).then(async () => {
      try { return await task(); } finally { await sleep(Math.max(gap, hostDelays.get(host) ?? 0)); }
    });
    hostQueues.set(host, next);
    return next;
  }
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
      if (!(await allowedByRobots(url))) { run.skippedByRobots++; return { error: 'Skipped: the site’s robots.txt disallows automated reading of this page.', skipped: true }; }
      budget--;
      return perHost(url.host, () => slot(async () => {
        if (cancelled()) return { error: 'Refresh cancelled before this page was read.', skipped: true };
        try {
          const { html, url: finalUrl } = await fetchOfficial(url.href,
            (target, init) => fetch(target, { ...init, headers: { ...init.headers, 'user-agent': agent } }), { signal, maxBytes: 1_600_000, timeoutMs: 12_000 });
          run.pagesRead++;
          return { html, url: finalUrl };
        } catch (error) {
          if (cancelled()) return { error: 'Refresh cancelled while reading this page.', skipped: true };
          run.failures++;
          return { error: error instanceof Error && /^Source |^The catalog URL/.test(error.message) ? error.message : 'The page could not be read.' };
        }
      }));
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

  // ---- 1. Admissions pages: GRE wording and the program's own rules on AI use ----
  const programAi = { ...(previous.programs ?? {}) };
  async function checkProgram(program) {
    const school = schools.get(program.universityId);
    const label = `${school?.name ?? program.universityId}: ${program.name}`;
    const urls = [...new Set([program.greEvidenceUrl, ...(limits.programPages === 'all' ? [program.applicationNotesUrl, program.url, program.deadlineUrl] : [])]
      .filter(Boolean).map(stripSlash))];
    const policies = [];
    const readUrls = [];
    for (const [index, url] of urls.entries()) {
      const page = await readPage(url);
      if (index === 0) {
        if (page.error) observe(`program:${program.id}`, { kind: 'gre', id: program.id, label, url, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
        else {
          run.programsChecked++;
          const result = inspectGre(bodySections(page.html, true), program.gre);
          observe(`program:${program.id}`, {
            kind: 'gre', id: program.id, label, url: page.url.href, status: result.flag ? 'review' : 'ok',
            message: result.flag || result.message, snippet: clip(result.snippets[0]),
          });
        }
      }
      if (!page.error) {
        readUrls.push(page.url.href);
        const policy = programAiPolicy(sectionsOf(page.html), page.url.href);
        if (policy.level !== 'unknown') policies.push(policy);
      }
    }
    if (readUrls.length) {
      const order = ['prohibited', 'conditional', 'allowed'];
      const level = policies.length ? order.find(value => policies.some(policy => policy.level === value)) ?? 'unknown' : 'unknown';
      const capabilities = Object.assign({}, ...policies.map(policy => policy.capabilities));
      programAi[program.id] = {
        checkedAt: nowIso, pages: readUrls, level, capabilities, disclosure: policies.some(policy => policy.disclosure),
        snippets: policies.flatMap(policy => policy.snippets).slice(0, 4),
      };
    } else if (programAi[program.id]) programAi[program.id] = { ...programAi[program.id], lastAttemptAt: nowIso, lastAttempt: 'unreachable' };
    emit({ done: progress.done + 1, message: label });
  }

  // ---- 2. University-wide AI policies named in data/policies.json ----
  const policyResults = { ...(previous.policies ?? {}) };
  async function checkPolicy(entry) {
    const page = await readPage(entry.url);
    if (page.error) {
      policyResults[entry.universityId] = {
        ...(policyResults[entry.universityId] ?? {}), scope: entry.scope, url: entry.url, lastAttemptAt: nowIso,
        status: page.skipped ? 'skipped' : 'blocked', message: `${page.error} Open the policy and confirm what it allows.`,
        level: policyResults[entry.universityId]?.level ?? 'unknown',
      };
    } else {
      const policy = programAiPolicy(sectionsOf(page.html), page.url.href);
      policyResults[entry.universityId] = { scope: entry.scope, url: page.url.href, checkedAt: nowIso, lastAttemptAt: nowIso, status: 'read', ...policy };
    }
    emit({ done: progress.done + 1, message: entry.scope });
  }

  // ---- 3. Each PI's own pages: openings, contact rules, process, AI stance, agenda ----
  const pi = { ...(previous.pi ?? {}) };
  const customPi = { ...(previousCustom.pi ?? {}) };
  const sharedRecruiting = new Map();
  for (const person of data.faculty) sharedRecruiting.set(stripSlash(person.recruitingUrl), (sharedRecruiting.get(stripSlash(person.recruitingUrl)) ?? new Set()).add(person.name));
  const catalogSurnames = new Set(data.faculty.map(person => surnameOf(person.name)));

  /** The part of a shared page that is about one person: the sections naming them and the few that follow. */
  function personWindow(sections, name) {
    const last = surnameOf(name);
    const first = name.trim().split(/\s+/)[0];
    const mentions = last.length < 3 ? section => section.includes(`${first} ${last}`) : section => new RegExp(`\\b${last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(section);
    const window = [];
    sections.forEach((section, index) => {
      if (!mentions(section)) return;
      window.push(section);
      for (const next of sections.slice(index + 1, index + 4)) {
        if ([...catalogSurnames].some(other => other !== last && other.length > 2 && next.includes(other))) break;
        window.push(next);
      }
    });
    return [...new Set(window)];
  }

  async function checkPerson(person, { custom = false } = {}) {
    // A research-database record (OpenAlex, Scholar) is not a page about the person; their papers come from OpenAlex.
    const seeds = [...new Set([person.recruitingUrl, person.url, person.labUrl].filter(Boolean).map(stripSlash))].filter(url => !isAggregator(url));
    const pages = [];
    const visited = new Set(seeds);
    const links = [];
    const shared = !custom && (sharedRecruiting.get(stripSlash(person.recruitingUrl))?.size ?? 0) > 1;
    // The catalog's own addresses for the PI (a recruiting page shared by several PIs is a listing, not theirs).
    const homeHosts = homeHostsFor(person.name, [person.url, person.labUrl, shared ? '' : person.recruitingUrl].filter(Boolean));
    for (const seed of seeds) {
      const kind = seed === stripSlash(person.recruitingUrl) ? 'recruiting' : seed === stripSlash(person.labUrl) ? 'lab' : 'profile';
      const page = await readFollowing(seed);
      if (page.error) { pages.push({ url: seed, kind, error: page.error }); continue; }
      const full = sectionsOf(page.html);
      // A page that lists many people (a lab directory, a program's faculty or recruiting list) is read only where it
      // names this person, so another lab's openings, rules or AI policy are never attributed to them.
      const own = !(shared && kind === 'recruiting') && aboutPerson(page.html, page.url, person.name, homeHosts);
      const sections = own ? full : personWindow(full, person.name);
      const roster = own ? null : rosterStatement(full, person.name, page.url.href);
      if (kind === 'recruiting' && !custom) {
        const program = programs.get(person.programId);
        const result = sections.length ? inspectRecruiting(sections, person.recruiting, program?.cycle) : null;
        observe(`faculty:${person.id}`, {
          kind: 'recruiting', id: person.id, label: `${person.name}: recruiting statement`, url: page.url.href,
          status: !sections.length || result.flag ? 'review' : 'ok',
          message: !sections.length ? `${person.name} is no longer named on this recruiting page. Confirm whether the opening still stands.`
            : roster ? `Listed on the program's recruiting roster (“${roster.text}”).` : result.flag || result.message,
          snippet: clip(roster?.listed ?? result?.snippets[0]),
        });
      }
      if (!own && !sections.length) { pages.push({ url: page.url.href, kind, notNamed: true, message: `${person.name} is not named on this page.` }); continue; }
      const extracted = extractPage(sections, page.url.href, own ? kind : 'listing');
      if (roster) extracted.recruiting.statements.unshift(roster);
      pages.push(extracted);
      if (!limits.follow) continue;
      // From a listing, only links that carry the person's name; from a department profile, their own website; from
      // their own site, its "join us" and "prospective students" pages.
      if (!own) links.push(...findPersonalLinks(page.html, page.url, person.name, 2, { strict: true }).map(link => ({ ...link, personal: true })));
      else if (isProfilePage(page.url) && !homeHosts.has(page.url.hostname)) links.push(...findPersonalLinks(page.html, page.url, person.name, 2).map(link => ({ ...link, personal: true })));
      else links.push(...findJoinLinks(page.html, page.url, 4));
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
      run.linksFollowed++;
      if (page.error) { pages.push({ url: link.url, kind: link.personal ? 'lab' : 'linked', error: page.error }); continue; }
      // A site the PI's profile links to as theirs becomes one of their hosts. Every followed page, including a
      // "join us" link, must still be theirs: a department's PhD page linked from a PI's page is read only where it
      // names them.
      if (link.personal && personalHost(page.url, person.name)) homeHosts.add(page.url.hostname);
      const own = aboutPerson(page.html, page.url, person.name, homeHosts);
      const sections = own ? sectionsOf(page.html) : personWindow(sectionsOf(page.html), person.name);
      if (!sections.length) { pages.push({ url: page.url.href, kind: link.personal ? 'lab' : 'linked', notNamed: true, message: `${person.name} is not named on this page.` }); continue; }
      pages.push(extractPage(sections, page.url.href, own ? (link.personal ? 'lab' : 'linked') : 'listing'));
      // The PI's own site, reached from a department profile, can lead one step further to its "join us" page; a
      // department profile reached from a listing leads on only to the PI's own site.
      if (link.personal && own) {
        const next = isProfilePage(page.url) && !homeHosts.has(page.url.hostname) ? findPersonalLinks(page.html, page.url, person.name, 2).map(item => ({ ...item, personal: true }))
          : findJoinLinks(page.html, page.url, 3).map(item => ({ ...item, personal: false }));
        for (const item of next) if (!visited.has(stripSlash(item.url))) queue.unshift(item);
      }
    }
    const store = custom ? customPi : pi;
    const read = pages.filter(page => !page.error);
    if (!read.length) {
      // A failed fetch never refreshes the verified date: keep the last successful record and note the attempt.
      store[person.id] = store[person.id]
        ? { ...store[person.id], lastAttemptAt: nowIso, lastAttempt: 'unreachable', pages: pages.map(page => ({ url: page.url, kind: page.kind, status: 'unreachable', message: page.error })) }
        : { checkedAt: null, lastAttemptAt: nowIso, lastAttempt: 'unreachable', pages: pages.map(page => ({ url: page.url, kind: page.kind, status: 'unreachable', message: page.error })) };
    } else {
      store[person.id] = { ...mergePages(pages, nowIso), lastAttemptAt: nowIso, lastAttempt: 'read' };
      run.piProfiles++;
    }
    if (!custom) run.facultyChecked++;
    emit({ done: progress.done + 1, message: person.name });
  }

  // ---- 4. Faculty directories → new leads scored against the profile ----
  const knownNames = new Set(data.faculty.map(person => normalizeName(person.name)));
  const knownUrls = new Set(data.faculty.flatMap(person => [person.url, person.labUrl].filter(Boolean).map(stripSlash)));
  const profiled = { ...(previous.profiled ?? {}) };
  const eligibleGre = new Set(['notAccepted', 'notRequired', 'optional']);
  function summarize(sections) {
    const scored = sections.filter(section => section.length > 60 && section.length < 900).map(section => {
      const { affinity } = themeAffinity(section);
      const score = Object.values(affinity).reduce((sum, value) => sum + value, 0) + (/\b(?:research|interests?|focus|work)\b/i.test(section) ? 0.5 : 0);
      return { section, score };
    }).filter(item => item.score > 0.4).sort((a, b) => b.score - a.score);
    return clip(scored.slice(0, 3).map(item => item.section).join(' '), 700);
  }
  async function profileLead(candidate, program) {
    const ageDays = profiled[candidate.url] ? (now - new Date(profiled[candidate.url].at)) / 86_400_000 : Infinity;
    if (ageDays < (mode === 'deep' ? 21 : 30)) { emit({ done: progress.done + 1 }); return null; }
    const page = await readPage(candidate.url);
    emit({ done: progress.done + 1, message: candidate.label });
    if (page.error) return null;
    run.profilesRead++;
    const sections = sectionsOf(page.html);
    const research = summarize(sections);
    const signal = recruitingSignal(sections);
    const title = academicTitle(sections);
    const keywords = Object.values(themeAffinity(research).matched ?? {}).flat().map(term => String(term).replace(/\*/g, '')).slice(0, 8);
    const fit = research ? computeFit({ themes: data.profile.themes, evidence: data.profile.evidence, faculty: { id: `lead:${candidate.url}`, research, keywords }, program }) : null;
    profiled[candidate.url] = { at: nowIso, score: fit?.score ?? 0 };
    if (!fit || !title || signal === 'closed' || fit.score < 55) return null;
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
    return {
      id: `lead:${program.id}:${candidate.url.replace(/^https:\/\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 80)}`,
      name: candidate.label, url: candidate.url, programId: program.id, title: clip(title, 140), research, keywords, recentWorks: [],
      recruitingSignal: signal || undefined, statements: detail.statements.slice(0, 3), score: fit.score,
      seenAt: previous.leads?.find(lead => lead.url === candidate.url)?.seenAt ?? nowIso, checkedAt: nowIso,
    };
  }
  async function scanDirectory(program, out) {
    const page = await readPage(program.directoryUrl);
    const school = schools.get(program.universityId);
    emit({ done: progress.done + 1, message: `${school?.name}: faculty directory` });
    if (page.error) {
      observe(`directory:${program.id}`, { kind: 'directory', id: program.id, label: `${school?.name}: faculty directory`, url: program.directoryUrl, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
      return;
    }
    run.directoriesChecked++;
    const found = [...inspectDirectory(page.html, page.url).values()]
      .filter(candidate => !knownNames.has(normalizeName(candidate.label)) && !knownUrls.has(stripSlash(candidate.url)));
    observe(`directory:${program.id}`, {
      kind: 'directory', id: program.id, label: `${school?.name}: faculty directory`, url: page.url.href, status: 'ok',
      message: `${found.length} listed ${found.length === 1 ? 'person is' : 'people are'} not yet in the tracker.`,
    });
    for (const candidate of found) out.push({ candidate, program });
  }

  // ---- 5. OpenAlex: recent papers with abstracts for catalog faculty ----
  const works = { ...(previous.works ?? {}) };
  const authors = { ...(previous.authors ?? {}) };
  const worksCheckedAt = { ...(previous.worksCheckedAt ?? {}) };
  const tokens = text => new Set(normalizeName(text ?? '').split(' ').filter(word => word.length > 2 && !['the', 'university', 'and', 'college', 'institute'].includes(word)));
  function sameSchool(a, b) {
    const left = tokens(a);
    const right = tokens(b);
    if (!left.size || !right.size) return false;
    return [...left].filter(word => right.has(word)).length / Math.min(left.size, right.size) >= 0.6;
  }
  let openAlexStopped = '';
  async function openAlex(path) {
    if (openAlexStopped) throw new Error(openAlexStopped);
    return perHost('api.openalex.org', async () => {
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
  const abstractFrom = index => {
    if (!index || typeof index !== 'object') return '';
    const positions = [];
    for (const [word, places] of Object.entries(index)) for (const place of places) positions[place] = word;
    return clip(positions.filter(Boolean).join(' '), 1_100);
  };
  async function refreshWorks(person) {
    const school = schools.get(programs.get(person.programId)?.universityId);
    try {
      let authorId = authors[person.id] ?? /openalex\.org\/(A\d+)/i.exec(person.url ?? '')?.[1];
      if (authorId) authors[person.id] = authorId;
      if (!authorId) {
        const result = await openAlex(`authors?search=${encodeURIComponent(person.name)}&per-page=8`);
        const match = (result.results ?? []).find(author => [...(author.last_known_institutions ?? []), ...(author.affiliations ?? []).map(item => item.institution)]
          .some(institution => sameSchool(institution?.display_name, school?.name)));
        if (!match) { worksCheckedAt[person.id] = nowIso; return; }
        authorId = match.id.replace('https://openalex.org/', '');
        authors[person.id] = authorId;
      }
      const since = `${now.getUTCFullYear() - 5}-01-01`;
      const result = await openAlex(`works?filter=author.id:${authorId},from_publication_date:${since}&sort=publication_date:desc&per-page=20&select=id,display_name,publication_year,publication_date,primary_location,doi,type,abstract_inverted_index,topics,cited_by_count`);
      const skip = new Set(['paratext', 'erratum', 'retraction', 'editorial', 'letter', 'peer-review', 'other', 'dataset']);
      const items = (result.results ?? []).filter(work => work.display_name && !skip.has(work.type) && work.display_name.split(/\s+/).length >= 4)
        .map(work => ({
          title: work.display_name.replace(/<[^>]+>/g, '').trim(), year: work.publication_year, date: work.publication_date || undefined,
          venue: work.primary_location?.source?.display_name || undefined,
          url: work.doi?.startsWith('https://') ? work.doi : work.id,
          abstract: abstractFrom(work.abstract_inverted_index) || undefined,
          topics: (work.topics ?? []).slice(0, 3).map(topic => topic.display_name).filter(Boolean),
          cited: Number.isFinite(work.cited_by_count) ? work.cited_by_count : undefined,
        }));
      const unique = [...new Map(items.map(work => [work.title.toLowerCase(), work])).values()].slice(0, 8);
      const before = new Set((works[person.id] ?? []).map(work => work.title.toLowerCase()));
      progress.found.papers += unique.filter(work => !before.has(work.title.toLowerCase()) && before.size).length;
      if (unique.length) works[person.id] = unique; else delete works[person.id];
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
  for (const item of candidates) perProgram.set(item.program.id, [...(perProgram.get(item.program.id) ?? []), item]);
  const rotation = Math.floor(now.getTime() / 86_400_000);
  const queue = [];
  for (const list of perProgram.values()) {
    const start = list.length ? rotation % list.length : 0;
    queue.push(...[...list.slice(start), ...list.slice(0, start)].slice(0, limits.leadsPerProgram));
  }
  const leadQueue = queue.slice(0, limits.profiles);
  let freshLeads = [];
  if (!cancelled() && leadQueue.length) {
    phase('leads', leadQueue.length);
    freshLeads = (await Promise.all(leadQueue.map(item => profileLead(item.candidate, item.program)))).filter(Boolean);
  }
  const keptLeads = (previous.leads ?? []).filter(lead => !knownNames.has(normalizeName(lead.name)) && !freshLeads.some(fresh => fresh.url === lead.url)
    && looksLikePersonName(lead.name) && academicTitle([lead.title ?? '']) && URL.canParse(lead.url) && !isSectionPath(new URL(lead.url).pathname)
    && (now - new Date(lead.seenAt)) / 86_400_000 < 90);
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
  for (const id of Object.keys(works)) if (!data.faculty.some(person => person.id === id)) delete works[id];
  for (const id of Object.keys(pi)) if (!data.faculty.some(person => person.id === id)) delete pi[id];

  // Carry forward checks that were not repeated so every source shows its latest known result.
  for (const [key, value] of Object.entries(previous.observations ?? {})) if (!observations[key] && value.status !== 'skipped') observations[key] = value;
  for (const [key, value] of Object.entries(observations)) if (value.status === 'skipped' && previous.observations?.[key]) observations[key] = previous.observations[key];
  run.cancelled = cancelled();
  run.durationMs = Date.now() - started;

  // ---- what changed since the previous refresh, for the summary and CHANGES.md ----
  const changes = { openings: [], closures: [], statementChanges: [], strictAi: [], newLeads: [], newPapers: [] };
  for (const person of people) {
    const after = recruitingFor(pi[person.id]?.recruiting?.statements ?? [], cycle);
    const before = recruitingFor(previous.pi?.[person.id]?.recruiting?.statements ?? [], cycle);
    if (pi[person.id]?.checkedAt !== nowIso) continue;
    if (after.state === 'current' && before.state !== 'current') changes.openings.push({ id: person.id, name: person.name, text: after.statement.text, url: after.statement.url });
    if (['closed', 'closedUndated'].includes(after.state) && !['closed', 'closedUndated'].includes(before.state)) changes.closures.push({ id: person.id, name: person.name, text: after.statement.text, url: after.statement.url });
    else if (previous.pi?.[person.id] && after.statement?.text && before.statement?.text && after.statement.text !== before.statement.text) {
      changes.statementChanges.push({ id: person.id, name: person.name, before: before.statement.text, after: after.statement.text, url: after.statement.url });
    }
    if (pi[person.id]?.ai?.level === 'strict' && previous.pi?.[person.id]?.ai?.level !== 'strict') changes.strictAi.push({ id: person.id, name: person.name });
  }
  for (const person of facultyInScope) {
    const before = new Set((previous.works?.[person.id] ?? []).map(work => work.title.toLowerCase()));
    if (!before.size) continue;
    for (const work of works[person.id] ?? []) if (!before.has(work.title.toLowerCase())) changes.newPapers.push({ id: person.id, name: person.name, title: work.title, year: work.year, url: work.url });
  }
  changes.newLeads = freshLeads.filter(lead => !(previous.leads ?? []).some(old => old.url === lead.url)).map(lead => ({ name: lead.name, programId: lead.programId, score: lead.score, url: lead.url }));
  progress.found.openings = changes.openings.length;
  progress.found.changes = changes.closures.length + changes.statementChanges.length;
  progress.found.papers = changes.newPapers.length;

  emit({ phase: 'saving', label: phases.saving, done: 0, total: 1, message: 'Writing live.json' }, true);
  // One person can sit under two programs (a CS and an iSchool listing): count people, not records.
  const nameOf = new Map(data.faculty.map(person => [person.id, normalizeName(person.name)]));
  const openingsNow = new Set(Object.entries(pi).filter(([, record]) => recruitingFor(record?.recruiting?.statements ?? [], cycle).state === 'current')
    .map(([id]) => nameOf.get(id) ?? id)).size;
  const live = {
    generatedAt: nowIso, run: { ...run, openingsForCycle: openingsNow }, changes, works, authors, worksCheckedAt, leads, observations, profiled,
    pi, programs: programAi, policies: policyResults,
  };
  await mkdir(liveDir, { recursive: true });
  await writeAtomic(new URL('live.json', liveDir), `${JSON.stringify(live, null, 1)}\n`);
  if (custom.length || previousCustom.pi) {
    await mkdir(new URL('private/', root), { recursive: true });
    await writeAtomic(new URL('private/live-custom.json', root), `${JSON.stringify({ generatedAt: nowIso, pi: customPi }, null, 1)}\n`);
  }

  const program = id => programs.get(id)?.name ?? id;
  const lines = [
    `# ${limits.label} ${nowIso.slice(0, 16).replace('T', ' ')} UTC${run.cancelled ? ' (cancelled early)' : ''}`, '',
    `Scope: ${scope === 'all' ? 'all universities' : `${facultyInScope.length} selected PI${facultyInScope.length === 1 ? '' : 's'}`} · intake ${cycle}.`,
    `Pages read: ${run.pagesRead}. Unreachable: ${run.failures}. Skipped by robots.txt: ${run.skippedByRobots}. Links followed: ${run.linksFollowed}.`,
    `Admissions pages checked: ${run.programsChecked}. PI records refreshed: ${run.piProfiles}. Directories scanned: ${run.directoriesChecked}. Profiles read: ${run.profilesRead}. Paper lists fetched from OpenAlex: ${run.worksRefreshed}; already current (checked within ${limits.worksMaxAgeDays} day${limits.worksMaxAgeDays === 1 ? '' : 's'}): ${run.worksCurrent}.`,
    `PIs with an explicit ${cycle} opening (on their own pages or a program’s recruiting roster): ${openingsNow}.`, '',
    '## New openings for this intake', ...(changes.openings.length ? changes.openings.map(item => `- ${item.name}: “${item.text}” (${item.url})`) : ['- None']), '',
    '## Closures', ...(changes.closures.length ? changes.closures.map(item => `- ${item.name}: “${item.text}” (${item.url})`) : ['- None']), '',
    '## Changed recruiting wording', ...(changes.statementChanges.length ? changes.statementChanges.map(item => `- ${item.name}: now “${item.after}” (${item.url})`) : ['- None']), '',
    '## Needs review', ...(Object.values(observations).filter(item => item.status === 'review').map(item => `- ${item.label}: ${item.message} (${item.url})`)), '',
    '## New faculty leads', ...(changes.newLeads.length ? changes.newLeads.map(lead => `- ${lead.name} (${program(lead.programId)}, fit ${lead.score}): ${lead.url}`) : ['- None']), '',
    '## New papers', ...(changes.newPapers.length ? changes.newPapers.slice(0, 40).map(item => `- ${item.name}: ${item.title} (${item.year})`) : ['- None']), '',
  ];
  const changesUrl = new URL('CHANGES.md', liveDir);
  // A refresh of selected PIs adds its notes above the last full refresh instead of replacing them.
  const earlier = scope === 'targets' ? await readFile(changesUrl, 'utf8').catch(() => '') : '';
  await writeAtomic(changesUrl, (earlier ? [...lines, '---', '', ...earlier.split('\n').slice(0, 600)] : lines).join('\n'));
  emit({ done: 1, total: 1, message: 'Done' }, true);
  return { live, changes, summary: { ...run, openingsForCycle: openingsNow, newOpenings: changes.openings.length, closures: changes.closures.length, newLeads: changes.newLeads.length, newPapers: changes.newPapers.length } };
}
