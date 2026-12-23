import { inspectGreRule } from './admissions.mjs';
import {
  aboutPerson, homeHostsFor, hostingPlatforms, namesPerson, placedElsewhere, plainWords, recruitingDetail, recruitingFor, recruitingLabel, rosterStatement,
} from './expectations.mjs';

const snapshotKey = 'source-monitor-v1';
const batchSize = 7;
const maxPageBytes = 650_000;
// Raised when the reading rules change, so a stored result of older rules is not taken for a change on the page.
const readingRules = 2;
const entities = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', zwnj: '', zwj: '',
  ndash: '–', mdash: '—', minus: '−', rsquo: '’', lsquo: '‘', sbquo: '‚', rdquo: '”', ldquo: '“', bdquo: '„', laquo: '«', raquo: '»', lsaquo: '‹',
  rsaquo: '›', prime: '′', Prime: '″', hellip: '…', middot: '·', bull: '•', times: '×', plusmn: '±', le: '≤', ge: '≥', deg: '°', rarr: '→', larr: '←',
  copy: '©', reg: '®', trade: '™', sect: '§', dagger: '†', Dagger: '‡', frac12: '½', epsilon: 'ε', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']',
  lpar: '(', rpar: ')', vert: '|', num: '#', colon: ':', semi: ';', comma: ',', period: '.', excl: '!', quest: '?', commat: '@', percnt: '%', dollar: '$',
  sol: '/', ast: '*', plus: '+', equals: '=', lowbar: '_', tab: ' ', newline: ' ', szlig: 'ß', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ',
  lstrok: 'ł', Lstrok: 'Ł', dstrok: 'đ', imath: 'ı', inodot: 'ı',
};
// &eacute;, &Uuml;, &scaron;: a letter with its accent.
const accents = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327', caron: '\u030c', ring: '\u030a', breve: '\u0306' };
// Codes 128 to 159 come from Windows. Browsers show &#146; as an apostrophe.
const windowsCodes = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const sameInstitution = (a, b) => a === b || (a.endsWith('.edu') && b.endsWith('.edu') && a.split('.').slice(-2).join('.') === b.split('.').slice(-2).join('.'));
// Personal and lab sites often forward to the platform that hosts them; those redirects stay readable.
const sameSite = (a, b) => sameInstitution(a, b) || a.replace(/^www\./, '') === b.replace(/^www\./, '')
  || (!a.endsWith('.edu') && hostingPlatforms.test(b));

function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (encoded, entity) => {
    if (!entity.startsWith('#')) {
      const [, letter, accent] = /^([a-z])(acute|grave|circ|uml|tilde|cedil|caron|ring|breve)$/i.exec(entity) ?? [];
      return entities[entity] ?? (letter ? `${letter}${accents[accent.toLowerCase()]}`.normalize('NFC') : entities[entity.toLowerCase()] ?? encoded);
    }
    const hex = entity[1].toLowerCase() === 'x';
    const value = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    if (value >= 0x80 && value <= 0x9f) return windowsCodes[value - 0x80];
    // A soft hyphen or a zero-width character splits words that read as one.
    if (value === 0xad || (value >= 0x200b && value <= 0x200d) || value === 0xfeff) return '';
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ' ';
  });
}

export function plainText(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/[\u00ad\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}

/** The page without scripts and styles, and without crossed-out text: "<s>Not recruiting</s>" is no longer true. */
export function filterMarkup(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|template|svg|noscript|strike|del|s)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/gi, '');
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

/** The sections of a page, from its <main> part when that part carries the content. */
export function sectionsOf(html) {
  const main = bodySections(html, true);
  return main.length >= 6 ? main : bodySections(html, false);
}

function normalizeSignal(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}'-]+/gu, ' ').trim();
}

/** The part of a shared page that is about one person: the sections naming them and up to three that follow each. */
export function sectionsAbout(sections, names, others = []) {
  const last = String([names].flat()[0] ?? '').replace(/,.*$/, '').trim().split(/\s+/).at(-1);
  const titled = new RegExp(`\\b(?:Dr|Prof|Professor)\\.? ${last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  // "Chen" alone can be anyone on a list of professors, so the full name counts first.
  const inFull = section => namesPerson(section, names, { full: true });
  const mentions = sections.some(inFull) ? section => inFull(section) || titled.test(section) : section => namesPerson(section, names);
  const found = new Set();
  sections.forEach((section, index) => {
    if (!mentions(section)) return;
    found.add(section);
    for (const next of sections.slice(index + 1, index + 4)) {
      if (!mentions(next) && (looksLikePersonName(next) || others.some(other => namesPerson(next, other, { full: true })))) break;
      found.add(next);
    }
  });
  return [...found];
}

/**
 * Read one page for one person. A page that lists many people counts only where it names this one, so another lab's
 * notice is never taken for theirs.
 * @param {string} html
 * @param {URL} url
 * @param {object} person
 * @param {string|string[]} person.names what they are called
 * @param {boolean} [person.shared] the catalog uses this page for several people
 * @param {boolean} [person.theirs] the catalog names this page as the person's own lab page
 * @param {Set<string>} [person.homeHosts] sites that are theirs: hosts, or a lab's folder on a shared host
 * @param {string[]} [person.others] other people the tracker knows
 */
export function readPersonPage(html, url, { names, shared = false, theirs = false, homeHosts = new Set(), others = [] }) {
  const all = sectionsOf(html);
  const own = !shared && (theirs || aboutPerson(html, url, names, homeHosts));
  // Hardly any words and no links: the page builds its content in the browser. A tiny page that states an opening counts.
  const thin = all.join(' ').split(' ').length < 25 && (html.match(/<a\b/gi) ?? []).length < 3 && !recruitingDetail(all).statements.length;
  return { own, thin, sections: own ? all : sectionsAbout(all, names, others), roster: own ? null : rosterStatement(all, names, url.href) };
}

const statusWords = { confirmed: 'has a confirmed opening', general: 'has a general invitation', closed: 'has them as not recruiting', unknown: 'has no verified status' };

/** Compare what a PI's recruiting page says with the catalog's status: the quote, and what needs a look. */
export function inspectOpening(statements, { name = 'This person', named = true, expected = 'unknown', cycle = 'Fall 2027', movedTo = '', elsewhere = null } = {}) {
  if (movedTo) return { state: 'moved', text: '', flag: '', message: `${name} works at ${movedTo} now. Openings on their pages are not for this program.` };
  if (elsewhere) return { state: 'moved', text: elsewhere.text, url: elsewhere.url, flag: `The page places ${name} at ${elsewhere.school}. Confirm that they still advise here.`, message: '' };
  if (!named) {
    const gone = ['confirmed', 'general'].includes(expected);
    return { state: 'none', text: '', flag: gone ? `${name} is no longer named on this recruiting page. Confirm whether the opening still stands.` : '', message: `${name} is not named on this page.` };
  }
  const found = recruitingFor(statements, cycle);
  const { state, statement } = found;
  const text = statement?.listed ?? statement?.text ?? '';
  const says = state === 'current' ? (found.limited ? 'general' : 'confirmed') : ['closed', 'closedUndated'].includes(state) ? 'closed' : ['undated', 'general'].includes(state) ? 'general' : '';
  const message = statement?.roster && says === 'confirmed' ? `Listed on the program’s recruiting roster (“${statement.text}”).`
    : says ? `The page says: ${recruitingLabel(found).toLowerCase()}.` : 'Source reached. It has no statement about openings for this intake.';
  const known = `The tracker ${statusWords[expected] ?? statusWords.unknown}.`;
  const flag = says === expected ? ''
    : says === 'closed' ? `The page says they are not recruiting for ${cycle}. ${known}`
      : says === 'confirmed' ? `The page states an opening for ${cycle}. ${known}`
        : expected === 'confirmed' ? `The page no longer states an opening for ${cycle}. ${known}`
          : expected === 'closed' && says ? `The page no longer says they are not recruiting. ${known}` : '';
  return { state, text, url: statement?.url ?? '', flag, message };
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
        const next = new URL(location, url);
        // A redirect to the insecure address of a page is followed to its secure one.
        if (next.protocol === 'http:' && !next.port) next.protocol = 'https:';
        resolved = parseOfficialUrl(next.href);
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
    const raw = await readLimitedText(response.body, options.maxBytes ?? maxPageBytes, true);
    const html = filterMarkup(raw ?? '');
    // Some sites answer an automated reader with a browser check: a page with a script and no words.
    if (!plainText(html) || /<title[^>]*>[^<]*(?:Just a moment|Checking (?:your )?(?:connection|browser)|Access Denied|Request Rejected|Enable JavaScript)/i.test(raw)) {
      throw new Error('Source did not return readable page content.');
    }
    return { url, html };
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
  // Menu entries of university sites ("Ways To Give", "Qualifying Exams", "Tenure Track").
  'Academic', 'Academies', 'Acceptable', 'Achievements?', 'Administrative', 'Ambassadors?', 'Appointments?', 'Benefits', 'Bulletin', 'Cabinet',
  'Campaign', 'Candidacy', 'Capstone', 'Change', 'Chart', 'Club', 'Connected', 'Contacts', 'Corporate', 'Courtesy', 'Credit', 'Dates', 'Design', 'Dispatch',
  'Education', 'Email', 'Emergency', 'Endowed', 'Engagement', 'Equal', 'Ethical', 'Exams?', 'Excellence', 'Expectations', 'Experience', 'Explore',
  'Expression', 'Footprint', 'Foundations', 'Frequently', 'Get', 'Give', 'Global', 'Guide', 'Guidelines', 'Idea', 'Implementation', 'Industry',
  'Integrity', 'International', 'Involved', 'Issues', 'Legacy', 'Legal', 'Memoriam', 'Military', 'Monitoring', 'Networking', 'Next', 'Notice', 'Now', 'Options',
  'Organizations?', 'Outreach', 'Participation', 'Partnerships?', 'Past', 'Phonebook', 'Plan', 'Professional', 'Progress', 'Proposal', 'Qualifying',
  'Questions', 'Recruit(?:ing|ment)?', 'Registration', 'Requirement', 'Room', 'Safety', 'Send', 'Series', 'Society', 'Software', 'Speaker', 'Sponsors?',
  'Standing', 'Affairs', 'Instructions', 'Mentions', 'Verification', 'Statements?', 'Study', 'Tech', 'Tenure', 'Thesis', 'Track', 'Trademark', 'Tutor', 'Virtual', 'Website', 'Weekly',
  'Alphabetically', 'Chapter', 'Dissertation', 'Funds', 'League', 'Prize', 'Recipients',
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

// Posts without PhD students of their own: teaching posts, and people whose home is another university.
const OTHER_POSTS = /\b(?:adjunct|affiliate|visiting|instructional|(?<!distinguished )teaching)\s+(?:(?:assistant|associate|full|research)\s+)*(?:professor|scientist)\b|\bprofessor\s+of\s+(?:(?:the\s+)?practice|teaching)\b/gi;

// The short line on a profile page that states the rank of someone who can advise a PhD, such as "Associate Professor of
// Statistics". It is empty for people who have retired or only teach. A page with four or more distinct rank lines lists
// several people (a research area or directory), so it has no single title.
export function academicTitle(sections) {
  const ranks = [...new Set(sections.filter(isRankLine))];
  if (ranks.length >= 4 || ranks.some(rank => /\bemerit(?:us|a|i|ae)\b/i.test(rank))) return '';
  const rank = ranks.find(line => isRankLine(line.replace(OTHER_POSTS, ''))) ?? '';
  return rank.replace(/^\W*(?:title\(s\)|titles?|position|rank|cv)\W+/i, '').replace(/\S+@\S+/g, '').replace(/\s+(?=[,;])/g, '').replace(/[\s,;:|–-]+$/, '');
}

const profileSegment = /\/(?:people|faculty|directory|staff|bio|person|team|profiles?|members|our-people)(?:\/|\?|$)/i;
const sectionSegment = /\/(?:research|programs?|events?|news|academics?|admissions?|courses?|about|areas?|topics?|themes?|centers?|institutes?|initiatives?|seminars?|resources?|degrees?|graduate|undergraduate|phd|masters?|projects?|publications?|groups?|labs?)(?:\/|$)/i;

// True for site sections (research areas, programs, events) that are not a person's profile.
export function isSectionPath(pathname) {
  return sectionSegment.test(pathname) && !profileSegment.test(pathname);
}

/** The name on a directory link: "Acar, Umut" reads "Umut Acar", and titles, degrees, pronouns and "profile" are not part of it. */
export function directoryName(text) {
  const label = String(text ?? '').replace(/\s*\((?:(?:she|her|hers|he|him|his|they|them|theirs)\b[\s/,]*)+\)/i, '').replace(/\s+(?:profile|bio)\s*$/i, '').replace(/^(?:view|visit|see)\s+(?=\p{Lu})/iu, '').replace(/^(?:dr|prof(?:essor)?)\.?\s+(?=\p{Lu})/iu, '')
    .replace(/,?\s+(?:(?:Ph|Sc|Ed|Psy|Pharm|Eng)\.?\s?D|M\.?D|J\.?D|Dr\.?P\.?H|M\.?P\.?H|M\.?H\.?S|M\.?B\.?A|M\.?P\.?P|M\.?S\.?W|[MB]\.?Sc?|[MB]\.?A|[MD]\.?Phil|M\.?Eng|M\.?Ed|R\.?N|Jr|Sr|II|III|IV)\b\.?(?=\s*(?:,|$))/g, '').replace(/[\s,]+$/, '').trim();
  const [, last, first] = /^([^,]{2,40}),\s+([^,]{2,40})$/.exec(label) ?? [];
  return last ? `${first} ${last}` : label;
}

// The lines of a piece of a page, and the pieces between any two tags: a name can fill a line, a part of one, or two parts
// ("Ada" and "Example" in tags of their own).
const lines = html => html.split(/<\/?(?:div|p|h[1-6]|li|dt|dd|td|tr|br|img|figure|section|article|ul|table)\b[^>]*>/i).map(plainText).filter(Boolean);
const pieces = html => html.split(/<[^>]*>/).map(plainText).filter(Boolean);
const pairs = html => pieces(html).map((piece, at, all) => /\s/.test(piece) || /\s/.test(all[at + 1] ?? ' ') ? '' : `${piece} ${all[at + 1]}`).filter(Boolean);
// What a photo link says about itself: "Headshot of Ada Example", "Ada Example's profile".
const CAPTION = /^(?:(?:head ?shot|photo(?:graph)?|portrait|picture|image|profile (?:photo|picture|image))\s+(?:of\s+|for\s+)?)|(?:['’]s)?\s+(?:head ?shot|photo(?:graph)?|portrait|picture|image|screen ?shot|profile|bio|web ?(?:page|site))\b.*$|['’]s$|[.,;:\s]+$/giu;
const captions = html => [...html.matchAll(/\s(?:aria-label|title|alt)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(item => plainText(item[1] ?? item[2]).replace(CAPTION, ''));
const unnamedLink = /^(?:(?:view|read|see|learn|full|visit)\s+)?(?:more|profile|bio(?:graphy)?|website|web ?site|homepage|page|details|faculty page|learn more|read more)?\W*$/i;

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
    const address = `${destination.pathname}${destination.search}`.toLowerCase();
    const slug = address.replace(/[^a-z]/g, '');
    const inSlug = name => { const last = plainWords(name).split(' ').at(-1); return last.length >= 3 && slug.includes(last); };
    // A name written near the link must fit its address: "/~jsmith", "/smith-jane" and "/smithjane" are Jane Smith's, "/ada-cheng" is not Bo Chen's.
    const fits = name => {
      const [first, ...others] = plainWords(name).split(' ');
      const last = others.at(-1) ?? '';
      return inSlug(name) && (slug.includes(first[0] + last) || address.split(last).slice(1).some(after => !/^[a-z]/.test(after) || after.startsWith(first[0])));
    };
    // Whose page a link opens is told best by the text of the link, which can hold a photo, a name and a title. A photo
    // alone says it in its caption. A "View profile" link leaves only the name written just before it.
    const text = plainText(match[4]);
    const ways = [
      () => [text, ...lines(match[4]), ...pieces(match[4])].map(directoryName).find(looksLikePersonName),
      () => captions(match[0]).map(directoryName).find(name => looksLikePersonName(name) && inSlug(name)),
      () => {
        if (!unnamedLink.test(text)) return '';
        const before = html.slice(Math.max(0, match.index - 4_000), match.index);
        const named = name => looksLikePersonName(name) && fits(name);
        return lines(before).map(directoryName).findLast(named) ?? pieces(before).map(directoryName).findLast(named) ?? pairs(before).findLast(named);
      },
    ];
    let label = '';
    const guess = ways.findIndex(way => { label = way(); return label; });
    if (!label || isSectionPath(destination.pathname)) continue;
    // "/profile/?lname=Berg" and "/?people=alex-berg" keep the part that says whose page it is.
    const href = destination.search && plainWords(destination.search).includes(plainWords(label).split(' ').at(-1)) ? destination.href : asCanonicalUrl(destination.href);
    const profilePath = profileSegment.test(destination.pathname);
    if (!(profilePath || inSlug(label)) || href === asCanonicalUrl(pageUrl.href)) continue;
    // A page is often linked twice, from the photo and from the name.
    if (!(candidates.get(href)?.guess <= guess)) candidates.set(href, { label, url: href, guess });
    if (candidates.size >= 400) break;
  }
  return new Map([...candidates].map(([href, { label, url }]) => [href, { label, url }]));
}

async function digest(values) {
  const normalized = [...new Set(values.map(normalizeSignal))].sort().join('\n');
  if (!normalized) return '';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The person a profile page is about: `label`, unless the page never names them and its heading is another person's name,
 * or `label` is short for the heading ("E. C. Example" for "Ellen C. Example").
 */
export function nameOnPage(html, label) {
  const say = text => ` ${plainWords(text)} `;
  const headings = [...html.matchAll(/<(h1|title)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].flatMap(match => plainText(match[2]).split(/\s+[|–—-]\s+|\s*\|\s*/));
  const heading = headings.map(directoryName).find(looksLikePersonName);
  if (!heading) return label;
  const [initial, ...rest] = plainWords(label).split(' ');
  const shortened = initial.length === 1 && say(heading).startsWith(` ${initial}`) && say(heading).endsWith(` ${rest.at(-1)} `);
  return !shortened && say(plainText(filterMarkup(html))).includes(say(label)) ? label : heading;
}

/** How the catalog describes a person's pages: their names, whether several people share the recruiting page, their own sites. */
export function personOf(faculty, shared = false) {
  const names = [faculty.name, ...(faculty.aliases ?? [])];
  return {
    names, shared, theirs: !shared && faculty.recruitingUrl !== undefined && faculty.recruitingUrl === faculty.labUrl,
    homeHosts: homeHostsFor(names, [faculty.url, faculty.labUrl, shared ? '' : faculty.recruitingUrl].filter(Boolean), faculty.labUrl),
  };
}

export function catalogSources(catalog) {
  const names = new Map(catalog.ranking.universities.map(school => [school.id, school.name]));
  const schools = new Map(catalog.ranking.universities.map(school => [school.id, school]));
  const schoolsOf = new Map(catalog.programs.map(program => [program.id, [program.universityId, ...(program.jointWith ?? [])].map(id => schools.get(id)).filter(Boolean)]));
  const admissions = catalog.programs.map(program => ({
    key: `program:${program.id}`, id: program.id, kind: 'program', label: `${names.get(program.universityId)} · ${program.name}`,
    url: program.greEvidenceUrl || program.url, expected: program.gre, reviewedAt: program.checkedAt, program,
  }));
  const everyone = [...new Set(catalog.faculty.map(faculty => faculty.name))];
  const people = new Map();
  for (const { recruitingUrl, name } of catalog.faculty) people.set(recruitingUrl, (people.get(recruitingUrl) ?? new Set()).add(name));
  const recruiting = [...catalog.faculty].sort((a, b) => Number(b.recruiting === 'confirmed') - Number(a.recruiting === 'confirmed')).map(faculty => ({
    key: `faculty:${faculty.id}`, id: faculty.id, kind: 'faculty', label: faculty.name, url: faculty.recruitingUrl,
    expected: faculty.recruiting, movedTo: faculty.movedTo, reviewedAt: faculty.checkedAt, schools: schoolsOf.get(faculty.programId), cycle: faculty.recruitingEvidence?.match(/\b(?:fall|spring|autumn|summer|winter)\s+20\d{2}\b/i)?.[0],
    person: { ...personOf(faculty, people.get(faculty.recruitingUrl).size > 1), others: everyone.filter(name => name !== faculty.name) },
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
  return [readingRules, source.url, source.reviewedAt, source.expected, source.cycle].join('|');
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
  const sections = page && task.sources.some(source => source.kind === 'program') ? sectionsOf(page.html) : [];
  const directory = page && task.sources.some(source => source.kind === 'directory') ? inspectDirectory(page.html, page.url) : null;
  return Promise.all(task.sources.map(async source => {
    const version = sourceVersion(source);
    const old = current[source.key];
    const previous = old?.version === version ? old : { version };
    const base = { ...previous, id: source.id, label: source.label, url: source.url, checkedAt };
    if (failure) return [source.key, { ...base, status: previous.review ? 'review' : 'unreachable', message: previous.review || failure, leads: [] }];
    if (source.kind === 'directory') return [source.key, nextDirectory(source, base, directory, catalogUrls, checkedAt)];
    let result;
    if (source.kind === 'program') result = inspectGreRule(sections, source.program, source.program.cycle);
    else {
      const read = readPersonPage(page.html, page.url, source.person);
      if (read.thin) return [source.key, { ...base, status: previous.review ? 'review' : 'unreachable', message: previous.review || 'The page shows its text only in a browser. Open it to check.', leads: [] }];
      const statements = [read.roster, ...recruitingDetail(read.sections, page.url.href).statements].filter(Boolean);
      const elsewhere = read.own && source.schools?.length ? placedElsewhere(read.sections, { names: source.person.names, schools: source.schools }) : null;
      result = inspectOpening(statements, {
        name: source.label, named: read.own || read.sections.length > 0, expected: source.expected, cycle: source.cycle, movedTo: source.movedTo, elsewhere,
      });
    }
    const fingerprint = await digest([result.text].filter(Boolean));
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
