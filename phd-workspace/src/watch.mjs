import { hostingPlatforms } from './expectations.mjs';

const snapshotKey = 'source-monitor-v1';
const batchSize = 7;
const maxPageBytes = 650_000;
const openSignals = /\b(?:(?:currently |actively |now )?(?:recruiting|accepting|seeking)\b.{0,65}\b(?:ph\.?\s?d\.?|doctoral|graduate students)|(?:ph\.?\s?d\.?|doctoral)\s+(?:positions?|openings?|opportunit(?:y|ies))\b|looking for\b.{0,55}\b(?:ph\.?\s?d\.?|doctoral|graduate students))/gi;
const closedSignals = /\b(?:(?:not|no longer)\s+(?:currently\s+)?(?:recruiting|accepting|seeking)\b.{0,65}\b(?:ph\.?\s?d\.?|doctoral|graduate students)|no\s+(?:open\s+)?(?:ph\.?\s?d\.?|doctoral)\s+(?:positions?|openings?)|(?:position|application|recruitment)s?\s+(?:is |are |has |have )?(?:now )?closed)\b/gi;
const generalSignals = /\b(?:(?:prospective|interested)\s+(?:ph\.?\s?d\.?|doctoral|graduate)\s+students|(?:ph\.?\s?d\.?|doctoral)\s+applicants\s+(?:should|may|can)\s+(?:contact|apply))/gi;
const greTerm = /\b(?:gre|graduate record examination)\b/gi;
const nonAcceptedGre = /\b(?:not\s+(?:\w+\s+){0,2}(?:accept(?:ed|ing)?|consider(?:ed|ing)?|review(?:ed|ing)?|use[ds]?)|(?:neither|nor)\s+(?:required|accepted|considered)|do(?:es)?\s+not\s+(?:accept|consider|review|use)|will\s+not\s+(?:accept|consider|review|use)|cannot\s+(?:submit|be\s+(?:accepted|considered))|should\s+not\s+(?:be\s+)?submit(?:ted)?)\b/i;
const nonRequiredGre = /\b(?:not\s+(?:\w+\s+){0,2}requir(?:ed|e|ement)|no\s+longer\s+requir(?:e|ed)|no\s+(?:gre\s+)?requirement|waived\s+for\s+all|test[- ]optional|optional)\b/i;
const requiredGre = /\b(?:required|require(?:s|ment)?|must\s+(?:be\s+)?submit(?:ted)?|mandatory)\b/i;
const noGreExam = new Set(['notAccepted', 'notRequired', 'optional']);
const entities = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', shy: '' };
const sameInstitution = (a, b) => a === b || (a.endsWith('.edu') && b.endsWith('.edu') && a.split('.').slice(-2).join('.') === b.split('.').slice(-2).join('.'));
// Personal and lab sites often forward to the platform that hosts them; those redirects stay readable.
const sameSite = (a, b) => sameInstitution(a, b) || a.replace(/^www\./, '') === b.replace(/^www\./, '')
  || (!a.endsWith('.edu') && hostingPlatforms.test(b));

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (encoded, entity) => {
    if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? encoded;
    const hex = entity[1].toLowerCase() === 'x';
    const value = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ' ';
  });
}

export function plainText(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/[\t\r\n ]+/g, ' ').trim();
}

function filterMarkup(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|template|svg|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
}

export function bodySections(html, preferMain) {
  const main = preferMain && /<main\b[^>]*>([\s\S]*?)<\/main\s*>/i.exec(html)?.[1];
  const body = main || html;
  return body
    .replace(/<(nav|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .split(/<\/(?:p|li|div|tr|dt|dd|h[1-6]|section|article)\s*>|<br\s*\/?\s*>/i)
    .map(plainText)
    .filter(Boolean)
    .flatMap(block => block.split(/(?<=[!?]|[^A-Z.]{2}\.)\s+(?=[A-Z])/));
}

function normalizeSignal(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}'-]+/gu, ' ').trim();
}

function sourceSnippets(sections, pattern) {
  const found = [];
  for (const section of sections) {
    for (const match of section.matchAll(pattern)) {
      const begin = Math.max(0, match.index - 120);
      const end = Math.min(section.length, match.index + match[0].length + 160);
      found.push(section.slice(begin, end).trim());
      if (found.length >= 30) return found;
    }
  }
  return found;
}

function classifyGre(section) {
  const signals = new Set();
  if (section.endsWith('?') || /\b(?:in lieu of|in place of|as a substitute for)\s+(?:the\s+)?(?:gre|graduate record examination)\b/i.test(section)) return signals;
  for (const match of [...section.matchAll(greTerm)].slice(0, 10)) {
    const after = section.slice(match.index + match[0].length, match.index + match[0].length + 75);
    if (/^\s+(?:\w+\s+)?subject\b/i.test(after)) continue;
    const context = section.slice(Math.max(0, match.index - 48), match.index + match[0].length) + after;
    if (/\bminimum\s+(?:gpa\/)?gre\b/i.test(context)) continue;
    if (nonAcceptedGre.test(context) || nonRequiredGre.test(context)) signals.add('noRequired');
    else if (requiredGre.test(context)) signals.add('required');
  }
  return signals;
}

export function inspectGre(sections, expected) {
  const snippets = sourceSnippets(sections, greTerm).filter(section => classifyGre(section).size);
  const states = new Set(snippets.flatMap(section => [...classifyGre(section)]));
  const contradictory = states.size > 1;
  const mismatch = states.has('required') && noGreExam.has(expected) ||
    states.has('noRequired') && expected === 'required';
  return {
    snippets,
    flag: contradictory ? 'The page contains conflicting GRE wording. Confirm the policy for this specific doctoral route.'
      : mismatch ? 'The GRE wording may conflict with the catalog. Confirm the policy for this specific doctoral route.' : '',
    message: snippets.length ? 'GRE-related wording was found on the official source.' : 'Source reached. The monitor could not isolate a clear GRE policy.',
  };
}

/** Classify recruiting language on a page: closed wins over open, open over a general invitation. */
export function recruitingSignal(sections) {
  if (sourceSnippets(sections, closedSignals).length) return 'closed';
  if (sourceSnippets(sections.map(withoutClosedSignals), openSignals).length) return 'open';
  return sourceSnippets(sections, generalSignals).length ? 'general' : '';
}

function withoutClosedSignals(section) {
  return section.replace(closedSignals, ' ');
}

export function inspectRecruiting(sections, expected, expectedCycle) {
  const closedSnippets = sourceSnippets(sections, closedSignals);
  const openSnippets = sourceSnippets(sections.map(withoutClosedSignals), openSignals);
  const generalSnippets = sourceSnippets(sections, generalSignals);
  // Intake language is relevant only when it is close to an opening or closure.
  const cycle = /\b(?:fall|spring|autumn|summer|winter)\s+20\d{2}\b/gi;
  const openingCycles = new Set(openSnippets.flatMap(section =>
    [...section.matchAll(cycle)].map(match => normalizeSignal(match[0]).replace('autumn', 'fall'))));
  const contradictsOpen = expected === 'confirmed' && closedSnippets.length > 0;
  const newOpening = expected === 'unknown' && openSnippets.length > 0 && openingCycles.size > 0;
  const changedCycle = expected === 'confirmed' && expectedCycle && openingCycles.size > 0
    && !openingCycles.has(normalizeSignal(expectedCycle).replace('autumn', 'fall'));
  return {
    snippets: [...closedSnippets, ...openSnippets, ...generalSnippets].slice(0, 30),
    flag: contradictsOpen ? 'The source contains closed or unavailable recruiting language. Confirm the specific intake and route.'
      : newOpening || changedCycle ? 'The source mentions a possible cycle-specific opening. Confirm the faculty member, route, and intake.' : '',
    message: closedSnippets.length || openSnippets.length || generalSnippets.length
      ? 'Recruitment-related wording was found. Check the source for cycle and route details.'
      : 'Source reached. The monitor found no clear recruiting statement.',
  };
}

function parseOfficialUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(url.hostname)) return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

export async function readLimitedText(body, limit, allowPartial = false) {
  if (!body) return '';
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return chunks.join('') + decoder.decode();
      if (received + value.byteLength > limit) {
        await reader.cancel().catch(() => {});
        if (!allowPartial) return null;
        const remaining = limit - received;
        if (remaining > 0) chunks.push(decoder.decode(value.subarray(0, remaining), { stream: true }));
        return chunks.join('') + decoder.decode();
      }
      received += value.byteLength;
      chunks.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.releaseLock();
  }
}

export async function fetchOfficial(rawUrl, fetchPage, options = {}) {
  const original = parseOfficialUrl(rawUrl);
  if (!original) throw new Error('The catalog URL is invalid.');
  const signal = options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs ?? 9_000)]) : AbortSignal.timeout(options.timeoutMs ?? 9_000);
  let url = original;
  for (let hop = 0; hop <= 2; hop++) {
    const response = await fetchPage(url.href, {
      signal,
      redirect: 'manual',
      headers: { accept: 'text/html, application/xhtml+xml, text/plain;q=0.8', 'user-agent': 'PhDWorkspaceSourceMonitor/1.0' },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      await response.body?.cancel().catch(() => {});
      if (!location || hop === 2) throw new Error('Source returned unresolved redirects.');
      let resolved;
      try {
        resolved = parseOfficialUrl(new URL(location, url).href);
      } catch {
        throw new Error('Source redirect is invalid.');
      }
      if (!resolved || !sameSite(original.hostname, resolved.hostname)) {
        throw new Error('Source redirected to a different organization. Review its official link.');
      }
      url = resolved;
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new Error(`Source returned HTTP ${response.status}.`);
    }
    const type = response.headers.get('content-type');
    if (type && !/^(?:text\/(?:html|plain)|application\/xhtml\+xml)\b/i.test(type)) {
      await response.body?.cancel().catch(() => {});
      throw new Error('Source content is unavailable as readable text.');
    }
    const html = await readLimitedText(response.body, options.maxBytes ?? maxPageBytes, true);
    if (!html?.trim() || /<title[^>]*>[^<]*(?:Just a moment|Access Denied|Request Rejected|Enable JavaScript)/i.test(html)) {
      throw new Error('Source did not return readable page content.');
    }
    return { url, html: filterMarkup(html) };
  }
  throw new Error('Source returned unresolved redirects.');
}

export function asCanonicalUrl(value) {
  const url = parseOfficialUrl(value);
  if (!url) return '';
  url.search = '';
  return url.href.replace(/\/$/, '');
}

// Navigation and page words that pass the capitalized-words test but never appear in a person's name. Real surnames
// that double as page words (Hall, Dean, Press, More, Read) are deliberately absent.
const notNameWords = new RegExp(`\\b(?:${[
  'Faculty', 'Staff', 'Directory', 'Research', 'Researchers?', 'Students?', 'Admissions?', 'Contact', 'Alumni', 'Sciences?',
  'Departments?', 'Professors?', 'Schools?', 'Learn', 'View', 'Programs?', 'Programme', 'Ph\\.?D', 'Doctoral', 'Masters?',
  'Degrees?', 'Graduate', 'Undergraduate', 'Postdocs?', 'Postdoctoral', 'Events?', 'Archives?', 'News', 'Newsletter',
  'Seminars?', 'Colloqui(?:um|a)', 'Lectures?', 'Talks', 'Calendar', 'Courses?', 'Curriculum', 'Cent(?:er|re)s?', 'Institutes?',
  'Labs?', 'Laborator(?:y|ies)', 'Groups?', 'About', 'Home', 'Overview', 'Resources?', 'Apply', 'Application', 'Giving',
  'Donate', 'Support', 'Jobs?', 'Careers?', 'Positions', 'Opportunities', 'Openings', 'Publications', 'Projects?',
  'Initiatives?', 'Partners', 'Offices?', 'Services', 'Polic(?:y|ies)', 'Handbook', 'Requirements', 'Funding',
  'Fellowships?', 'Fellows', 'Awards?', 'Prospective', 'Current', 'Leadership', 'Committees?', 'Council', 'Board',
  'Affiliates?', 'Affiliated', 'Emerit(?:us|i|a)', 'Adjunct', 'Visiting', 'Scholars', 'Instructors', 'Lecturers', 'Members',
  'Team', 'People', 'Profiles?', 'Biography', 'Privacy', 'Accessibility', 'Login', 'Search', 'Maps?', 'Directions', 'Stories',
  'Spotlights?', 'Highlights', 'Diversity', 'Inclusion', 'Equity', 'Community', 'Engineering', 'Statistics', 'Mathematics',
  'Computing', 'Studies', 'University', 'College', 'Campus', 'Online', 'Information', 'Forms', 'FAQs?', 'Blog', 'Podcasts?',
  'Videos?', 'Media', 'Magazine', 'Reports?', 'Annual', 'Strategic', 'Mission', 'History', 'Welcome', 'Message', 'Meet',
  'Our', 'The', 'Of', 'And', 'For', 'With', 'Visit', 'Visitors', 'Schedule', 'Teaching', 'Learning', 'Health', 'Medicine',
  'Data', 'Public', 'Analytics', 'Computational', 'Network', 'Consortium',
  // Research areas listed as links on department pages ("Human Computer Interaction", "Artificial Intelligence").
  'Human', 'Computer', 'Interaction', 'Artificial', 'Intelligence', 'Machine', 'Vision', 'Language', 'Processing',
  'Systems', 'Networks', 'Security', 'Theory', 'Robotics', 'Graphics', 'Algorithms', 'Economics', 'Sociology',
  'Psychology', 'Biology', 'Physics', 'Chemistry', 'Informatics', 'Biostatistics', 'Epidemiology', 'Neuroscience',
  'Visualization', 'Optimization', 'Inference', 'Methodology', 'Management', 'Humanities', 'Ethics', 'Fairness',
  'Cognitive', 'Quantum', 'Genomics', 'Bioinformatics', 'Linguistics', 'Philosophy',
].join('|')})\\b`);
const nameParticles = new Set(['de', 'del', 'della', 'der', 'den', 'da', 'di', 'du', 'la', 'le', 'van', 'von', 'bin', 'al', 'el']);

// True when a link label reads as a person's name: 2-5 words, first and last capitalized, no page or navigation words.
export function looksLikePersonName(label) {
  const words = String(label ?? '').trim().split(/\s+/);
  if (words.length < 2 || words.length > 5 || notNameWords.test(label)) return false;
  const capitalized = word => /^\p{Lu}[\p{L}.'’‐-―-]*$/u.test(word);
  if (!capitalized(words[0]) || !capitalized(words.at(-1))) return false;
  if (!words.every(word => capitalized(word) || nameParticles.has(word))) return false;
  // Acronyms ("CPH", "AI") mark units and pages, unless the whole label is set in capitals.
  const acronym = word => /^\p{Lu}{2,}$/u.test(word);
  return !words.some(acronym) || words.every(word => !/\p{Ll}/u.test(word));
}

const isRankLine = section => section.length <= 100 && !/^\d/.test(section) && !/[.!?]\s*$/.test(section)
  && /\b(?:Professor|Scientist)\b/.test(section);

// The short line on a profile page that states an academic rank, such as "Associate Professor of Statistics". A page
// with four or more distinct rank lines lists several people (a research area or directory), so it has no single title.
export function academicTitle(sections) {
  const ranks = [...new Set(sections.filter(isRankLine))];
  return ranks.length && ranks.length < 4 ? ranks[0] : '';
}

const profileSegment = /\/(?:people|faculty|directory|staff|bio|person|team|profiles?|members|our-people)(?:\/|\?|$)/i;
const sectionSegment = /\/(?:research|programs?|events?|news|academics?|admissions?|courses?|about|areas?|topics?|themes?|centers?|institutes?|initiatives?|seminars?|resources?|degrees?|graduate|undergraduate|phd|masters?|projects?|publications?|groups?|labs?)(?:\/|$)/i;

// True for site sections (research areas, programs, events) that are not a person's profile.
export function isSectionPath(pathname) {
  return sectionSegment.test(pathname) && !profileSegment.test(pathname);
}

export function inspectDirectory(html, pageUrl) {
  const candidates = new Map();
  const htmlLinks = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi;
  for (const match of html.matchAll(htmlLinks)) {
    const rawUrl = decodeEntities(match[1] || match[2] || match[3] || '');
    if (!rawUrl || rawUrl.startsWith('#')) continue;
    let destination;
    try {
      destination = parseOfficialUrl(new URL(rawUrl, pageUrl).href);
    } catch {
      continue;
    }
    if (!destination || !sameInstitution(pageUrl.hostname, destination.hostname)) continue;
    const label = plainText(match[4]).replace(/\s+(?:profile|bio)\s*$/i, '').replace(/^dr\.\s+/i, '');
    if (!looksLikePersonName(label) || isSectionPath(destination.pathname)) continue;
    const href = asCanonicalUrl(destination.href);
    const profilePath = profileSegment.test(destination.pathname);
    const lastName = normalizeSignal(label.split(' ').at(-1)).replace(/[^a-z]/g, '');
    const slug = destination.pathname.toLowerCase().replace(/[^a-z]/g, '');
    if (!(profilePath || lastName.length >= 3 && slug.includes(lastName)) || href === asCanonicalUrl(pageUrl.href)) continue;
    candidates.set(href, { label, url: href });
    if (candidates.size >= 160) break;
  }
  return candidates;
}

async function digest(values) {
  const normalized = [...new Set(values.map(normalizeSignal))].sort().join('\n');
  if (!normalized) return '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function catalogSources(catalog) {
  const names = new Map(catalog.ranking.universities.map(school => [school.id, school.name]));
  const admissions = catalog.programs.map(program => ({
    key: `program:${program.id}`, id: program.id, kind: 'program', label: `${names.get(program.universityId)} · ${program.name}`,
    url: program.greEvidenceUrl || program.url, expected: program.gre, reviewedAt: program.checkedAt,
  }));
  const recruiting = [...catalog.faculty].sort((a, b) => Number(b.recruiting === 'confirmed') - Number(a.recruiting === 'confirmed')).map(faculty => ({
    key: `faculty:${faculty.id}`, id: faculty.id, kind: 'faculty', label: faculty.name, url: faculty.recruitingUrl,
    expected: faculty.recruiting, reviewedAt: faculty.checkedAt, cycle: faculty.recruitingEvidence?.match(/\b(?:fall|spring|autumn|summer|winter)\s+20\d{2}\b/i)?.[0],
  }));
  const directories = catalog.programs.filter(program => program.directoryUrl).map(program => ({
    key: `directory:${program.id}`, id: program.id, kind: 'directory', label: `${names.get(program.universityId)} · ${program.department}`,
    url: program.directoryUrl, reviewedAt: program.checkedAt,
  }));
  const byUrl = new Map();
  for (let index = 0; index < Math.max(admissions.length, recruiting.length, directories.length); index++) {
    for (const source of [admissions[index], recruiting[index], directories[index]]) {
      if (!source?.url) continue;
      if (!byUrl.has(source.url)) byUrl.set(source.url, []);
      byUrl.get(source.url).push(source);
    }
  }
  return [...byUrl.entries()].map(([url, sources]) => ({ url, sources }));
}

function sourceVersion(source) {
  return [source.url, source.reviewedAt, source.expected, source.cycle].join('|');
}

function nextDirectory(source, previous, candidates, catalogUrls, checkedAt) {
  const knownUrls = new Set(candidates.keys());
  if (!knownUrls.size) {
    return {
      ...previous, checkedAt,
      status: 'unreachable',
      message: 'The official directory was reached, but no individual faculty links could be read.',
      leads: [],
    };
  }
  const previousUrls = previous.urls ?? [];
  const newUrls = previousUrls.length ? [...knownUrls].filter(url => !previousUrls.includes(url)) : [];
  const leads = newUrls.filter(url => !catalogUrls.has(url)).slice(0, 14).map(url => ({
    id: `directory:${source.id}:${url}`,
    ...candidates.get(url),
    message: `Newly observed profile on ${source.label}. Review research fit, admissions route, and recruiting status.`,
  }));
  return {
    ...previous, urls: [...knownUrls], checkedAt, status: newUrls.length ? 'review' : 'ok',
    message: newUrls.length ? 'New faculty profile links appeared in the official directory.' : 'Official faculty directory checked.',
    leads,
  };
}

async function monitorPage(task, current, catalogUrls, checkedAt, fetchPage) {
  let page;
  let failure;
  try {
    page = await fetchOfficial(task.url, fetchPage);
  } catch (error) {
    failure = /^Source |^The catalog URL/.test(error?.message ?? '') ? error.message : 'Could not read the source page on this check.';
  }
  const greSections = page && task.sources.some(source => source.kind === 'program') ? bodySections(page.html, true) : [];
  const recruitingSections = page && task.sources.some(source => source.kind === 'faculty') ? bodySections(page.html, false) : [];
  const directory = page && task.sources.some(source => source.kind === 'directory') ? inspectDirectory(page.html, page.url) : null;
  return Promise.all(task.sources.map(async source => {
    const version = sourceVersion(source);
    const old = current[source.key];
    const previous = old?.version === version ? old : { version };
    const base = { ...previous, id: source.id, label: source.label, url: source.url, checkedAt };
    if (failure) return [source.key, { ...base, status: previous.review ? 'review' : 'unreachable', message: previous.review || failure, leads: [] }];
    if (source.kind === 'directory') return [source.key, nextDirectory(source, base, directory, catalogUrls, checkedAt)];
    const result = source.kind === 'program' ? inspectGre(greSections, source.expected) : inspectRecruiting(recruitingSections, source.expected, source.cycle);
    const fingerprint = await digest(result.snippets);
    const changed = previous.fingerprint && previous.fingerprint !== fingerprint;
    const finding = source.kind === 'program' ? 'Text around the GRE policy changed or disappeared. Review the policy for this route.'
      : 'Text around the recruiting statement changed or disappeared. Review the cycle and route.';
    const review = previous.review || result.flag || (changed ? finding : '');
    return [source.key, {
      ...base, fingerprint: previous.fingerprint || fingerprint,
      review, status: review ? 'review' : 'ok', message: review || result.message,
    }];
  }));
}

async function readSnapshot(namespace) {
  const stored = await namespace.get(snapshotKey, { type: 'json' });
  return stored && typeof stored === 'object' ? stored : { lastRun: null, sources: {}, discoveries: [] };
}

export async function monitorStatus(namespace, aiConfigured) {
  const snapshot = namespace ? await readSnapshot(namespace) : { lastRun: null, sources: {}, discoveries: [] };
  const checks = Object.fromEntries(Object.entries(snapshot.sources ?? {}).map(([key, value]) => {
    const { id, label, url, status, message, checkedAt } = value;
    return [key, { id, label, url, status, message, checkedAt }];
  }));
  return {
    configured: Boolean(namespace),
    aiConfigured,
    lastRun: snapshot.lastRun,
    cadence: 'Hourly rotation',
    checks,
    discoveries: snapshot.discoveries ?? [],
  };
}

/**
 * Checks the pages that were checked longest ago and stores the results, once at the end unless `onPage` asks for more.
 * @param {object} [options]
 * @param {number} [options.pages] how many pages to check
 * @param {number} [options.together] how many of them at the same time
 * @param {AbortSignal} [options.stop] ends the sweep. Pages finished before are stored, the others stay as they were.
 * @param {(sources: number, save: () => Promise<void>) => unknown} [options.onPage] called after each page
 */
export async function runSweep(catalog, namespace, now = Date.now(), fetchPage = fetch, { pages = batchSize, together = 3, stop, onPage } = {}) {
  if (!namespace) return;
  const current = await readSnapshot(namespace);
  const checkedAt = new Date(now).toISOString();
  if (current.lastRun && current.lastRun >= checkedAt) return;
  const tasks = catalogSources(catalog);
  const versions = new Map(tasks.flatMap(task => task.sources.map(source => [source.key, sourceVersion(source)])));
  const sources = Object.fromEntries(Object.entries(current.sources ?? {}).filter(([key, item]) => item.version === versions.get(key)));
  const oldest = task => Math.min(...task.sources.map(source => Date.parse(sources[source.key]?.checkedAt) || 0));
  const schedule = tasks.sort((a, b) => oldest(a) - oldest(b)).slice(0, pages);
  const catalogUrls = new Set(catalog.faculty.map(faculty => asCanonicalUrl(faculty.url)));
  const additions = [];
  const save = async () => {
    const discoveries = [...new Map([...additions, ...(current.discoveries ?? [])].map(item => [item.id, item])).values()].slice(0, 60);
    await namespace.put(snapshotKey, JSON.stringify({ lastRun: checkedAt, sources, discoveries }));
  };
  let checked = 0;
  const waiting = schedule.values();
  await Promise.all(Array.from({ length: Math.min(together, schedule.length) }, async () => {
    for (const task of waiting) {
      const results = await monitorPage(task, sources, catalogUrls, checkedAt, fetchPage);
      if (stop?.aborted) return;
      for (const [key, record] of results) {
        const { leads = [], ...persisted } = record;
        additions.push(...leads);
        sources[key] = persisted;
      }
      checked += results.length;
      await onPage?.(results.length, save);
    }
  }));
  if (checked) await save();
}
