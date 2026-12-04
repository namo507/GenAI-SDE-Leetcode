// Scheduled research scraper for the PI & Program Tracker.
// Reads the official GRE, recruiting and faculty-directory pages named in the catalog, pulls recent papers from OpenAlex,
// scores newly listed faculty against the candidate profile, and writes data/live/live.json plus data/live/CHANGES.md.
// It never changes the curated catalog: anything it finds is a lead or a review flag for a person to confirm.
//
//   node phd-workspace/scripts/scrape.mjs            full run (used by .github/workflows/phd-refresh.yml)
//   node phd-workspace/scripts/scrape.mjs --quick    small sample for local testing
//   node phd-workspace/scripts/scrape.mjs --no-works skip OpenAlex
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import {
  academicTitle, bodySections, fetchOfficial, inspectDirectory, inspectGre, inspectRecruiting, isSectionPath, looksLikePersonName,
  recruitingSignal,
} from '../src/watch.mjs';
import { computeFit, themeAffinity } from '../src/fit.mjs';

const args = new Set(process.argv.slice(2));
const quick = args.has('--quick');
const root = new URL('../', import.meta.url);
const liveDir = new URL('data/live/', root);
const agent = 'PhDWorkspaceSourceMonitor/1.0 (+scheduled academic research check)';
const limits = {
  pages: quick ? 24 : 420, // official pages per run, including faculty profiles
  profiles: quick ? 4 : 60, // new faculty profile pages read per run
  works: quick ? 4 : 40, // faculty whose OpenAlex works are refreshed per run
  leads: 60, // leads kept in live.json
  hostGapMs: 1_100, // pause between requests to the same host
  concurrency: 6,
  worksMaxAgeDays: 7,
  profileMaxAgeDays: 30,
};

const readJson = async (url, fallback) => {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
};
const data = Object.fromEntries(await Promise.all(['ranking', 'programs', 'faculty', 'profile']
  .map(async name => [name, await readJson(new URL(`data/${name}.json`, root), null)])));
if (!data.ranking || !data.programs || !data.faculty || !data.profile) throw new Error('Catalog files are missing.');
const previous = await readJson(new URL('live.json', liveDir), {});
const now = new Date();
const nowIso = now.toISOString();
const started = Date.now();
const schools = new Map(data.ranking.universities.map(school => [school.id, school]));
const programs = new Map(data.programs.map(program => [program.id, program]));
const run = { pagesRead: 0, failures: 0, skippedByRobots: 0, programsChecked: 0, facultyChecked: 0, directoriesChecked: 0, profilesRead: 0, worksRefreshed: 0 };

// ---- polite fetching: robots.txt, one request at a time per host, bounded global concurrency and page budget ----
const robots = new Map();
const hostQueues = new Map();
let budget = limits.pages;
let active = 0;
const waiting = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function slot(task) {
  if (active >= limits.concurrency) await new Promise(resolve => waiting.push(resolve));
  active++;
  try { return await task(); } finally { active--; waiting.shift()?.(); }
}

function perHost(host, task) {
  const previousTask = hostQueues.get(host) ?? Promise.resolve();
  const next = previousTask.catch(() => {}).then(async () => {
    try { return await task(); } finally { await sleep(limits.hostGapMs); }
  });
  hostQueues.set(host, next);
  return next;
}

async function allowedByRobots(url) {
  if (!robots.has(url.host)) {
    robots.set(url.host, (async () => {
      try {
        const response = await fetch(`https://${url.host}/robots.txt`, { headers: { 'user-agent': agent }, signal: AbortSignal.timeout(6_000) });
        if (!response.ok) return [];
        const text = (await response.text()).slice(0, 200_000);
        const rules = [];
        let applies = false;
        let sawRule = false;
        for (const raw of text.split(/\r?\n/)) {
          const line = raw.replace(/#.*/, '').trim();
          const [field, ...rest] = line.split(':');
          const value = rest.join(':').trim();
          if (/^user-agent$/i.test(field)) {
            if (sawRule) { applies = false; sawRule = false; }
            applies = applies || value === '*';
          } else if (/^disallow$/i.test(field)) {
            sawRule = true;
            if (applies && value) rules.push(value.replace(/\*.*$/, ''));
          } else if (/^allow$/i.test(field)) sawRule = true;
        }
        return rules;
      } catch { return []; }
    })());
  }
  const rules = await robots.get(url.host);
  return !rules.some(rule => rule && url.pathname.startsWith(rule));
}

const pageCache = new Map();
function readPage(rawUrl) {
  if (pageCache.has(rawUrl)) return pageCache.get(rawUrl);
  const promise = (async () => {
    let url;
    try { url = new URL(rawUrl); } catch { return { error: 'The catalog URL is invalid.' }; }
    if (budget <= 0) return { error: 'Skipped: this run reached its page budget.', skipped: true };
    if (!(await allowedByRobots(url))) { run.skippedByRobots++; return { error: 'Skipped: the site’s robots.txt disallows automated reading of this page.', skipped: true }; }
    budget--;
    return perHost(url.host, () => slot(async () => {
      try {
        const { html, url: finalUrl } = await fetchOfficial(url.href, (target, init) => fetch(target, { ...init, headers: { ...init.headers, 'user-agent': agent } }));
        run.pagesRead++;
        return { html, url: finalUrl };
      } catch (error) {
        run.failures++;
        return { error: error instanceof Error ? error.message : 'The page could not be read.' };
      }
    }));
  })();
  pageCache.set(rawUrl, promise);
  return promise;
}

const observations = {};
const clip = (text, max = 280) => (text && text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text || '');
function observe(key, record) {
  observations[key] = { key, checkedAt: nowIso, ...record };
}

// ---- 1. GRE policy pages ----
async function checkProgram(program) {
  const school = schools.get(program.universityId);
  const label = `${school?.name ?? program.universityId}: ${program.name}`;
  if (!program.greEvidenceUrl) return;
  const page = await readPage(program.greEvidenceUrl);
  if (page.error) {
    observe(`program:${program.id}`, { kind: 'gre', id: program.id, label, url: program.greEvidenceUrl, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
    return;
  }
  run.programsChecked++;
  const result = inspectGre(bodySections(page.html, true), program.gre);
  observe(`program:${program.id}`, {
    kind: 'gre', id: program.id, label, url: page.url.href, status: result.flag ? 'review' : 'ok',
    message: result.flag || result.message, snippet: clip(result.snippets[0]),
  });
}

// ---- 2. Recruiting statements ----
const sharedRecruiting = new Map();
// A page is shared when it lists several different people (one person can hold two catalog routes on the same page).
for (const person of data.faculty) sharedRecruiting.set(person.recruitingUrl, (sharedRecruiting.get(person.recruitingUrl) ?? new Set()).add(person.name));
const surname = name => name.replace(/,.*$/, '').trim().split(/\s+/).at(-1);

async function checkFaculty(person) {
  const program = programs.get(person.programId);
  const label = `${person.name}: recruiting statement`;
  const page = await readPage(person.recruitingUrl);
  if (page.error) {
    observe(`faculty:${person.id}`, { kind: 'recruiting', id: person.id, label, url: person.recruitingUrl, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
    return;
  }
  run.facultyChecked++;
  let sections = bodySections(page.html, true);
  if ((sharedRecruiting.get(person.recruitingUrl)?.size ?? 0) > 1) {
    const last = surname(person.name);
    const mentions = sections.filter(section => section.includes(last));
    if (!mentions.length) {
      observe(`faculty:${person.id}`, {
        kind: 'recruiting', id: person.id, label, url: page.url.href, status: 'review',
        message: `${person.name} no longer appears on the shared recruiting page. Confirm whether the opening still stands.`,
      });
      return;
    }
    sections = mentions;
  }
  const result = inspectRecruiting(sections, person.recruiting, program?.cycle);
  observe(`faculty:${person.id}`, {
    kind: 'recruiting', id: person.id, label, url: page.url.href, status: result.flag ? 'review' : 'ok',
    message: result.flag || result.message, snippet: clip(result.snippets[0]),
  });
}

// ---- 3. Faculty directories -> new leads scored against the profile ----
const normalizeName = name => name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const knownNames = new Set(data.faculty.map(person => normalizeName(person.name)));
const knownUrls = new Set(data.faculty.flatMap(person => [person.url, person.labUrl].filter(Boolean).map(url => url.replace(/\/$/, ''))));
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
  if (ageDays < limits.profileMaxAgeDays) return null;
  const page = await readPage(candidate.url);
  if (page.error) return null;
  run.profilesRead++;
  const sections = bodySections(page.html, true);
  const research = summarize(sections);
  const signal = recruitingSignal(sections);
  // A lead must be a person with an academic rank on their own page, not a program, event or news page.
  const title = academicTitle(sections);
  const keywords = Object.values(themeAffinity(research).matched ?? {}).flat().map(term => String(term).replace(/\*/g, '')).slice(0, 8);
  const fit = research ? computeFit({ themes: data.profile.themes, evidence: data.profile.evidence, faculty: { id: `lead:${candidate.url}`, research, keywords }, program }) : null;
  profiled[candidate.url] = { at: nowIso, score: fit?.score ?? 0 };
  if (!fit || !title || signal === 'closed' || fit.score < 55) return null;
  return {
    id: `lead:${program.id}:${candidate.url.replace(/^https:\/\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 80)}`,
    name: candidate.label, url: candidate.url, programId: program.id, title: clip(title, 140), research, keywords,
    recentWorks: [], recruitingSignal: signal || undefined, score: fit.score, seenAt: previous.leads?.find(lead => lead.url === candidate.url)?.seenAt ?? nowIso,
  };
}

async function scanDirectory(program, candidatesOut) {
  const page = await readPage(program.directoryUrl);
  const school = schools.get(program.universityId);
  if (page.error) {
    observe(`directory:${program.id}`, { kind: 'directory', id: program.id, label: `${school?.name}: faculty directory`, url: program.directoryUrl, status: page.skipped ? 'skipped' : 'unreachable', message: page.error });
    return;
  }
  run.directoriesChecked++;
  const found = [...inspectDirectory(page.html, page.url).values()]
    .filter(candidate => !knownNames.has(normalizeName(candidate.label)) && !knownUrls.has(candidate.url.replace(/\/$/, '')));
  observe(`directory:${program.id}`, {
    kind: 'directory', id: program.id, label: `${school?.name}: faculty directory`, url: page.url.href, status: 'ok',
    message: `${found.length} listed ${found.length === 1 ? 'person is' : 'people are'} not yet in the tracker.`,
  });
  for (const candidate of found) candidatesOut.push({ candidate, program });
}

// ---- 4. OpenAlex recent works for catalog faculty ----
const works = { ...(previous.works ?? {}) };
const authors = { ...(previous.authors ?? {}) };
const worksCheckedAt = { ...(previous.worksCheckedAt ?? {}) };
const tokens = text => new Set(normalizeName(text ?? '').split(' ').filter(word => word.length > 2 && !['the', 'university', 'and', 'college', 'institute'].includes(word)));
function sameSchool(a, b) {
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size || !right.size) return false;
  const shared = [...left].filter(word => right.has(word)).length;
  return shared / Math.min(left.size, right.size) >= 0.6;
}

async function openAlex(path) {
  return perHost('api.openalex.org', async () => {
    const response = await fetch(`https://api.openalex.org/${path}`, { headers: { 'user-agent': agent, accept: 'application/json' }, signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`OpenAlex returned HTTP ${response.status}`);
    return response.json();
  });
}

async function refreshWorks(person) {
  const school = schools.get(programs.get(person.programId)?.universityId);
  try {
    let authorId = authors[person.id];
    if (!authorId) {
      const result = await openAlex(`authors?search=${encodeURIComponent(person.name)}&per-page=8`);
      const match = (result.results ?? []).find(author => [...(author.last_known_institutions ?? []), ...(author.affiliations ?? []).map(item => item.institution)]
        .some(institution => sameSchool(institution?.display_name, school?.name)));
      if (!match) { worksCheckedAt[person.id] = nowIso; return; }
      authorId = match.id.replace('https://openalex.org/', '');
      authors[person.id] = authorId;
    }
    const since = `${now.getUTCFullYear() - 3}-01-01`;
    const result = await openAlex(`works?filter=author.id:${authorId},from_publication_date:${since}&sort=publication_date:desc&per-page=12&select=id,display_name,publication_year,primary_location,doi,type`);
    const skip = new Set(['paratext', 'erratum', 'retraction', 'editorial', 'letter', 'peer-review', 'other']);
    const items = (result.results ?? []).filter(work => work.display_name && !skip.has(work.type) && work.display_name.split(/\s+/).length >= 4)
      .map(work => ({
        title: work.display_name.replace(/<[^>]+>/g, '').trim(), year: work.publication_year,
        venue: work.primary_location?.source?.display_name || undefined,
        url: work.doi?.startsWith('https://') ? work.doi : work.id,
      }));
    const unique = [...new Map(items.map(work => [work.title.toLowerCase(), work])).values()].slice(0, 5);
    if (unique.length) works[person.id] = unique; else delete works[person.id];
    worksCheckedAt[person.id] = nowIso;
    run.worksRefreshed++;
  } catch {
    run.failures++;
  }
}

// ---- run ----
const byUrgency = (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
const openPrograms = data.programs.filter(program => eligibleGre.has(program.gre)).sort(byUrgency);
const programTasks = (quick ? openPrograms.slice(0, 4) : data.programs).map(checkProgram);
const facultyTasks = (quick ? data.faculty.slice(0, 4) : data.faculty).map(checkFaculty);
const candidates = [];
const directoryPrograms = [...new Map(openPrograms.filter(program => program.directoryUrl).map(program => [program.directoryUrl, program])).values()];
const directoryTasks = (quick ? directoryPrograms.slice(0, 2) : directoryPrograms).map(program => scanDirectory(program, candidates));
await Promise.all([...programTasks, ...facultyTasks, ...directoryTasks]);

// Read a few new profiles per program per run, rotating through directories over successive days.
const perProgram = new Map();
const queue = [];
const rotation = Math.floor(now.getTime() / 86_400_000);
for (const item of candidates) {
  const list = perProgram.get(item.program.id) ?? [];
  list.push(item);
  perProgram.set(item.program.id, list);
}
for (const list of perProgram.values()) {
  const start = list.length ? rotation % list.length : 0;
  queue.push(...[...list.slice(start), ...list.slice(0, start)].slice(0, 3));
}
const leadResults = await Promise.all(queue.slice(0, limits.profiles).map(item => profileLead(item.candidate, item.program)));
const freshLeads = leadResults.filter(Boolean);
// Saved leads pass the same person and rank checks, so entries saved under looser rules drop out.
const keptLeads = (previous.leads ?? []).filter(lead => !knownNames.has(normalizeName(lead.name)) && !freshLeads.some(fresh => fresh.url === lead.url)
  && looksLikePersonName(lead.name) && academicTitle([lead.title ?? '']) && URL.canParse(lead.url) && !isSectionPath(new URL(lead.url).pathname)
  && (now - new Date(lead.seenAt)) / 86_400_000 < 90);
const leads = [...freshLeads, ...keptLeads].sort((a, b) => (b.recruitingSignal === 'open') - (a.recruitingSignal === 'open') || b.score - a.score).slice(0, limits.leads);

if (!args.has('--no-works')) {
  const due = data.faculty.filter(person => !worksCheckedAt[person.id] || (now - new Date(worksCheckedAt[person.id])) / 86_400_000 >= limits.worksMaxAgeDays)
    .sort((a, b) => (worksCheckedAt[a.id] ?? '').localeCompare(worksCheckedAt[b.id] ?? ''));
  for (const person of due.slice(0, limits.works)) await refreshWorks(person);
}
for (const id of Object.keys(works)) if (!data.faculty.some(person => person.id === id)) delete works[id];

// Carry forward checks that were not repeated this run so the page shows the latest known result for every source.
for (const [key, value] of Object.entries(previous.observations ?? {})) if (!observations[key] && value.status !== 'skipped') observations[key] = value;
for (const [key, value] of Object.entries(observations)) if (value.status === 'skipped' && previous.observations?.[key]) observations[key] = previous.observations[key];
run.durationMs = Date.now() - started;

const live = { generatedAt: nowIso, run, works, authors, worksCheckedAt, leads, observations, profiled };
await mkdir(liveDir, { recursive: true });
await writeFile(new URL('live.json', liveDir), `${JSON.stringify(live, null, 1)}\n`);

// Human-readable change log for the commit and the Monitoring page.
const changed = Object.values(observations).filter(item => item.checkedAt === nowIso && previous.observations?.[item.key] && previous.observations[item.key].status !== item.status);
const newLeads = freshLeads.filter(lead => !(previous.leads ?? []).some(old => old.url === lead.url));
const lines = [
  `# Scraper run ${nowIso.slice(0, 16).replace('T', ' ')} UTC`, '',
  `Pages read: ${run.pagesRead}. Unreachable: ${run.failures}. Skipped by robots.txt: ${run.skippedByRobots}.`,
  `GRE pages checked: ${run.programsChecked}. Recruiting pages checked: ${run.facultyChecked}. Directories scanned: ${run.directoriesChecked}. Profiles read: ${run.profilesRead}. OpenAlex refreshes: ${run.worksRefreshed}.`, '',
  '## Needs review', ...(Object.values(observations).filter(item => item.status === 'review').map(item => `- ${item.label}: ${item.message} (${item.url})`)), '',
  '## Status changes since the last run', ...(changed.length ? changed.map(item => `- ${item.label}: ${previous.observations[item.key].status} -> ${item.status}`) : ['- None']), '',
  '## New faculty leads', ...(newLeads.length ? newLeads.map(lead => `- ${lead.name} (${programs.get(lead.programId)?.name}, fit ${lead.score}${lead.recruitingSignal ? `, ${lead.recruitingSignal}` : ''}): ${lead.url}`) : ['- None']), '',
];
await writeFile(new URL('CHANGES.md', liveDir), lines.join('\n'));
console.log(`Scrape finished in ${Math.round(run.durationMs / 1000)}s: ${run.pagesRead} pages, ${run.failures} failures, ${leads.length} leads, ${Object.keys(works).length} faculty with recent works.`);
