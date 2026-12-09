// PI Expectations Profile.
// Pure functions shared by the scraper (scripts/scraper.mjs) and the app. Every item keeps the sentence it came from and
// the page it was read on, so the Studio can cite it and the applicant can check it before relying on it.

const clip = (text, max = 300) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
};
const words = text => String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
const unique = (items, key = item => item.text.toLowerCase()) => [...new Map(items.map(item => [key(item), item])).values()];
const fold = text => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- recruiting statements ----------

const PHD = /(?<!post[- ]?)\b(?:ph\.?\s?d\.?|doctoral|doctorate)\b/i;
const GRAD_STUDENTS = /\bgraduate (?:students?|researchers?|applicants?)\b/i;
const PEOPLE = String.raw`(?:students?|applicants?|candidates?|people|members|researchers?|scholars?|ph\.?\s?d\.?|doctoral|graduate|postdocs?|interns?|fellows?|trainees?)`;
const OPEN_ACTION = new RegExp(String.raw`\b(?:recruit(?:ing)?|accept(?:ing)?(?!\s+(?:\S+\s+)?(?:e-?mails?|inquir\w*|enquir\w*|requests?|meetings?|calls?|messages?))|look(?:ing)? for (?:\S+\s+){0,5}?${PEOPLE}|look(?:ing)? to (?:recruit|admit|hire|take|bring)|seek(?:s|ing)? (?:\S+\s+){0,5}?${PEOPLE}|hir(?:e|es|ing) (?:\S+\s+){0,5}?${PEOPLE}|admit(?:ting)?|tak(?:e|ing) (?:on )?(?:\w+ ){0,3}students?|bring on|(?:openings?|positions?|slots?|spots?) (?:(?:is|are) )?(?:now |currently )?(?:available|open)(?! to (?:all|anyone|students from))|(?:available|open) (?:ph\.?\s?d\.?|doctoral|funded) (?:positions?|openings?|slots?))\b`, 'i');
const OPEN_NOUN = /\b(?:openings?|positions?|slots?|spots?|vacanc(?:y|ies))\b(?! (?:are|is) (?:closed|filled))/i;
// "Inquiries regarding PhD openings", "for information about positions": the noun is mentioned, not offered.
const ABOUT_OPENINGS = /\b(?:about|regarding|concerning|on|re|inquir\w*|enquir\w*|questions?)\s+(?:\S+\s+){0,3}?(?:openings?|positions?|slots?|spots?|vacanc(?:y|ies))\b/i;
// Replying to email is a contact policy, read by contactPolicy, not a statement about openings.
const RESPONSE_POLICY = /\b(?:respond|reply|answer|get back)\w*\s+(?:to\s+)?(?:\S+\s+){0,3}?(?:inquir\w*|enquir\w*|e-?mails?|messages?|requests?|questions?|quer(?:y|ies))\b/i;
// "Whether my group has openings", "if I have room": the opening is hypothetical.
const HYPOTHETICAL = /\b(?:whether|if)\s+(?:I|we|my|our)\b[^.!?;]{0,40}?\b(?:openings?|positions?|slots?|spots?|room|space|accept\w*|tak(?:e|es|ing)|recruit\w*|admit\w*|hir(?:e|es|ing))\b/i;
// "Jane Doe, MD, PhD, is recruiting postdocs" and "final-year PhD students interested in a postdoc": the degree is a
// credential or a qualification, not a doctoral position. Removed before the sentence is read.
const CREDENTIAL = /(?<=\b[A-Z][\w.'’-]*)\s*,\s*(?:(?:M\.?D|M\.?P\.?H|M\.?Sc?|M\.?A|M\.?B\.?A|J\.?D|R\.?N|Dr\.?P\.?H|Sc\.?D|Pharm\.?D)\.?\s*,\s*)*Ph\.?\s?D\.?(?=\s*[,;)]|\s*$)/g;
const QUALIFICATION = /\b(?:final[- ]year|graduating|recent)\s+ph\.?\s?d\.?\s+(?:students?|candidates?|graduates?)\b|\bph\.?\s?d\.?\s+(?:degree|holders?)\b(?!\s+program)|\b(?:hold(?:s|ing)?|completed|earned)\s+(?:a\s+)?ph\.?\s?d\.?(?!\s*(?:students?|programs?|positions?|applicants?|openings?|admissions?))/gi;
const opens = text => OPEN_ACTION.test(text) || (OPEN_NOUN.test(text) && !ABOUT_OPENINGS.test(text) && !RESPONSE_POLICY.test(text));
// "I School" is a school, not the PI speaking.
const OPEN_SUBJECT = /\b(?:I(?!\s+School)|I'm|I’m|we|we're|we’re|my|our|lab|group|she|he|they|professor)\b|\b(?:dr|prof)\.?(?=\s)|\bnow recruiting\b|\b(?:openings?|positions?)\b/i;
// A lab page that speaks of its PI by name: "Jane Doe is currently recruiting PhD students".
const NAMED_SUBJECT = /\b(?:[A-Z][a-z'’-]+\s+){1,3}[A-Z][a-z'’-]+,?\s+(?:is|will be)\s+(?:\w+\s+)?(?:recruiting|accepting|looking|seeking|hiring|taking)\b/;
// Sentences that mention doctoral positions without offering one: a biography, or a student's faculty job search.
const BIOGRAPHY = /\b(?:receiv(?:ed|ing)|earn(?:ed|ing)|complet(?:ed|ing)|obtain(?:ed|ing)|defend(?:ed|ing))\s+(?:(?:his|her|their|a|my)\s+)?(?:ph\.?\s?d|doctorate)|\bpositions? held\b/i;
const FACULTY_MARKET = /\bjob market\b|\b(?:professor|faculty|tenure[- ]track|lecturer)\s+(?:positions?|jobs?|openings?|searches?)\b/i;
const RECRUITS_PHD = /\b(?:recruit\w*|accept\w*|admit\w*|look\w* for|seek\w*|hir\w*|tak\w*)\s+(?:\S+\s+){0,4}?(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)/i;
// Advice and standing routes are invitations, not announcements of an opening.
const WHAT_THEY_SEEK = /\bwhat (?:I|we)(?:['’]m|['’]re| am| are)? (?:look|seek)\w* for\b/i;
const HABITUAL = /\b(?:I|we) (?:recruit|take|accept|admit) (?:\S+\s+){0,3}?(?:from|through|via) /i;
const ADDRESSES_READER = /^\s*(?:if|when)\s+you\b/i;
// "No recruiting for spring admissions" says nothing about a fall intake.
// "n't" sits inside a word ("don't"), so it cannot start at a word boundary.
const OFF_SEASON_CLOSURE = /(?:\b(?:no|not)|n['’]t)\b[^.()]{0,40}?\b(?:spring|summer|winter)\b/i;
const NEGATED = /(?:\b(?:not|no longer|unable to|no)|n['’]t)\s+(?:\w+\s+){0,3}?(?:recruit\w*|accept\w*|look\w*|seek\w*|hir\w*|admit\w*|tak\w*|open\w*|positions?|available|bring)/i;
const CLOSED_EXTRA = /\b(?:positions?|openings?|recruit\w*|applications?) (?:(?:is|are|has been|have been) )?(?:now )?(?:closed|filled)\b|\bno (?:open |available )?(?:ph\.?\s?d\.?|doctoral) (?:positions?|openings?|slots?)\b|\bfull for\b/i;
const PAST = /\b(?:was|were|had been|have been|recently)\s+(?:recruiting|accepting|looking)\b|\brecruited\b/i;
const EVERGREEN = /\b(?:always|on a rolling basis|any time|every year|each year|every cycle|each cycle|annually|continuously|constantly)\b/i;
const OTHER_ROLES = /\b(?:post-?docs?|postdoctoral|undergrad(?:uate)?s?|master'?s|ms students?|research assistants?|RAs?|interns?|visiting|visitors?|high school|REU)\b/i;
const GENERAL = /\b(?:prospective|interested|potential|future)\s+(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)\b|\b(?:ph\.?\s?d\.?|doctoral)\s+applicants\s+(?:should|may|can|are encouraged)\b|\bapply (?:to|through|via) (?:the )?[\w .&-]{3,60}(?:ph\.?\s?d\.?|doctoral|graduate) program\b/i;
const SEASON_YEAR = /\b(fall|spring|autumn|summer|winter)\s*(?:of\s+|semester\s+|quarter\s+|term\s+)?['’]?(20\d{2}|\d{2})\b/gi;
const ACADEMIC_YEAR = /\b(20\d{2})\s*[-–/]\s*(?:20)?(\d{2})\s+(academic year|school year)\b/gi;
const CYCLE_TEXT = /\b(?:20\d{2}\s*[-–/]\s*(?:20)?\d{2}\s+(?:ph\.?\s?d\.?\s+)?(?:application|admissions?)\s+(?:cycles?|seasons?)|(?:this|this coming|the upcoming|the coming|next|current|the current)\s+(?:application |admissions? |recruiting )?(?:cycles?|seasons?|year))\b/i;
const NUMBER = { a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6' };
const COUNT = /\b(\d|one|two|three|four|five|six|a|an|several|multiple|a few|a couple of)(?:\s*(?:-|–|—|~|to|or)\s*(\d|one|two|three|four|five|six))?\s+(?:new\s+|incoming\s+|additional\s+)?(?:[a-z]+(?:-[a-z]+)?(?:ed|ive|ent|ous|ful|ic|ate)\s+){0,2}(?:fully[- ]funded\s+|funded\s+)?(?:ph\.?\s?d\.?|doctoral|graduate)(?:\s+(?:students?|positions?|openings?|candidates?|researchers?|slots?))?\b/i;
const FUNDED = /\b(?:fully[- ]funded|funded (?:position|ph\.?\s?d|student)|stipend|assistantships?|tuition (?:waiver|remission|covered))\b/i;
const POSTED = /\b(?:updated|posted|as of|last (?:updated|modified)|edited)\s*(?:on\s*)?:?\s*((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2}|\d{1,2}\/\d{1,2}\/(?:20)?\d{2}|20\d{2}-\d{2}-\d{2})/i;
const DEADLINE = /\bdeadline\b[^.!?]{0,50}?\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d{2})?)/i;

function normalizeSeason(season, year) {
  const full = year.length === 2 ? `20${year}` : year;
  const name = season.toLowerCase() === 'autumn' ? 'Fall' : season[0].toUpperCase() + season.slice(1).toLowerCase();
  return `${name} ${full}`;
}

/** Explicit intake terms in one sentence: "Fall 2027", or the entry fall of a named academic year. */
export function cyclesIn(text) {
  const found = new Set();
  for (const match of String(text).matchAll(SEASON_YEAR)) found.add(normalizeSeason(match[1], match[2]));
  for (const match of String(text).matchAll(ACADEMIC_YEAR)) found.add(`Fall ${match[1]}`);
  return [...found];
}

const COUNT_OPENINGS = /\b(\d|one|two|three|four|five|six|a|an|several|multiple|a few|a couple of)(?:\s*(?:-|–|—|~|to|or)\s*(\d|one|two|three|four|five|six))?\s+(?:open\s+|available\s+|funded\s+)?(?:openings?|positions?|slots?|spots?)\s+for\s+(?:new\s+|incoming\s+)?(?:ph\.?\s?d\.?|doctoral|graduate)\b/i;

function countIn(text) {
  const match = COUNT.exec(text) ?? COUNT_OPENINGS.exec(text);
  if (!match) return '';
  const first = NUMBER[match[1].toLowerCase()] ?? match[1].toLowerCase();
  const second = match[2] ? NUMBER[match[2].toLowerCase()] ?? match[2] : '';
  return second ? `${first}–${second}` : first;
}

/** Classify one sentence as an opening, a closure, or a general invitation for doctoral students. */
export function recruitingStatement(sentence) {
  const original = String(sentence ?? '').replace(/^\s*(?:learn|read|see|view) more\b[\s:»›→-]*/i, '');
  const text = original.replace(CREDENTIAL, '').replace(QUALIFICATION, ' ');
  const phd = PHD.test(text) || GRAD_STUDENTS.test(text);
  if (!phd) return null;
  // A post-doc, RA, master's or visitor opening that never names a doctoral route is not a PhD opening.
  if (OTHER_ROLES.test(text) && !PHD.test(text)) return null;
  if (/\?\s*$/.test(text) || PAST.test(text) || BIOGRAPHY.test(text)) return null;
  if (FACULTY_MARKET.test(text) && !RECRUITS_PHD.test(text)) return null;
  const cycles = cyclesIn(text);
  const closed = CLOSED_EXTRA.test(text) || (opens(text) && NEGATED.test(text));
  let type = '';
  if (closed) type = 'closed';
  else if (opens(text) && (OPEN_SUBJECT.test(text) || NAMED_SUBJECT.test(text))) {
    const invitation = EVERGREEN.test(text) || WHAT_THEY_SEEK.test(text) || HABITUAL.test(text) || HYPOTHETICAL.test(text);
    type = invitation || (ADDRESSES_READER.test(text) && !cycles.length) ? 'general' : 'open';
  } else if (GENERAL.test(text)) type = 'general';
  if (!type) return null;
  if (type === 'closed' && OFF_SEASON_CLOSURE.test(text) && !cycles.some(cycle => /^fall/i.test(cycle))) return null;
  return {
    type, cycles, cycleText: CYCLE_TEXT.exec(text)?.[0] ?? '', count: type === 'open' ? countIn(text) : '',
    funded: FUNDED.test(text), text: clip(original),
  };
}

const RANGE = /\b(20\d{2})\s*[-–/]\s*(?:20)?(\d{2})\b/;
/** The years an application-cycle phrase spans: "2027-2028 PhD Application Cycle" → [2027, 2028]. */
export function cycleYears(cycleText) {
  const match = RANGE.exec(String(cycleText ?? ''));
  if (!match) return [];
  const [first, second] = [Number(match[1]), Number(`20${match[2].slice(-2)}`)];
  return second === first + 1 ? [first, second] : [];
}

const ROSTER = /\b(?:faculty|professors?|PIs?|advis[eo]rs?|mentors?)\b[^.!?]{0,80}?\b(?:recruiting|accepting|taking (?:on )?(?:new )?)\b[^.!?]{0,60}?\b(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)\b|\bwho(?:['’]s| is) recruiting\b|\b(?:recruiting|accepting) (?:new )?(?:ph\.?\s?d\.?|doctoral) students\b/i;
const NOT_LISTED = /\bnot (?:currently |actively )?(?:recruiting|accepting|taking)\b|\bno(?:t| longer) (?:recruiting|accepting)\b/i;

/**
 * A program page that lists which faculty are recruiting (a "who is recruiting this year" roster). Being listed is the
 * opening; the page's own heading supplies the quote and the cycle.
 */
export function rosterStatement(sections, name, url = '') {
  const head = sections.slice(0, 15);
  const header = head.find(section => ROSTER.test(section) && !NOT_LISTED.test(section) && !PAST.test(section));
  if (!header) return null;
  const parts = fold(name).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(part => part.length > 1);
  const first = parts[0] ?? '';
  const last = parts.at(-1) ?? '';
  if (!last) return null;
  // Short surnames (Yu, Li) only count next to the first name.
  const pattern = last.length < 3 ? new RegExp(`\\b${first}\\s+${last}\\b`) : null;
  const index = sections.findIndex(section => {
    const text = fold(section).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ');
    return pattern ? pattern.test(text) : new RegExp(`\\b${last}\\b`).test(text) && (!first || new RegExp(`\\b${first}\\b`).test(text));
  });
  if (index < 0) return null;
  // A name listed under a "Not recruiting this year" subheading is a closure, not an opening.
  const label = sections.slice(Math.max(0, index - 60), index).reverse().find(section => section.length < 90 && (NOT_LISTED.test(section) || ROSTER.test(section)));
  const context = sections.slice(0, 8).join(' ');
  return {
    type: label && NOT_LISTED.test(label) ? 'closed' : 'open', roster: true, cycles: cyclesIn(context), cycleText: CYCLE_TEXT.exec(context)?.[0] ?? '',
    count: '', funded: FUNDED.test(context), text: clip(header), listed: clip(sections[index], 220), url,
  };
}

/** Every recruiting statement on a page, with the page's posted date and any named deadline. */
export function recruitingDetail(sections, url = '') {
  const statements = [];
  let posted = '';
  let deadline = '';
  sections.forEach((section, index) => {
    posted ||= POSTED.exec(section)?.[1] ?? '';
    deadline ||= DEADLINE.exec(section)?.[1] ?? '';
    const statement = recruitingStatement(section);
    if (!statement) return;
    // A heading such as "PhD openings for Fall 2027" passes its intake to the sentence that follows it.
    if (!statement.cycles.length && index > 0 && sections[index - 1].length < 90) statement.cycles = cyclesIn(sections[index - 1]);
    statements.push({ ...statement, url });
  });
  return { statements: unique(statements).slice(0, 8), posted, deadline };
}

const cycleKey = cycle => String(cycle ?? '').toLowerCase().replace('autumn', 'fall').trim();

/**
 * The recruiting state for one intake, using the master-prompt vocabulary:
 * current (explicit opening for this cycle), undated (opening without an intake), general (always welcomes applicants,
 * or a program-level invitation), closed, closedUndated, otherCycle (an opening for a different, usually past, intake).
 */
export function recruitingFor(statements = [], cycle = 'Fall 2027') {
  const wanted = cycleKey(cycle);
  const year = Number(/20\d{2}/.exec(cycle)?.[0]);
  const has = (type, test) => statements.filter(item => item.type === type && test(item));
  const named = item => (item.cycles ?? []).some(value => cycleKey(value) === wanted);
  // "2027-2028 application cycle" names no season; when its years include the intake year it is read as this intake.
  const yearsOf = item => (cycleYears(item.cycleText).length ? cycleYears(item.cycleText) : cycleYears(item.text));
  const ranged = item => !(item.cycles ?? []).length && yearsOf(item).includes(year);
  const otherRange = item => !(item.cycles ?? []).length && yearsOf(item).length > 0 && !ranged(item);
  // A statement whose only dates are two or more years before the intake ("this cycle (2021)") is out of date.
  const stale = item => {
    if ((item.cycles ?? []).length || yearsOf(item).length) return false;
    const years = [...String(item.text ?? '').matchAll(/\b(20\d{2})\b/g)].map(match => Number(match[1]));
    return years.length > 0 && Math.max(...years) < year - 1;
  };
  const closed = has('closed', named);
  if (closed.length) return { state: 'closed', statement: closed[0] };
  const current = has('open', named);
  if (current.length) return { state: 'current', statement: current[0] };
  const closedRange = has('closed', ranged);
  if (closedRange.length) return { state: 'closed', statement: closedRange[0], inferred: true };
  const currentRange = has('open', ranged);
  if (currentRange.length) return { state: 'current', statement: currentRange[0], inferred: true };
  const closedUndated = has('closed', item => !(item.cycles ?? []).length && !otherRange(item) && !stale(item));
  const undated = has('open', item => !(item.cycles ?? []).length && !otherRange(item) && !stale(item));
  if (undated.length && !closedUndated.length) return { state: 'undated', statement: undated[0] };
  if (closedUndated.length) return { state: 'closedUndated', statement: closedUndated[0] };
  const general = has('general', item => !stale(item));
  if (general.length) return { state: 'general', statement: general[0] };
  const other = has('open', item => ((item.cycles ?? []).length && !named(item)) || otherRange(item) || stale(item));
  if (other.length) return { state: 'otherCycle', statement: other[0] };
  return { state: 'none', statement: null };
}

export const recruitingStateLabels = {
  current: 'Opening for this cycle', undated: 'Opening, intake not stated', general: 'General invitation', closed: 'Not recruiting this cycle',
  closedUndated: 'Says not recruiting', otherCycle: 'Opening for another intake', none: 'No recruiting statement found',
};

// ---------- contact rules, process steps and AI stance ----------

const DO_NOT_EMAIL = /\b(?:please\s+)?(?:do not|don['’]t|no need to|there is no need to|it is not necessary to|you do not need to|you don['’]t need to)\s+(?:e-?mail|contact|reach out|write to|message)\b|\b(?:I|we)\s+(?:will not|won['’]t|cannot|can['’]t|do not|don['’]t|am unable to|are unable to|generally do not)\s+(?:be able to\s+)?(?:respond|reply|answer)\s+to\s+(?:all\s+|individual\s+|every\s+|unsolicited\s+|most\s+)?(?:e-?mails?|inquiries|messages)\b/i;
const EMAIL_WELCOME = /\b(?:feel free to|please|you (?:can|may|are welcome to|should)|I (?:welcome|encourage) you to|(?:are )?encouraged to)\s+(?:send (?:me )?(?:an? )?(?:short |brief |thoughtful )?e-?mail|e-?mail|contact|reach out|write to)\b|\bsend me a (?:short |brief |thoughtful )?e-?mail\b/i;
const OTHER_POPULATION = /\b(?:admitted|current (?:ph\.?d |stanford |\w+ )?students?|undergrad\w*|master'?s|ms students?|post-?docs?|postdoctoral|visit\w*|interns?\w*|high school|REU)\b/i;
const RULES = [
  ['readFirst', 'Read their work first', /\b(?:actually )?read (?:one|1|two|2|a few|some|several|1[-–]2|one or two)?\s*(?:of )?(?:my|our) (?:recent )?(?:papers?|work|publications)\b|\bread (?:my|our) work\b|\bbefore (?:you )?(?:e-?mail|contact|reach(?:ing)? out)/i],
  ['mentionInSop', 'Name them in the application', /\bmention (?:me|my name|[\w .-]{0,30}) in (?:your|the) (?:application|statement|sop|personal statement)\b|\b(?:list|name|select|indicate) me (?:as|in)\b|\bmention my name\b|\bname me in\b/i],
  ['afterSubmit', 'Tell them after you submit', /\b(?:once|after|when) (?:your |you(?:'ve| have)? )?(?:application )?(?:is |has been )?(?:submitted|submit|apply|applied)\b[^.]{0,120}\b(?:e-?mail|let me know|circle back|notify|send me|tell me|reach out)\b/i],
  ['subjectLine', 'Subject-line instruction', /\bsubject(?: line)?\b[^.]{0,30}\b(?:include|use|put|start|begin|contain|with the (?:word|phrase))\b|\b(?:include|use|put)\b[^.]{0,40}\bsubject(?: line)?\b/i],
  ['includeMaterials', 'What to attach', /\b(?:include|attach|send)\s+(?:me\s+)?(?:your\s+)?(?:a\s+)?(?:cv|resume|transcripts?|statement|writing sample|research statement|github|portfolio)\b/i],
  ['formFirst', 'Fill out their form', /\b(?:fill (?:out|in)|complete|submit) (?:this|the|our|my) (?:form|survey|google form|questionnaire)\b/i],
  ['applyThrough', 'Apply through the program', /\bapply (?:to|through|via) (?:the )?[\w .&-]{3,70}(?:program|department|school|portal|admissions)\b/i],
  ['committeeDecides', 'Admissions are decided by committee', /\badmissions? (?:decisions? )?(?:are|is) (?:made|decided|handled) by (?:a |the )?(?:committee|department|program)\b/i],
];
const AI_TERMS = /\b(?:AI|A\.I\.|LLMs?|ChatGPT|GPT(?:-?\d)?|Gemini|generative|gen-?AI|language models?|chatbots?|AI[- ](?:generated|written|assisted|summar(?:y|ies)|slop|persona|tools?)|AI-slop|machine[- ]generated)\b/;
const AI_APPLICANT = /\b(?:you|your|applicants?|prospective|students?|e-?mails?|e-?mailing|messages?|outreach|statements?|sop|essays?|applications?|cover letters?)\b/i;
const AI_NEGATIVE = /\b(?:no|not|don['’]t|do not|never|avoid|ignored?|delete[ds]?|discard(?:ed)?|won['’]t|will not|slop|flatten\w*|disqualif\w*|penali[sz]\w*|red flags?|obvious(?:ly)?|generic|templated?|outsourc\w*|wrapper|persona|imbalance|bland|sanitize\w*)\b/i;
const AI_STRONG = /\bAI[- ]?slop\b|\bLLM[- ]wrapper\b|\bAI persona\b|\bAI[- ]summar(?:y|ies)\b|\bnot (?:the )?LLM['’]s voice\b/i;
const AI_PERMISSIVE = /\b(?:(?:it['’]?s|is) (?:fine|ok(?:ay)?|acceptable)|feel free|you (?:may|can) use|welcome to use|allowed|permitted|no problem)\b/i;
const AI_CONDITIONAL = /\b(?:grammar|spell(?:ing|-check)?|proofread\w*|polish\w*|translat\w*|copy-?edit\w*|language help|non-native)\b/i;

function ruleHits(sections, url, skip = new Set()) {
  const rules = [];
  for (const section of sections) {
    // Instructions for undergraduates, master's students or visitors are not rules for a PhD applicant.
    if (skip.has(section) || (OTHER_POPULATION.test(section) && !PHD.test(section))) continue;
    for (const [id, label, pattern] of RULES) {
      if (pattern.test(section)) rules.push({ id, label, text: clip(section), url });
    }
  }
  return unique(rules, item => `${item.id}|${item.text.toLowerCase()}`);
}

function contactHits(sections, url, elsewhere = new Set()) {
  const discouraged = [];
  const welcome = [];
  const conditional = [];
  for (const section of sections) {
    // Instructions for post-docs, undergraduates or visitors do not tell a PhD applicant whether to write.
    if (elsewhere.has(section)) continue;
    if (DO_NOT_EMAIL.test(section) && !/\bpost-?docs?\b/i.test(section)) discouraged.push({ text: clip(section), url });
    else if (EMAIL_WELCOME.test(section) && !OTHER_POPULATION.test(section) && !/\bif you have (?:any )?questions about (?:the )?(?:program|admissions?)\b/i.test(section)) welcome.push({ text: clip(section), url });
    if (/\bbefore (?:you )?(?:e-?mail|contact|reach(?:ing)? out)\b|\bread (?:this|the following|below) before\b|\bthoughtful e-?mail\b/i.test(section)) conditional.push({ text: clip(section), url });
  }
  return { discouraged, welcome, conditional };
}

/** The PI's stance on applicants using AI to write to them: strict, conditional, permissive or unknown. */
export function aiStance(sections, url = '') {
  const strict = [];
  const permissive = [];
  const conditional = [];
  sections.forEach((section, index) => {
    const asksQuestion = /\?\s*$/.test(section) && AI_TERMS.test(section);
    const context = asksQuestion ? [section, ...sections.slice(index + 1, index + 3)].join(' ') : section;
    if (!AI_TERMS.test(section) && !AI_STRONG.test(section)) return;
    if (AI_STRONG.test(section)) { strict.push({ text: clip(context), url }); return; }
    if (!AI_APPLICANT.test(context)) return;
    if (asksQuestion && /^\W*(?:um+\W*)*(?:no|nope|please don['’]t|don['’]t)\b/i.test(sections[index + 1] ?? '')) { strict.push({ text: clip(context), url }); return; }
    if (AI_NEGATIVE.test(context) && /\b(?:write|writ\w+|e-?mails?|statements?|sop|essays?|messages?|voice|summar\w+|read)\b/i.test(context)) strict.push({ text: clip(context), url });
    else if (AI_PERMISSIVE.test(context)) (AI_CONDITIONAL.test(context) ? conditional : permissive).push({ text: clip(context), url });
  });
  const level = strict.length ? 'strict' : conditional.length ? 'conditional' : permissive.length ? 'permissive' : 'unknown';
  return { level, snippets: unique([...strict, ...conditional, ...permissive]).slice(0, 4) };
}

/** Lettered or numbered steps written inline ("a) read my work; b) send a thoughtful email …"). */
export function inlineSteps(section) {
  const markers = [...String(section).matchAll(/(?:^|[\s;:,])([a-h]|[1-9])[).]\s+/g)];
  if (markers.length < 2) return [];
  const sequence = markers.map(match => match[1]);
  const ordered = sequence.every((value, index) => !index || value.charCodeAt(0) === sequence[index - 1].charCodeAt(0) + 1);
  if (!ordered) return [];
  return markers.map((match, index) => {
    const start = match.index + match[0].length;
    const end = index + 1 < markers.length ? markers[index + 1].index : section.length;
    return clip(section.slice(start, end).replace(/[;,.\s]+$/, ''), 220);
  }).filter(step => words(step) >= 2);
}

// ---------- page structure: headings and the lists under them ----------

const HEADING_KINDS = [
  ['ai', /\b(?:AI|LLMs?|ChatGPT|generative)\b/],
  ['antipatterns', /\b(?:ignored?|won['’]t|will not|avoid|don['’]t|do not|mistakes?|red flags?|what not|pet peeves?|turn[- ]offs?|get (?:your|an) e-?mail ignored)\b/i],
  ['triggers', /\b(?:reply|respond|stand out|makes? (?:me|a|the) difference|what makes|want to see|tips?|catch my (?:eye|attention)|get my attention|what I look for in (?:an? )?e-?mails?)\b/i],
  ['archetypes', /\b(?:profiles?|succeed|ideal|who (?:should|I am looking|I'?m looking)|candidates?|backgrounds?|qualifications?|what I look for|looking for)\b/i],
  ['values', /\b(?:values?|qualities|culture|principles|norms|ethos|philosophy|expectations)\b/i],
  ['agenda', /\b(?:research (?:areas?|interests?|directions?|questions?|topics?|themes?|projects?|agenda|focus)|currently (?:interested|working|exploring)|what we (?:do|work on|study)|open (?:questions|problems)|current projects)\b/i],
  ['mentorship', /\b(?:mentor(?:ship|ing)?|advising|how I advise|management style|what (?:to|you can) expect)\b/i],
  ['steps', /\b(?:steps?|how to (?:apply|join)|process|before (?:you )?(?:e-?mail|apply|contact|reaching)|joining|join (?:my|our|the) (?:lab|group)|prospective|work(?:ing)? with me|for (?:prospective )?students|applying|apply)\b/i],
];

function isHeading(section, next = '') {
  const text = section.trim();
  if (!text || text.length > 95 || words(text) > 13) return false;
  if (/[.;]\s*$/.test(text) && !/:\s*$/.test(text)) return false;
  if (/^\W*(?:home|menu|search|skip|contact|email|phone|office)\b/i.test(text)) return false;
  // "Label: description" lines are list items, not headings, unless nothing follows the colon.
  if (/^[^:]{2,60}:\s*\S/.test(text) && words(text.split(':').slice(1).join(':')) > 3) return false;
  return words(next) >= 4 || /[:?]\s*$/.test(text);
}

/** Group a page's sections under the headings that introduce them. */
export function groupByHeading(sections) {
  const groups = [];
  let current = { heading: '', kind: '', items: [] };
  sections.forEach((section, index) => {
    if (isHeading(section, sections[index + 1])) {
      if (current.heading || current.items.length) groups.push(current);
      const kind = HEADING_KINDS.find(([, pattern]) => pattern.test(section))?.[0] ?? '';
      current = { heading: clip(section, 120), kind, items: [] };
    } else current.items.push(section);
  });
  if (current.heading || current.items.length) groups.push(current);
  return groups;
}

const RESEARCH_SENTENCE = /\b(?:(?:my|our|her|his|their) (?:current |recent |ongoing )?(?:research|work|lab|group)\b[^.]{0,40}\b(?:focus(?:es)? on|cent(?:er|re)s on|examines|studies|develops|explores|investigates|addresses|spans|lies at|aims to|seeks to|is (?:on|about|at the intersection))\b|\b(?:I|we|she|he|they) (?:currently |also |primarily )?(?:study|studies|develop|develops|build|builds|design|designs|investigate|investigates|examine|examines|explore|explores|work on|works on|focus on|focuses on|am interested in|are interested in|is interested in)\b|\bI['’]?m (?:especially |particularly |currently )?interested in\b)/i;
const VALUE_SENTENCE = /\b(?:I|we) (?:value|care (?:deeply )?about|believe (?:in|that)|prioriti[sz]e|expect (?:students|members))\b/i;
const MENTOR_SENTENCE = /\b(?:I|we|my|our)\b[^.]{0,60}\b(?:mentor(?:ing|ship)?|advis(?:e|ing|ees?)|former students|alumni|graduated students|went on to)\b/i;
const ARCHETYPE_SENTENCE = /\b(?:ideal (?:candidates?|students?)|successful (?:applicants?|students?|candidates?)|I (?:look|am looking|'m looking) for (?:students|people|applicants) (?:who|with)|students (?:who|with) (?:a )?(?:strong|solid|background)|strong (?:background|foundation|skills) in|(?:experience|background) in [^.]{3,60} (?:is|are) (?:helpful|required|preferred|a plus|desirable))\b/i;
const ANTI_SENTENCE = /\b(?:generic|template[sd]?|mass[- ]e-?mails?|copy[- ]paste\w*|will (?:be )?ignored?|won['’]t (?:read|respond|reply)|keyword(?:s| matches?)|resume dump|credential)\b/i;
const TRIGGER_SENTENCE = /\b(?:I (?:love|appreciate|enjoy|like) (?:to (?:see|hear|read)|when|e-?mails? that)|stand out|catch(?:es)? my (?:attention|eye)|I['’]?m (?:much )?(?:more )?likely to (?:reply|respond)|makes? me want to (?:reply|respond))\b/i;
const SPECIAL_SENTENCE = /^\W*(?:for|if you are(?: an?)?)\s+(?:slac|small liberal arts|liberal arts|advisors?|recommenders?|undergrad\w*|master['’]?s|international|underrepresented|first[- ]gen\w*|veterans?)\b|\b(?:underrepresented|first[- ]generation|small liberal arts college|SLAC|underserved)\b/i;
const FUNDING_SENTENCE = /\b(?:fully[- ]funded|stipend|tuition|assistantships?|fellowships?|funding|funded)\b/i;
const QUOTED = /[“"]([A-Za-z][A-Za-z' -]{3,48})[”"]/g;

function itemFrom(section, url) {
  const [title, ...rest] = section.split(/:\s+/);
  if (rest.length && words(title) <= 8 && words(rest.join(': ')) >= 3) return { title: clip(title.replace(/^[^\p{L}\p{N}]+/u, ''), 80), text: clip(rest.join(': ')), url };
  return { title: '', text: clip(section.replace(/^[^\p{L}\p{N}“"(]+/u, '')), url };
}

/** Read one PI page (profile, lab, recruiting or "join us") into structured expectations. */
export function extractPage(sections, url = '', kind = 'page') {
  const groups = groupByHeading(sections);
  const warnings = new Set(groups.filter(group => group.kind === 'antipatterns').flatMap(group => group.items));
  const elsewhere = new Set(groups.filter(group => OTHER_POPULATION.test(group.heading) || /\b(?:outside of|visiting|visitors|staff)\b/i.test(group.heading))
    .flatMap(group => group.items));
  const out = {
    url, kind, recruiting: recruitingDetail(sections, url), rules: ruleHits(sections, url, warnings), contact: contactHits(sections, url, elsewhere),
    ai: aiStance(sections, url), steps: [], agenda: [], questions: [], archetypes: [], values: [], antipatterns: [], triggers: [],
    special: [], funding: [], mentorship: [], concepts: [],
  };
  for (const group of groups) {
    const items = group.items.filter(item => words(item) >= 3).slice(0, 14);
    if (group.kind && ['agenda', 'archetypes', 'values', 'antipatterns', 'triggers', 'mentorship'].includes(group.kind)) {
      out[group.kind].push(...items.map(item => itemFrom(item, url)));
    }
    if (group.kind === 'steps') {
      for (const item of items) {
        const inline = inlineSteps(item);
        if (inline.length) out.steps.push(...inline.map(text => ({ text, url })));
      }
    }
  }
  // Sentence-level scans skip sections that sit under a heading with a different purpose ("What gets you ignored").
  const owner = new Map(groups.flatMap(group => group.items.map(item => [item, group.kind])));
  for (const section of sections) {
    const kind = owner.get(section) ?? '';
    const free = !kind || kind === 'agenda';
    const inline = inlineSteps(section);
    if (inline.length && /\bsteps?\b|\bplease\b|\bbefore\b/i.test(section)) out.steps.push(...inline.map(text => ({ text, url })));
    if (/^how might we\b/i.test(section.trim()) || /\bhow might we\b[^?]{5,200}\?/i.test(section)) out.questions.push({ text: clip(section), url });
    if (free && RESEARCH_SENTENCE.test(section) && !FUNDING_SENTENCE.test(section) && words(section) >= 8 && words(section) <= 80) out.agenda.push({ title: '', text: clip(section), url });
    if (free && VALUE_SENTENCE.test(section)) out.values.push(itemFrom(section, url));
    if ((free || kind === 'mentorship') && MENTOR_SENTENCE.test(section) && words(section) >= 6) out.mentorship.push({ text: clip(section), url });
    if (free && ARCHETYPE_SENTENCE.test(section)) out.archetypes.push(itemFrom(section, url));
    if (free && ANTI_SENTENCE.test(section) && AI_APPLICANT.test(section)) out.antipatterns.push(itemFrom(section, url));
    if (free && TRIGGER_SENTENCE.test(section)) out.triggers.push(itemFrom(section, url));
    if (SPECIAL_SENTENCE.test(section) && words(section) >= 6) out.special.push({ text: clip(section), url });
    if (FUNDING_SENTENCE.test(section) && (PHD.test(section) || /\b(?:students?|positions?)\b/i.test(section))) out.funding.push({ text: clip(section), url });
    for (const match of section.matchAll(QUOTED)) {
      const term = match[1].trim();
      if (words(term) >= 2 && words(term) <= 5 && !/[.?!]/.test(term)) out.concepts.push({ text: term, url });
    }
  }
  for (const key of ['steps', 'agenda', 'questions', 'archetypes', 'values', 'antipatterns', 'triggers', 'special', 'funding', 'mentorship', 'concepts']) {
    out[key] = unique(out[key]).slice(0, key === 'agenda' ? 10 : 8);
  }
  return out;
}

/** Merge the pages read for one PI into a single expectations record. */
export function mergePages(pages, checkedAt = new Date().toISOString()) {
  const read = pages.filter(page => page && !page.error && !page.notNamed);
  const take = (key, limit = 8) => unique(read.flatMap(page => page[key] ?? [])).slice(0, limit);
  const contact = {
    discouraged: unique(read.flatMap(page => page.contact?.discouraged ?? [])).slice(0, 3),
    welcome: unique(read.flatMap(page => page.contact?.welcome ?? [])).slice(0, 3),
    conditional: unique(read.flatMap(page => page.contact?.conditional ?? [])).slice(0, 3),
  };
  const stances = read.map(page => page.ai).filter(Boolean);
  const order = ['strict', 'conditional', 'permissive', 'unknown'];
  const ai = {
    level: order.find(level => stances.some(stance => stance.level === level)) ?? 'unknown',
    snippets: unique(stances.flatMap(stance => stance.snippets ?? [])).slice(0, 4),
  };
  return {
    checkedAt,
    pages: pages.map(page => ({
      url: page.url, kind: page.kind, status: page.error ? 'unreachable' : page.notNamed ? 'notNamed' : 'read', message: page.error || page.message || undefined,
    })),
    recruiting: {
      statements: unique(read.flatMap(page => page.recruiting?.statements ?? [])).slice(0, 8),
      posted: read.map(page => page.recruiting?.posted).find(Boolean) ?? '',
      deadline: read.map(page => page.recruiting?.deadline).find(Boolean) ?? '',
    },
    contact: {
      policy: contact.discouraged.length ? (contact.welcome.length ? 'conditional' : 'discouraged')
        : contact.conditional.length ? 'conditional' : contact.welcome.length ? 'welcome' : 'unknown',
      ...contact,
    },
    ai, rules: unique(read.flatMap(page => page.rules ?? []), item => `${item.id}|${item.text.toLowerCase()}`).slice(0, 10),
    steps: take('steps'), agenda: take('agenda', 10), questions: take('questions', 6), archetypes: take('archetypes'), values: take('values'),
    antipatterns: take('antipatterns'), triggers: take('triggers'), special: take('special', 4), funding: take('funding', 4),
    mentorship: take('mentorship', 4), concepts: take('concepts', 10),
  };
}

// ---------- links worth following from a PI's page ----------

const STRONG_LINK = /\b(?:join(?:ing)?(?: us| the lab| my lab| our lab)?|prospective(?: students?| ph\.?d)?|openings?|open positions?|positions?|opportunities|recruit\w*|work(?:ing)? with me|for (?:prospective )?students|apply|applying|read (?:this )?before)\b/i;
const MEDIUM_LINK = /\b(?:faq|contact|advising|students|mentoring|lab culture|lab manual|expectations)\b/i;
const RESEARCH_LINK = /\b(?:research|projects?|agenda)\b/i;
const STRONG_PATH = /(?:join|prospective|opening|position|opportunit|recruit|apply|work-?with|for-students|students)/i;
const SKIP_LINK = /\.(?:pdf|docx?|pptx?|zip|png|jpe?g|gif|mp4)(?:$|\?)|\b(?:calendar|news|events?|talks?|teaching|courses?|blog|twitter|linkedin|scholar\.google|github\.com\/[^/]+$)\b|\/(?:user\/)?(?:login|log-in|signin|sign-in|sso|cas|shibboleth|auth)\b/i;
export const hostingPlatforms = /(?:^|\.)(?:wixsite\.com|sites\.google\.com|github\.io|squarespace\.com|wordpress\.com|notion\.site|webflow\.io|netlify\.app|vercel\.app|weebly\.com|gitlab\.io|hcommons\.org)$/i;

// One site per host: on a university domain a lab subdomain and the registrar are different sites.
function siteKey(url) {
  const host = url.hostname.replace(/^www\./, '');
  if (hostingPlatforms.test(host)) return `${host}${url.pathname.split('/').slice(0, 2).join('/')}`;
  return host;
}

/** Links on a PI page that likely lead to recruiting, "join us" or FAQ pages on the same site, best first. */
export function findJoinLinks(html, pageUrl, limit = 3) {
  const base = pageUrl instanceof URL ? pageUrl : new URL(pageUrl);
  const found = new Map();
  const anchors = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi;
  for (const match of String(html).matchAll(anchors)) {
    const raw = (match[1] || match[2] || match[3] || '').replace(/&amp;/g, '&');
    if (!raw || raw.startsWith('#') || /^(?:mailto|tel|javascript):/i.test(raw)) continue;
    let url;
    try { url = new URL(raw, base); } catch { continue; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) continue;
    url.hash = '';
    if (siteKey(url) !== siteKey(base) || url.href.replace(/\/$/, '') === base.href.replace(/\/$/, '')) continue;
    const label = match[4].replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    if (SKIP_LINK.test(url.href) || label.length > 80) continue;
    const score = (STRONG_LINK.test(label) ? 4 : 0) + (STRONG_PATH.test(url.pathname) ? 3 : 0) + (MEDIUM_LINK.test(label) ? 2 : 0)
      + (RESEARCH_LINK.test(label) && !STRONG_LINK.test(label) ? 1 : 0);
    if (score < 2) continue;
    const key = `${url.hostname}${url.pathname}`.replace(/\/$/, '');
    if (!found.has(key) || found.get(key).score < score) found.set(key, { url: url.href, label: label.slice(0, 60), score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

const PROFILE_PATH = /\/(?:people|faculty|directory|profiles?|staff|person|bio|team|our-people|members|experts?|fac)\//i;
const PERSONAL_LABEL = /\b(?:personal|lab|group|research|my|home)?\s*(?:web\s*-?\s*site|home\s*page|webpage|web page)\b|^\s*(?:lab|lab site|group|website|homepage|personal page|lab page|research group)\s*$/i;
const SOCIAL = /(?:twitter\.com|\/\/x\.com|linkedin\.com|facebook\.com|instagram\.com|scholar\.google|youtube\.com|bsky\.app|orcid\.org|researchgate\.net|semanticscholar\.org|dblp\.|github\.com|mastodon|threads\.net|wikipedia\.org|doi\.org|arxiv\.org)/i;
/** A department or directory profile (as opposed to a PI's own personal or lab site). */
export function isProfilePage(url) {
  try {
    const { hostname, pathname } = url instanceof URL ? url : new URL(url);
    return PROFILE_PATH.test(`${pathname}/`) && !pathname.startsWith('/~') && !hostingPlatforms.test(hostname);
  } catch { return false; }
}

/**
 * Links from a department profile to the PI's own website or lab site, best first. With `strict` (a listing or program
 * page that covers many people) only links that carry the PI's surname in their address or text are followed.
 */
export function findPersonalLinks(html, pageUrl, name, limit = 2, { strict = false } = {}) {
  const base = pageUrl instanceof URL ? pageUrl : new URL(pageUrl);
  const parts = fold(name).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
  const last = parts.at(-1) ?? '';
  const found = new Map();
  const anchors = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi;
  for (const match of String(html).matchAll(anchors)) {
    const raw = (match[1] || match[2] || match[3] || '').replace(/&amp;/g, '&');
    if (!raw || raw.startsWith('#') || /^(?:mailto|tel|javascript):/i.test(raw)) continue;
    let url;
    try { url = new URL(raw, base); } catch { continue; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || SOCIAL.test(url.href) || SKIP_LINK.test(url.href)) continue;
    url.hash = '';
    if (url.href.replace(/\/$/, '') === base.href.replace(/\/$/, '')) continue;
    const label = match[4].replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    const where = fold(`${url.hostname}${url.pathname}`);
    const named = last.length >= 4 && where.includes(last);
    const labelled = PERSONAL_LABEL.test(label) && label.length <= 40;
    const sameSite = url.hostname === base.hostname;
    const institution = host => host.split('.').slice(-2).join('.');
    const sameInstitution = institution(url.hostname) === institution(base.hostname);
    // Within the institution, only a page under the person's name is theirs (the department's own profile pages
    // excluded); elsewhere a "website" link or their name in the address is. A bare homepage is never personal.
    if (url.pathname.replace(/\/$/, '') === '' && !fold(url.hostname).includes(last)) continue;
    if (strict) {
      if (!(named || (last.length >= 4 && fold(label).includes(last)))) continue;
    } else if (sameInstitution ? !(named && !(sameSite && PROFILE_PATH.test(`${url.pathname}/`))) : !(labelled || named)) continue;
    const score = (labelled ? 4 : 0) + (named ? 3 : 0) + (sameSite ? 0 : 1);
    const key = `${url.hostname}${url.pathname}`.replace(/\/$/, '');
    if (!found.has(key) || found.get(key).score < score) found.set(key, { url: url.href, label: label.slice(0, 60), score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

const INSTITUTIONAL = /\.(?:edu|gov|ac\.[a-z]{2}|edu\.[a-z]{2})$/i;
const AGGREGATORS = /(?:^|\.)(?:openalex\.org|scholar\.google\.[a-z.]+|orcid\.org|semanticscholar\.org|researchgate\.net|dblp\.org|linkedin\.com)$/i;
// Hosts that serve many unrelated people's sites under one name.
const SHARED_HOSTS = /^(?:sites\.google\.com|hcommons\.org|(?:www\.)?notion\.so)$/i;
const ROOT_PATH = /^\/?(?:index\.html?)?$/i;
const nameParts = name => fold(name).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);

/** A catalog address that names a record in a research database rather than a page about the person. */
export function isAggregator(url) {
  try { return AGGREGATORS.test((url instanceof URL ? url : new URL(url)).hostname); } catch { return false; }
}

/**
 * Whether a page belongs to one person (their profile, homepage or lab site) rather than listing many people. Pages
 * that list many people are read only where they name the person, and only links naming the person are followed.
 */
export function aboutPerson(html, pageUrl, name, homeHosts = new Set()) {
  const url = pageUrl instanceof URL ? pageUrl : new URL(pageUrl);
  const parts = nameParts(name);
  const last = parts.at(-1) ?? '';
  const where = fold(`${url.hostname}${url.pathname}`);
  if (homeHosts.has(url.hostname) || url.pathname.startsWith('/~') || parts.some(part => part.length >= 4 && where.includes(part))) return true;
  const text = String(html);
  const heading = fold(`${/<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1] ?? ''} ${/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(text)?.[1] ?? ''}`.replace(/<[^>]*>/g, ' '));
  if (last.length >= 3 && new RegExp(`\\b${last}\\b`).test(heading.replace(/[^a-z ]/g, ' '))) return true;
  // A lab's own subdomain (langcog.stanford.edu) at its root is the lab's site. Any other page on a university, hospital
  // or company host is someone else's until the catalog or the PI's own profile links to it.
  return !/^www\./i.test(url.hostname) && url.hostname.split('.').length >= 3 && ROOT_PATH.test(url.pathname) && !SHARED_HOSTS.test(url.hostname);
}

/**
 * Hosts that are the person's own site according to the catalog: a host carrying their name, a lab subdomain at its
 * root, or a non-university site that is not a directory profile. A department host is never one, even when a profile
 * on it carries the name.
 */
export function homeHostsFor(name, urls) {
  const parts = nameParts(name).filter(part => part.length >= 4);
  const hosts = new Set();
  for (const raw of urls) {
    let url;
    try { url = new URL(raw); } catch { continue; }
    if (AGGREGATORS.test(url.hostname) || SHARED_HOSTS.test(url.hostname)) continue;
    const root = ROOT_PATH.test(url.pathname);
    const named = parts.some(part => fold(url.hostname).includes(part));
    const labRoot = root && !/^www\./i.test(url.hostname) && url.hostname.split('.').length >= 3;
    const personalSite = !INSTITUTIONAL.test(url.hostname) && (root || !PROFILE_PATH.test(`${url.pathname}/`));
    if (named || labRoot || personalSite) hosts.add(url.hostname);
  }
  return hosts;
}

/**
 * A site the PI's own profile links to as theirs ("Lab website"): trusted as their site when it is off the university
 * domain and the link points at the site itself rather than a page deep inside a large organization's site.
 */
export function personalHost(url, name) {
  const value = url instanceof URL ? url : new URL(url);
  if (INSTITUTIONAL.test(value.hostname) || SHARED_HOSTS.test(value.hostname) || AGGREGATORS.test(value.hostname)) return false;
  const depth = value.pathname.split('/').filter(Boolean).length;
  return depth <= 1 || nameParts(name).some(part => part.length >= 4 && fold(`${value.hostname}${value.pathname}`).includes(part));
}

/** A same-site page that only forwards visitors (meta refresh or a script redirect) to its real address. */
export function clientRedirect(html, pageUrl) {
  const text = String(html);
  if (text.length > 6000) return '';
  const meta = /<meta[^>]+http-equiv\s*=\s*["']?refresh["']?[^>]*content\s*=\s*["'][^"']*url\s*=\s*([^"'>\s]+)/i.exec(text)?.[1];
  const script = /location\.(?:replace|assign)\(\s*["']([^"']+)["']|location\.href\s*=\s*["']([^"']+)["']|var\s+u\s*=\s*["'](https:[^"']+)["']/i.exec(text);
  const target = meta || script?.[1] || script?.[2] || script?.[3];
  if (!target) return '';
  try {
    const url = new URL(target, pageUrl);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url.href : '';
  } catch { return ''; }
}

// ---------- program and graduate-school policy on applicants' AI use ----------

const POLICY_AI = /\b(?:generative (?:AI|artificial intelligence)|AI(?:-| )?(?:tools?|generated|assisted|writing)?|ChatGPT|large language models?|artificial intelligence|LLMs?)\b/;
const POLICY_SCOPE = /\b(?:applications?|applicants?|statements?|essays?|personal statements?|writing samples?|materials|admissions?|letters?)\b/i;
const PROHIBIT = /\b(?:may not|must not|cannot|can['’]t|should not|shall not|not (?:be )?(?:permitted|allowed|acceptable)|prohibit\w*|forbidden|violat\w*|misrepresent\w*|not (?:your|their) own|grounds for (?:rejection|revocation|dismissal)|revok\w*|rescind\w*)\b/i;
const ALLOW = /\b(?:may (?:use|be used)|can (?:use|be used)|permitted|allowed|acceptable|appropriate)\b/i;
const CAPABILITIES = [
  ['brainstorming', /\bbrainstorm\w*|\bideas?\b|\btopic\w*/i],
  ['outlining', /\boutlin\w*|\bstructur\w*/i],
  ['drafting', /\bdraft\w*|\bwrit(?:e|ing|ten)\b|\bgenerat\w*|\bcompos\w*|\bsubstantive\b/i],
  ['editing', /\bgrammar|\bspell\w*|\bproofread\w*|\bedit\w*|\bpolish\w*|\btranslat\w*/i],
];

/** Classify what a program or graduate school allows applicants to do with AI in their materials. */
export function programAiPolicy(sections, url = '') {
  const capabilities = {};
  const snippets = [];
  let prohibited = 0;
  let allowed = 0;
  let disclosure = false;
  for (const section of sections) {
    if (!POLICY_AI.test(section) || !POLICY_SCOPE.test(section) || words(section) < 6) continue;
    const no = PROHIBIT.test(section);
    const yes = ALLOW.test(section) && !no;
    if (/\b(?:disclos\w*|acknowledg\w*|attest\w*|certif\w*|cite|citation)\b/i.test(section)) disclosure = true;
    if (!no && !yes && !disclosure) continue;
    snippets.push({ text: clip(section), url });
    if (no) prohibited++;
    if (yes) allowed++;
    for (const [id, pattern] of CAPABILITIES) {
      if (!pattern.test(section)) continue;
      const value = no ? 'prohibited' : 'allowed';
      capabilities[id] = capabilities[id] && capabilities[id] !== value ? 'conflicting' : value;
    }
  }
  const level = prohibited && allowed ? 'conditional' : prohibited ? 'prohibited' : allowed ? 'allowed' : disclosure ? 'conditional' : 'unknown';
  return { level, capabilities, disclosure, snippets: unique(snippets).slice(0, 4) };
}

// ---------- guidance that applies when a PI has not written their own ----------

export const generalGuidance = {
  steps: [
    'Read one or two of their papers from the last four years yourself, not through a summary.',
    'Send a short email only if their page welcomes it, and make it engage with that work.',
    'Name them in your statement of purpose and engage with one idea, not a keyword list.',
    'After you submit, send a one-line note that your application is in, if they invite contact.',
  ],
  antipatterns: [
    'A formula email: introduction, GPA and credentials, a few paper titles and keywords, then a list of unrelated projects.',
    'Naming a paper without showing what you understood, questioned or found interesting in it.',
    'An email entirely about your work, with no reasoning about fit with theirs.',
    'No answer to why a PhD, why these problems, why now, and why this adviser.',
    'Text that would work unchanged for fifty other professors.',
  ],
  triggers: [
    'Your own voice. Imperfect English with interesting thoughts beats polished, bland text.',
    'Two-way fit: what you hope to learn from them, what you bring, and how your skills transfer.',
    'How you grow: a setback, what you changed, and what you learned. No adversity story is required.',
    'Building on an idea: what it makes possible and where you would take it next, without manufactured disagreement.',
    'An interesting question about a recent paper. A good question can say more than a perfect answer.',
  ],
  values: ['Epistemic humility', 'Pride in the work', 'Intrinsic drive', 'Learning from missed takes', 'Constructive critique'],
};
