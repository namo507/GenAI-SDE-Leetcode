// What a program's own admissions pages say about the GRE, the application deadline and paused admissions.
// Pure functions used by the refresh (scripts/scraper.mjs). Each finding keeps the sentence it came from. A page often
// covers several degrees, so every sentence is read for the degree it is about before it counts for a PhD.

const clip = (text, max = 300) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
};
const around = (text, at, max = 300) => (text.length <= max || at < max - 120 ? clip(text, max) : `…${clip(text.slice(text.indexOf(' ', at - 120) + 1), max - 1)}`);
const plain = text => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

const PHD = /\b(?:ph\.?\s?d\b|doctora(?:l|te)\b|doctor of philosophy\b)/i;
const OTHER_DEGREE = /\b(?:m\.?\s?s\.?c?|m\.?\s?eng|m\.?\s?ed|m\.?\s?a\.?s?|mcs|mba|m\.?p\.?h|ll\.?m|lgo|sc\.?m|bsds|msds)\b(?=[\s.,;:)/-]|$)|\bmaster(?:['’]?s)?\b|\bundergraduate|\bcertificate\b|\bpost-?bac/i;
const OTHER_PROGRAMS = /\b(?:other|some|certain|most|many|several)\s+(?:[\w-]+\s+){0,3}(?:programs?|departments?|schools?)\b|\bprograms may\b/i;

/** The names a program goes by in a list of departments: "Computer Science" for "PhD in Computer Science". */
function programNames(program) {
  const names = [program?.name, program?.department].filter(Boolean)
    .map(name => plain(name).replace(/^(?:ph ?d|doctoral|doctor of philosophy|doctorate)\s+(?:program\s+)?(?:in\s+)?/, '').replace(/^(?:the\s+)?(?:department|school|division|graduate field) of /, '').trim());
  return [...new Set(names)].filter(name => name.length > 3);
}

const intakeYear = cycle => Number(/20\d{2}/.exec(cycle ?? '')?.[0]) || 2027;

// ---------- GRE ----------

const GRE = /\b(?:GREs?|Graduate Record Exam(?:ination)?s?)\b/;
const NOT_ACCEPTED = new RegExp([
  String.raw`\bnot\s+(?:be\s+|currently\s+)?(?:required\s*,?\s*(?:or|nor|and)\s+)?(?:be\s+)?(?:accepted|considered|reviewed|used|evaluated|included)\b`,
  String.raw`\bnot\s+(?:be\s+|currently\s+)*(?:requiring\s+or\s+)?(?:accepting|considering|reviewing|using|evaluating)\b`,
  String.raw`\b(?:do|does|will|did)(?:\s+not|n['’]t)\s+(?:require\s*,?\s*(?:(?:or|nor|and)\s+)?)?(?:accept|consider|review|use|look at|evaluate)\b`,
  String.raw`\bno longer\s+(?:require[sd]?\s*,?\s*(?:or|nor|and)\s+)?(?:accept(?:s|ed)?|consider(?:s|ed)?|use[sd]?|review(?:s|ed)?|included)\b`,
  String.raw`\bnor\s+(?:are they |is it |do we |does it )?(?:accept(?:s|ed)?|consider(?:s|ed)?|reviewed|used)\b`,
  String.raw`\bnor\s+(?:will|are|is|can|do|does)\s+(?:they|it|we|scores)\s+(?:be\s+)?(?:accept|consider|review|us|evaluat)\w*`,
  String.raw`\b(?:do not|don['’]t|should not|must not)\s+(?:submit|send|report|upload)\s+(?:any\s+|your\s+|the\s+)?GRE\b`,
].join('|'), 'i');
const NOT_REQUIRED = /\b(?:not|no longer|nor|neither)\b[^.;]{0,60}\brequir(?:e[sd]?|ing|ement)\b|n['’]t\s+(?:be\s+)?requir(?:e|ed)\b|(?<!(?:not|n['’]t) (?:be )?)\bwaived\b|\bwithout (?:a |the )?GRE\b|\bno GRE\b|\b(?:drop(?:ped)?|eliminated|removed) the GRE\b/i;
const OPTIONAL = /\boptional\b|\b(?:have|has|with) the option\b|(?<!\b(?:not|nor|neither)\b[^.;]{0,30})\b(?:recommended|encouraged)\b|\b(?:may|can|welcome to|choose to|wish to|free to)\b[^.;]{0,40}\b(?:submit|include|send|provide|report)\b|\b(?:will|may) be (?:considered|reviewed)\b|\bif (?:they are )?(?:submitted|provided)\b|\bvoluntarily\b/i;
const REQUIRED = /\brequired\b|\brequires?\b|\bmust (?:be )?(?:submit|take|provide|send|include)|\bmandatory\b/i;
const CONDITIONAL = /\b(?:if|when|whether|only if|unless)\b[^.;]{0,40}\b(?:GRE|required|waived)\b|\bmay require\b/i;
// Rules about a part of the test, its scores or its at-home edition are not the rule for applicants.
const GRE_DETAIL = /\bat[- ]home\b|\bminimum\b|\bcut-?offs?\b|\beliminate\b|\bvalid for\b|\bgreater weight\b|\bmedian\b|\baverage\b|\byears? old\b|\bolder than\b|\bexpired?\b/i;
const SUBJECT_TEST = /\bGRE\s+Subject\b|\bsubject (?:tests?|exams?|GRE)\b/i;
export const greLabels = { notAccepted: 'not accepted', notRequired: 'not required', optional: 'optional', required: 'required' };

function greVerdict(clause) {
  if (NOT_ACCEPTED.test(clause)) return 'notAccepted';
  if (OPTIONAL.test(clause)) return 'optional';
  if (NOT_REQUIRED.test(clause)) return 'notRequired';
  // "GRE General Test ❌" in a table of what an application needs.
  if (/[❌✗✘☒]/u.test(clause)) return 'notRequired';
  if (/[✅✔☑]/u.test(clause)) return 'required';
  return REQUIRED.test(clause) && !CONDITIONAL.test(clause) ? 'required' : '';
}

/** "Optional for the PhD, required for the MS" is two rules: each part of a sentence is judged on its own. */
const clausesOf = text => text.split(/;|\s[—–]\s|,?\s+(?:but|while|whereas|although|though|however|unless)\b|,\s+(?=(?:they|it|these|those)\b)/i).map(part => part.trim()).filter(Boolean);

/** A row for this program in a table of departments: "Computer Science Not Accepted", or its "PhD - Optional" line. */
function greTableRow(sections, program) {
  const names = programNames(program);
  for (const [index, section] of sections.entries()) {
    const text = plain(section);
    if (section.length > 140 || !names.some(name => text.startsWith(name))) continue;
    const name = names.find(item => text.startsWith(item));
    // "Computer Science and Biology" is another program.
    if (/^ and /.test(text.slice(name.length))) continue;
    const next = sections.slice(index + 1, index + 3).find(item => item.length < 60 && PHD.test(item)) ?? '';
    const own = text.slice(name.length).trim() ? section : '';
    for (const row of [next && !own ? next : '', own].filter(Boolean)) {
      const main = row.split(/subject test/i)[0];
      const verdict = /\bnot accepted\b/i.test(main) ? 'notAccepted' : /\boptional\b/i.test(main) ? 'optional' : /\bnot required\b/i.test(main) ? 'notRequired' : /\brequired\b/i.test(main) ? 'required' : '';
      if (verdict) return { verdict, text: clip(row === own ? row : `${section}: ${row}`), tier: 3 };
    }
  }
  return null;
}

/**
 * The GRE rule a page states for this PhD: `{ verdict, text }`, or `{ conflict, … }` when the page contradicts itself
 * for the same route. Sentences that name the intake come first, then those that name the PhD, then general ones.
 */
export function readGre(sections, { program, cycle = 'Fall 2027' } = {}) {
  const year = intakeYear(cycle);
  const found = [];
  const row = greTableRow(sections, program);
  if (row) found.push(row);
  sections.forEach((section, index) => {
    if (!GRE.test(section)) return;
    if (/\?\s*$/.test(section)) {
      const answer = sections[index + 1] ?? '';
      if (/\brequir|\bneed\b|\bmust\b|\btake\b/i.test(section) && !SUBJECT_TEST.test(section) && !OTHER_DEGREE.test(section)) {
        if (/^\W*no\b/i.test(answer) && !greVerdict(answer)) found.push({ verdict: 'notRequired', text: clip(`${section} ${answer}`), tier: 1 });
        if (/^\W*yes\b/i.test(answer) && !greVerdict(answer)) found.push({ verdict: 'required', text: clip(`${section} ${answer}`), tier: 1 });
      }
      return;
    }
    // "Required = you must submit" explains a table; "GRE Required: Astronautical Engineering (ASTE)" is about others.
    if (/^\W*(?:required|optional|not accepted|optional\/not required)\s*[=:]/i.test(section)) return;
    const list = /:\s*[A-Z][^.]*\([A-Z]{2,5}\)/.test(section) && !PHD.test(section) && !programNames(program).some(name => plain(section).includes(name));
    if (list) return;
    const years = [...section.matchAll(/\b20\d{2}\b/g)].map(match => Number(match[0]));
    const since = /\b(?:starting|beginning|as of|since|effective|from|after)\b/i.test(section);
    if (years.length && Math.max(...years) < year - 1 && !since) return;
    for (const part of clausesOf(section)) {
      // "GRE scores (must be five years old or less) are optional": the detail in brackets is not the rule.
      const clause = part.replace(/\([^()]*\)/g, note => (GRE_DETAIL.test(note) ? ' ' : note));
      if (SUBJECT_TEST.test(clause) || GRE_DETAIL.test(clause) || (!GRE.test(clause) && !/\b(?:they|it|scores?|these|those)\b/i.test(clause))) continue;
      const phd = PHD.test(clause);
      if ((OTHER_DEGREE.test(clause) && !phd) || OTHER_PROGRAMS.test(clause)) continue;
      const verdict = greVerdict(clause);
      if (verdict) found.push({ verdict, text: around(section, section.search(GRE)), tier: phd ? 2 : years.some(value => value === year) ? 2 : 1 });
    }
  });
  if (!found.length) return { verdict: '', text: '' };
  const top = Math.max(...found.map(item => item.tier));
  const best = found.filter(item => item.tier === top);
  const has = verdict => best.find(item => item.verdict === verdict);
  const open = has('notAccepted') ?? has('optional') ?? has('notRequired');
  if (open && has('required')) return { verdict: '', conflict: true, text: open.text, against: has('required').text };
  // "Not required, but considered if you send them" is optional, and so is a page that also says "not accepted" only
  // for a part of the test.
  const pick = has('optional') && !has('notAccepted') ? has('optional') : open ?? has('required');
  return { verdict: pick.verdict, text: pick.text, also: [...new Set(best.map(item => item.verdict))] };
}

/** Compare a page's GRE rule with the catalog's: what to tell the applicant and whether it needs a look. */
export function inspectGreRule(sections, program, cycle) {
  const { verdict, conflict, text, against, also = [] } = readGre(sections, { program, cycle });
  const known = program?.gre in greLabels ? program.gre : '';
  if (conflict) return { verdict: '', text, flag: `The page both requires and waives the GRE. Confirm the rule for this PhD. It also says: “${clip(against, 160)}”`, message: '' };
  if (!verdict) return { verdict, text, flag: '', message: 'Source reached. It has no clear GRE sentence for this PhD.' };
  const stated = `The page says the GRE is ${greLabels[verdict]} for this PhD.`;
  if (!known) return { verdict, text, flag: `${stated} The tracker has no verified rule yet.`, message: stated };
  const softer = new Set(['notAccepted', 'notRequired', 'optional']);
  // "(optional) … scores are not considered as a criterion": the page itself says both.
  const clash = also.includes(known) ? false : known === 'required' ? softer.has(verdict) : verdict === 'required' || (known === 'optional' && verdict === 'notAccepted') || (known === 'notAccepted' && verdict === 'optional');
  return clash ? { verdict, text, flag: `${stated} The tracker says it is ${greLabels[known]}. Confirm the rule for this PhD.`, message: stated } : { verdict, text, flag: '', message: stated };
}

// ---------- deadlines ----------

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?`;
const DATE = new RegExp(String.raw`\b(${MONTH})\s+(\d{1,2})(?:st|nd|rd|th)?(?!\d)(?:\s*,?\s*(20\d{2})\b)?|\b(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTH})\s*,?\s*(20\d{2})\b|\b(\d{1,2})\/(\d{1,2})\/((?:20)?\d{2})\b`, 'gi');
const DUE = /\bdeadlines?\b|\bdue\b|\bapply (?:by|before)\b|\bno later than\b|\bsubmit(?:ted)?\b[^.]{0,80}\bby\b|\breceived by\b|\bon or before\b|\bmust be (?:submitted|received|completed?|in)\b|\bapplications? (?:close|must)\b|\bclos(?:es?|ing)\s+(?:on|date)\b|\b(?:ph\.?\s?d\.?|doctoral) (?:applications?|applicants?)\b/i;
// Other dates on an admissions page: offers, interviews, fee waivers, scholarships, score reports, opening days.
const OTHER_DATE = /\b(?:offers?|decisions?|accept(?:ance|ed)?|respond|notif\w*|interviews?|visit|waivers?|discount\w*|reduced|open(?:s|ed|ing)?|available|begins?|classes|scores?|transcripts?|fellowships?|scholar(?:s|ships?)|grfp|assistantships?|webinar|sessions?|intent to|enroll\w*|updated|posted|info(?:rmation)? session|orientation|expires?|form)\b/i;
const AFTER_DATE = /^\W*(?:is the )?(?:deadline )?(?:to (?:accept|respond|reply)|for (?:accepting|offers?|letters?|scholar|fellowship)|offers?\b|decision)/i;
const lastIndex = (text, pattern) => Math.max(-1, ...[...text.matchAll(new RegExp(pattern.source, 'gi'))].map(match => match.index));
// "Applications are open from September 2 until December 16"
const OPEN_UNTIL = /\bappl(?:y|ications?)\b[^.]*\buntil\b/i;
const NEAREST_DUE = new RegExp(`${DUE.source}|\\buntil\\b`, 'i');
const PRIORITY = /\b(?:priority|early|first round|financial (?:support|aid)|funding consideration|full consideration)\b/i;
const PRIORITY_AFTER = /^\W*(?:to be considered\b|for consideration\b|for (?:funding|financial)\b)/i;
// The heading over a list or table of dates.
const DEADLINE_HEADING = /\b(?:applications?|admissions?|priority|final|fall|regular)\b[^.]{0,20}\bdeadlines?\b|\bdeadlines?\b[^.]{0,20}\b(?:apply|applications?)\b|^\W*deadlines?(?: dates)?\W*$/i;
const hasDate = text => text.search(DATE) >= 0;
const OTHER_TERM = /\b(?:spring|summer|winter)\b/i;

function isoDate(match, year) {
  const [, monthA, dayA, yearA, dayB, monthB, yearB, monthC, dayC, yearC] = match;
  const month = monthC ? Number(monthC) : MONTHS.indexOf((monthA ?? monthB).slice(0, 3).toLowerCase()) + 1;
  const day = Number(dayA ?? dayB ?? dayC);
  const stated = Number(yearA ?? yearB ?? (yearC ? String(yearC).padStart(4, '20') : 0));
  if (!month || month > 12 || !day || day > 31) return null;
  // Without a year, a date from August on belongs to the autumn before a fall intake.
  const full = stated || (month >= 8 ? year - 1 : year);
  return { iso: `${full}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, stated: Boolean(stated) };
}

/** Which degree a date is for: the nearest degree named after it ("December 15 for the PhD"), before it, or above it. */
function degreeAt(text, start, end, above) {
  // "December 1 (MS) or December 31 (PhD)"
  const label = /^\s*\(([^()]{1,60})\)/.exec(text.slice(end))?.[1] ?? '';
  if (PHD.test(label)) return 'phd';
  if (OTHER_DEGREE.test(label)) return 'other';
  const after = text.slice(end, end + 70).split(/[.;]|,\s+(?=[A-Z])/)[0];
  if (/^\s*(?:\([^)]*\)\s*)?(?:for\b|to\b|[-–—:])/i.test(after)) {
    if (PHD.test(after)) return 'phd';
    if (OTHER_DEGREE.test(after)) return 'other';
  }
  const before = text.slice(0, start);
  const [phd, other] = [lastIndex(before, PHD), lastIndex(before, OTHER_DEGREE)];
  if (phd >= 0 || other >= 0) return phd > other || (phd >= 0 && other - phd < 40 && /\b(?:and|or|&|\/)\b|\//.test(before.slice(phd, other))) ? 'phd' : 'other';
  for (const label of above) {
    if (PHD.test(label)) return 'phd';
    if (OTHER_DEGREE.test(label)) return 'other';
  }
  return '';
}

/** "DEC" over "1" on a calendar card is one date. */
function joinDates(sections) {
  const out = [];
  for (const section of sections) {
    if (/^\d{1,2}$/.test(section) && new RegExp(`^${MONTH}$`, 'i').test(out.at(-1) ?? '')) out[out.length - 1] += ` ${section}`;
    else out.push(section);
  }
  return out;
}

/** Is a line part of a list or table headed "Application deadlines"? Only short lines and other dates may stand between. */
function underHeading(sections, index) {
  for (let at = index - 1; at >= 0 && index - at <= 20; at--) {
    const line = sections[at];
    if (hasDate(line)) continue;
    if (line.length < 80 && DEADLINE_HEADING.test(line) && !REPLY.test(line)) return true;
    if (line.length > 140 || /[a-z]{3}\.$/.test(line)) return false;
  }
  return false;
}

/** A line that holds one date and nothing else. */
const onlyDate = text => Boolean(text) && text.length < 40 && [...text.matchAll(DATE)].length === 1
  && !text.replace(DATE, '').replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i, '').replace(/[\W_]+/g, '');
// "Reply deadline for admitted applicants", "Deadline for fee waivers"
const REPLY = /\b(?:reply|respond|accepting|declin\w*|offers?|admitted|waivers?|scholarships?|fellowships?|housing|registration|graduation|thesis)\b/i;

const DEPARTMENTS = /^(?:anthropology|art history|history|chemistry|classics|economics|english|geography|linguistics|mathematics|music|philosophy|physics|political science|politics|psychology|sociology|statistics|biology)\b/;

/**
 * A graduate school's list of programs under their dates: "December 15", then "Computer Science (PhD)", "Sociology".
 * Gives this program's line and the lines that start such a list, whose dates belong to the programs below them.
 */
function deadlineLists(sections, program, year) {
  const none = { own: [], starts: new Set() };
  const dates = sections.flatMap((section, index) => {
    const match = section.length < 110 ? [...section.matchAll(DATE)][0] : null;
    return match && match.index < 3 ? [{ index, match, date: isoDate(match, year) }] : [];
  });
  const lists = dates.map((item, at) => {
    const rows = [sections[item.index].slice(item.match.index + item.match[0].length)];
    for (const line of sections.slice(item.index + 1, dates[at + 1]?.index ?? sections.length)) {
      if (line.length > 140) break;
      if (line.length < 90 && !/[.:!?]$/.test(line)) rows.push(line);
    }
    return { ...item, rows: rows.filter(row => plain(row)) };
  }).filter(list => list.rows.length >= 4);
  if (lists.length < 2 || lists.flatMap(list => list.rows).filter(row => DEPARTMENTS.test(plain(row))).length < 3 || !sections.slice(0, lists[0].index + 3).some(section => /\bdeadlines?\b/i.test(section))) return none;
  const starts = new Set(lists.map(list => list.index));
  for (const name of programNames(program)) {
    const own = lists.flatMap(list => {
      const row = list.rows.find(item => plain(item).startsWith(name) && /^(?: (?:ph ?d|doctoral|doctorate))?$/.test(plain(item).slice(name.length)));
      return row && list.date ? [{ ...list.date, degree: 'phd', priority: false, text: clip(`${list.match[0]}: ${row.replace(/^\W+/, '')}`) }] : [];
    });
    if (own.length) return { own, starts };
  }
  return { own: [], starts };
}

/** Every application deadline on a page for a fall intake: `{ iso, degree, priority, text }`. */
export function readDeadlines(page, { program, cycle = 'Fall 2027' } = {}) {
  const year = intakeYear(cycle);
  const sections = joinDates(page);
  const names = programNames(program);
  const { own, starts } = deadlineLists(sections, program, year);
  if (own.length) return own;
  const out = [];
  sections.forEach((section, index) => {
    const matches = [...section.matchAll(DATE)];
    if (!matches.length || starts.has(index)) return;
    // Short lines above are the heading or the table label this date belongs to. A full sentence is neither.
    const above = sections.slice(Math.max(0, index - 4), index).reverse().filter(item => item.length < 110 && !/[a-z)][.;]$/i.test(item));
    // A timeline puts each date over its label: "Dec. 15", then "Final deadline for applications".
    if (onlyDate(section) && [index - 2, index + 2].some(other => onlyDate(sections[other]))) {
      const label = sections[index + 1] ?? '';
      const date = isoDate(matches[0], year);
      if (date && /\b(?:deadlines?|due)\b/i.test(label) && !REPLY.test(label) && date.iso >= `${year - 1}-09-15` && date.iso <= `${year}-08-01`) {
        out.push({ iso: date.iso, stated: date.stated, degree: PHD.test(label) ? 'phd' : OTHER_DEGREE.test(label) ? 'other' : '', priority: PRIORITY.test(label), text: clip(`${section}: ${label}`) });
      }
      return;
    }
    const due = DUE.test(section) || OPEN_UNTIL.test(section) || underHeading(sections, index)
      || above.slice(0, 3).some(label => /\bdeadlines?\b|\bdue\b|\bapply by\b/i.test(label) && !REPLY.test(label));
    if (!due) return;
    // "Received by December 15, 2025" is last year's rule.
    const years = [...section.matchAll(/\b20\d{2}\b/g)].map(item => Number(item[0]));
    if (years.length && Math.max(...years) < year - 1) return;
    for (const [at, match] of matches.entries()) {
      const date = isoDate(match, year);
      if (!date) continue;
      const start = match.index;
      const after = section.slice(start + match[0].length, matches[at + 1]?.index).split(/[.;]\s/)[0];
      const before = section.slice(Math.max(0, start - 90), start);
      const sentence = before.split(/[.;]\s/).at(-1);
      // "Applications open September 1 and are due December 15": the nearest word before a date says what it is.
      if (lastIndex(sentence, OTHER_DATE) > lastIndex(sentence, NEAREST_DUE) || AFTER_DATE.test(section.slice(start + match[0].length))) continue;
      const term = `${sentence} ${section.slice(start, start + 60)}`;
      if (OTHER_TERM.test(term) && !/\b(?:fall|autumn)\b/i.test(term)) continue;
      // Dates of an earlier or later intake.
      // Without a year, only the usual months count: "September 15" is mostly a spring intake's deadline.
      const [from, to] = date.stated ? [`${year - 1}-09-15`, `${year}-08-01`] : [`${year - 1}-11-01`, `${year}-06-01`];
      if (date.iso < from || date.iso > to) continue;
      out.push({ iso: date.iso, stated: date.stated, degree: degreeAt(section, start, start + match[0].length, above), priority: PRIORITY.test(sentence) || PRIORITY.test(after) || PRIORITY_AFTER.test(after), own: names.some(name => plain(section).includes(name)), text: around(section, start) });
    }
  });
  // The same date can stand on a page more than once: a plain deadline, or the line that names this program, says the most.
  const weight = item => Number(Boolean(item.own)) + 2 * Number(!item.priority);
  return [...new Map(out.sort((a, b) => weight(a) - weight(b)).map(item => [`${item.iso}|${item.degree}`, item])).values()];
}

const inWords = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Compare the deadlines on a program's pages with the catalog's date. `pages` is `[{ url, sections }]`, best source first. */
export function inspectDeadline(pages, program, cycle) {
  const found = pages.flatMap(page => readDeadlines(page.sections, { program, cycle }).map(item => ({ ...item, url: page.url }))).filter(item => item.degree !== 'other');
  const known = program?.deadline ?? '';
  const same = known && (found.find(item => item.iso === known && item.degree === 'phd') ?? found.find(item => item.iso === known));
  if (same) return { iso: known, text: same.text, url: same.url, flag: '', message: `The page still gives ${inWords(known)}.` };
  const phd = found.filter(item => item.degree === 'phd');
  const plainly = item => /\bapplication deadline\b|\bdeadline (?:to apply|for)\b|\bapply by\b|\bapplications? (?:are |is )?due\b/i.test(item.text);
  const best = (phd.length ? phd : found).sort((a, b) => Number(b.own ?? false) - Number(a.own ?? false) || Number(a.priority) - Number(b.priority) || Number(b.stated) - Number(a.stated) || Number(plainly(b)) - Number(plainly(a)))[0];
  if (!best) return { iso: '', text: '', url: pages[0]?.url ?? '', flag: '', message: known ? 'Source reached. It shows no dated PhD deadline.' : 'Source reached. It gives no PhD deadline yet.' };
  const stated = `The page gives ${inWords(best.iso)}${best.priority ? ' as the priority date' : ''}.`;
  return { iso: best.iso, text: best.text, url: best.url, flag: known ? `${stated} The tracker says ${inWords(known)}. Confirm the PhD deadline.` : `${stated} The tracker has no deadline yet.`, message: stated };
}

// ---------- paused admissions ----------

const PAUSED = /\b(?:applications?|admissions?|intake)\b[^.!?]{0,80}\b(?:is|are|has been|have been|will be)\s+(?:currently\s+|temporarily\s+)?(?:paused|suspended|on hold)\b|\b(?:applications?|admissions?|intake|program)\b[^.!?]{0,80}\b(?:paused|suspended|on hold) (?:for|until)\b|\b(?:not|n['’]t)\s+(?:be\s+)?(?:currently\s+)?(?:accepting|admitting|taking|enrolling)\s+(?:any\s+|new\s+)*(?:applications|applicants|students|ph\.?\s?d\.?|doctoral)[^.!?]{0,60}\b(?:20\d{2}|this (?:year|cycle)|at this time)\b|\bpaus(?:ed|ing) (?:new )?(?:ph\.?\s?d\.?|doctoral|graduate) admissions\b/i;

// The words a program's own notice starts with. Any other name before "is not accepting" is another program's.
const OWN_NOTICE = /^(?:we|our|you|your|applicants?|candidates?|students?|if|when|once|after|any|the|this|all|new|late|incomplete|ph\.?\s?d\.?|doctoral|graduate|program(?:me)?|department|division|school|college|applications?|admissions?|intake|for|fall|autumn|in|please|note|and|of|to|at|time|currently|20\d{2}|\W+)$/i;

/** "Population Studies (POP) is not accepting applications" on a page that covers every program of a graduate school. */
function namesAnotherProgram(section, program) {
  const subject = section.slice(0, Math.max(0, section.search(/\b(?:is|are|has|have|will|does|do)\b(?=[^.!?]*\b(?:not|paused|suspended|on hold|closed|passed)\b)|n['’]t\b/i))).split(/[:.!?]\s/).at(-1);
  if (programNames(program).some(name => plain(section).includes(name))) return false;
  return subject.split(/\s+/).some(word => /^[^a-z]*[A-Z]/.test(word) && !OWN_NOTICE.test(word.replace(/^\W+|\W+$/g, '') || ' '));
}

/** Is a notice about this PhD's intake, and not about another degree, program or term? Gives the years it names. */
function noticeYears(section, program) {
  if ((OTHER_DEGREE.test(section) && !PHD.test(section)) || namesAnotherProgram(section, program)) return null;
  if (/\b(?:spring|summer|winter)\b/i.test(section) && !/\b(?:fall|autumn)\b/i.test(section)) return null;
  return [...section.matchAll(/\b20\d{2}\b/g)].map(match => Number(match[0]));
}

/** A sentence saying the PhD takes no applications for this intake, or ''. */
export function pausedAdmissions(sections, { program, cycle = 'Fall 2027' } = {}) {
  const year = intakeYear(cycle);
  return clip(sections.find(section => {
    const years = PAUSED.test(section) ? noticeYears(section, program) : null;
    return years && (!years.length || Math.max(...years) >= year);
  }) ?? '');
}

const CLOSED = /\b(?:applications?|admissions?)\b[^.!?]{0,80}\b(?:is|are|has|have)\s+(?:now\s+|been\s+|currently\s+|officially\s+)*closed\b|\bdeadline\b[^.!?]{0,60}\bhas\s+(?:now\s+|already\s+)?passed\b/i;

/** A sentence saying applications for this intake have closed, or ''. It has to name the intake: many pages keep an old notice. */
export function closedAdmissions(sections, { program, cycle = 'Fall 2027' } = {}) {
  const year = intakeYear(cycle);
  return clip(sections.find(section => CLOSED.test(section) && noticeYears(section, program)?.includes(year)) ?? '');
}

// ---------- late applications ----------

const DATE_PASSED = String.raw`after (?:this|that|the|these|those|our) (?:\w+ ){0,3}?(?:dates?|deadlines?)`;
// "You can still apply after these deadlines", "Applications received after this date may be considered", "will not be
// reviewed unless there is still space available": the date has passed, the door has not closed.
const LATE_WELCOME = new RegExp([
  String.raw`\b(?:can|may) still apply ${DATE_PASSED}`,
  String.raw`\bapplications?\b[^.!?]{0,40}\b(?:continue to be|be|are) (?:still )?(?:accepted|considered|reviewed) ${DATE_PASSED}`,
  String.raw`\bcontinue to (?:accept|consider|review) (?:\w+ ){0,3}?applications? (?:\w+ ){0,3}?${DATE_PASSED}`,
  String.raw`\b(?:applications?|applicants?|candidates?)\b[^.!?]{0,60}\b${DATE_PASSED}\b[^.!?]{0,90}\b(?:may|can|will)\b(?! not)[^.!?]{0,25}\b(?:consider(?:ed|ation)|reviewed)\b`,
  String.raw`\b${DATE_PASSED}\b[^.!?]{0,90}\bnot be (?:reviewed|considered) unless\b[^.!?]{0,40}\b(?:space|positions?|places?|funding)\b`,
  String.raw`\blate applications?\b[^.!?]{0,40}\b(?:may|can|will)\b(?! not)[^.!?]{0,20}\b(?:considered|reviewed|accepted)\b`,
  String.raw`\blate applications?\b[^.!?]{0,20}\bnot guaranteed to be (?:reviewed|considered)\b`,
].join('|'), 'i');
const MATERIALS_ONLY = /\b(?:letters?|recommend\w*|transcripts?|scores?|TOEFL|IELTS|GREs?|grades?|fee waivers?)\b[^.!?]{0,60}\b(?:after|past)\b/i;

const LATE_REFUSED = /(?:\b(?:will|are|is|can|do|does|may)\s*(?:not|n['’]t)|\bcannot)\s+(?:be\s+)?(?:accept|consider|review)\w*\b(?![^.!?]*\bunless\b)/i;

/** A sentence saying the PhD still considers applications sent after its deadline, or ''. `today` is an ISO date. */
export function lateApplications(sections, { program, today = '' } = {}) {
  return clip(sections.find((section, index) => {
    if (!LATE_WELCOME.test(section) || LATE_REFUSED.test(section) || MATERIALS_ONLY.test(section) || namesAnotherProgram(section, program)) return false;
    // "You can still apply after this deadline, up to December 15, 2026" ends on that day.
    const last = new RegExp(String.raw`\b(?:up to|until|through|no later than)\s+(?:${DATE.source})`, 'i').exec(section);
    if (last && today) {
      const [found] = last[0].matchAll(DATE);
      const year = Number(/\b20\d{2}\b/.exec(last[0])?.[0]);
      if (found && year && isoDate(found, year)?.iso < today) return false;
    }
    // The sentence itself, the lines above it and the page's title tell whose applications these are.
    const near = [section, ...sections.slice(Math.max(0, index - 12), index)];
    return [...near, ...sections.slice(0, 5)].some(line => PHD.test(line)) || !near.some(line => OTHER_DEGREE.test(line));
  }) ?? '');
}
