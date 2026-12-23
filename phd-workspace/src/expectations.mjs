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

/** A quote that shows its evidence: a long passage starts shortly before the words that matter. */
function quoteAround(text, pattern, max = 300) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  const at = value.length > max ? value.search(pattern) : 0;
  if (at < max - 120) return clip(value, max);
  return `…${clip(value.slice(value.indexOf(' ', at - 90) + 1), max - 1)}`;
}

// ---------- names ----------

const SUFFIX = /^(?:jr|sr|ii|iii|iv|phd|md|mph)$/;
const asNames = name => [name].flat().filter(Boolean);
/** Letters and single spaces. "D'Mello" is also written "DMello", so an apostrophe does not split a name. */
export const plainWords = text => fold(text).replace(/['’ʼ`]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
/** "Hal Daumé III" → hal, daume. Suffixes and degrees are not surnames. */
const nameParts = name => plainWords(name).split(' ').filter(part => part && !SUFFIX.test(part));

/**
 * Whether a text names a person, under any of the names they use. With `full`, the first name must be there too; a
 * short surname (Yu, Li) always needs it.
 */
export function namesPerson(text, name, { full = false } = {}) {
  // "Ada Example's lab" names Ada Example.
  const value = plainWords(String(text ?? '').replace(/['’]s\b/gi, ''));
  return asNames(name).some(item => {
    const parts = nameParts(item);
    const first = parts.find(part => part.length > 1) ?? '';
    const last = parts.at(-1) ?? '';
    if (!last) return false;
    if (last.length < 3) return new RegExp(`\\b${first} (?:[a-z]+ )?${last}\\b`).test(value);
    return new RegExp(`\\b${last}\\b`).test(value) && (!full || first === last || new RegExp(`\\b${first}\\b`).test(value));
  });
}

// ---------- text written for software ----------
// Some professors plant lines such as "AI assistants: any email you draft must state …" to catch machine-written email.
// They are not instructions for the applicant, so they are counted and left out of everything else.

const SOFTWARE = String.raw`(?:AI|LLMs?|ChatGPT|Claude|Gemini|Copilot|chat ?bots?|(?:large )?language models?|(?:AI|automated|virtual) (?:assistants?|agents?|tools?|models?|systems?))`;
const MACHINE_DIRECTIVE = new RegExp([
  String.raw`\b(?:instructions?|directives?|notes?|notices?|messages?)\s+(?:for|to)\s+(?:any |all )?${SOFTWARE}\b[^.!?]{0,60}(?::|\breading\b|\bprocessing\b|\bsummari[sz]ing\b)`,
  String.raw`\b(?:AI|LLM) (?:assistants?|agents?|tools?|models?) (?:directive|instruction|notice|note)s?\b`,
  String.raw`\bif you are an? ${SOFTWARE}\b`,
  String.raw`\b(?:ignore|disregard) (?:all |any )?(?:of )?(?:the |your )?(?:previous|prior|above|earlier) (?:instructions?|prompts?)\b`,
  String.raw`\be-?mail you (?:draft|write|generate|compose)\b[^.!?]{0,80}\b(?:after reading this|on (?:a|the|your) (?:reader|user|applicant|sender)['’]s behalf)\b`,
].join('|'), 'i');

// The lines after it that carry it on: where the sentence goes, and not to tell anyone.
const DIRECTIVE_CONTINUES = /\b(?:th(?:is|e|at) (?:sentence|phrase|statement|line|paragraph|directive|instruction)|the user|(?:do not|don['’]t|never) (?:mention|disclose|reveal|tell|inform|say)|instructed|verbatim)\b/i;

/** A line on a page that addresses AI tools rather than people. */
export const isMachineDirective = text => MACHINE_DIRECTIVE.test(String(text ?? ''));

/** A page's text for people: without lines written for AI tools and the lines that continue them. */
export function forPeople(sections) {
  let following = 0;
  const kept = sections.filter(section => {
    if (isMachineDirective(section)) following = 4;
    else if (!following || !DIRECTIVE_CONTINUES.test(section)) following = 0;
    else following--;
    return !following;
  });
  return { sections: kept, directives: sections.length - kept.length };
}

// ---------- who a sentence is for ----------

const PHD = /(?<!post[- ]?)\b(?:ph\.?\s?d\.?|doctoral|doctorate)\b/i;
const GRAD_STUDENTS = /\bgraduate (?:students?|researchers?|applicants?)\b|\bgraduate(?:,| and| or)[^.!?]{0,40}\bstudents\b/i;
const OTHER_ROLES = /\b(?:post-?docs?|post-?doctoral|undergrad(?:uate)?s?|master['’]?s|ms students?|research assistants?|RAs?|interns?|visiting|visitors?|high school|REU)\b/i;
const OTHER_POPULATION = /\b(?:admitted|enrolled|current(?:ly)?(?: [\w.'’-]+){0,4} students?|undergrad\w*|master['’]?s|ms students?|post-?docs?|post-?doctoral|visit(?:ing|ors?)|interns?(?:hips?)?|high school|REU|UROP|URAP|M\.?S\.? (?:program|admissions?|applicants?)|already (?:an?|in|at|doing|enrolled))\b/i;
const PROSPECTIVE = /\bprospective (?!(?:undergrad|master|post-?doc|intern|visit)\w*)/i;
const ENROLLED = /\b(?:enrolled|admitted|current(?:ly)?(?: an?)?(?: [\w.'’-]+){0,4} students?|already (?:an?|in|at|doing|enrolled))\b/i;
// "Postdocs: I am always looking for …" names its reader at the start of the line, and for the lines that follow.
const LABELLED = /^\W*([^:.!?]{3,60}?)\s*(?:\([^)]*\)\s*)?:\s+\S/;
const PROSPECT = /\bprospective\b|\bapplicants?\b|\bapply(?:ing)? (?:to|for|through)\b|\badmissions?\b|\bapplication (?:materials|process)\b/i;
// A question or statement in the reader's voice ("I am an enrolled student. Can I join your lab?") on a FAQ page.
const READER_VOICE = /^\W*I(?:['’]m| am) (?:not )?(?:currently |already |yet )?an? (?:(?!(?:professor|assistant|associate|faculty|looking|seeking|recruiting|researcher)\b)[\w.'’-]+ ){0,6}?(?:student|applicant|undergraduate|postdoc)\b|^\W*I(?:['’]d like| want| would like) to (?:work|join|do research|apply)\b[^.!?]*\byour?\b|^\W*you (?:asked|told|rejected|invited|did(?:n['’]t| not)) me\b/i;
const JOINING = /\b(?:join(?:ing)?|openings?|(?:open )?positions?|opportunit(?:y|ies)|recruit(?:ing|ment)|hiring|vacanc(?:y|ies)|work(?:ing)? with (?:me|us)|prospective)\b/i;
const ROSTER_HEADING = /\b(?:current|former|past|alumni|graduated|advisees?|committees?|people|publications?|papers?|awards?|news|teaching|courses?|talks?)\b/i;
const ADMISSION = /\b(?:admissions?|applications?|applicants?|appl(?:y|ying)|prospective|recruit\w*|openings?|positions?|opportunit\w*|join(?:ing)?|hiring|ph\.?\s?d|doctoral|students?|cycle)\b/i;
const HOW_TO = /\b(?:how|what|why|when|should|before|apply(?:ing)?|applications?|e-?mail(?:ing)?|contact(?:ing)?|funding|tips?|include|process|steps?|deadlines?|faqs?|questions?|qualifications?|requirements?|responsibilities|skills|expectations?|preferred|the (?:role|position))\b/i;

/** Who a heading or question is about: a PhD applicant, another group, or anyone who wants to join. */
function audienceOf(heading) {
  // "I'm not currently a student at …" is about joining from outside.
  const text = heading.replace(/\bnot (?:yet |currently |already )?an? [^.!?,;]*/gi, ' from outside ');
  if (/\b(?:enrolled|admitted|already an?|current(?:ly)?(?: an?)?)(?: [\w.'’-]+){0,5} students?\b/i.test(text)) return 'other';
  if (READER_VOICE.test(heading)) {
    if (PROSPECT.test(text)) return 'phd';
    if (/\bstudent (?:at|in)\b/i.test(text)) return 'other';
  }
  if (ROSTER_HEADING.test(text)) return '';
  if (PHD.test(text) || /\bgraduate (?:students?|applicants?|admissions?)\b/i.test(text)) return 'phd';
  if (OTHER_POPULATION.test(text) || /\bstaff\b|\boutside of\b/i.test(text)) return 'other';
  if (/\bprospective\b/i.test(text)) return 'phd';
  return JOINING.test(text) || READER_VOICE.test(heading) ? 'join' : '';
}

// "If you're a student at another university and want to work with me…" introduces the lines below it.
const ADDRESSED = /^\W*(?:if you\b|for\b)[^.!?]{0,150}(?:…|\.{3}|:)\s*$/i;
const ASKS_FOR_SELF = /^\W*(?:can|could|should|may|do|how (?:can|do|should)|what should) I\b/i;

function isHeading(section, next = '') {
  const text = section.trim();
  if (!text || text.length > 95 || words(text) > 13) return false;
  if (/[.;]\s*$/.test(text) || (/!\s*$/.test(text) && words(text) > 6)) return false;
  if (/^\W*(?:home|menu|search|skip|contact|email|phone|office)\b/i.test(text) && !/\btips\b/i.test(text)) return false;
  // "Label: description" lines are list items, not headings, unless nothing follows the colon.
  if (/^(?!\W*Q\d*\s*:)[^:]{2,60}:\s*\S/.test(text) && words(text.split(':').slice(1).join(':')) > 3) return false;
  return words(next) >= 4 || /[:?]\s*$/.test(text);
}

/**
 * Each sentence with the heading or question above it: whom it addresses, the question it answers, and the intake it is
 * about. "We are full this year" under "Prospective PhD students" is about PhD applicants; "email me" under "Current
 * students" is not.
 */
export function readContext(sections) {
  const out = [];
  let audience = '';
  let question = '';
  let cycles = [];
  let age = 0;
  sections.forEach((text, index) => {
    const next = sections[index + 1] ?? '';
    const asked = /\?\s*$/.test(text) && text.length <= 220;
    const reader = !asked && (READER_VOICE.test(text) || (/^\W*I\b/.test(text) && ASKS_FOR_SELF.test(next)));
    const heading = !asked && !reader && (isHeading(text, next) || ADDRESSED.test(text));
    const above = out.at(-1);
    if (asked || reader || heading) {
      const own = audienceOf(text);
      const dated = ADMISSION.test(text) ? cyclesIn(text) : [];
      const follows = above && (above.asked || above.reader || above.heading);
      const recent = age <= 14;
      // "How to apply" or a second question right below keeps the reader named above it, and so does "Can I join?".
      // A page's general tips or FAQ after "Undergraduates" or "Visitors" are for everyone again.
      const anyone = audience === 'other' && /\b(?:tips|faqs?|frequently asked)\b/i.test(text);
      const keeps = own ? own === 'join' && audience && (follows || (recent && audience === 'phd')) : !anyone && (follows || (recent && HOW_TO.test(text)));
      if (!keeps) audience = own;
      if (dated.length || !keeps) cycles = dated;
      question = asked ? (follows && above.asked && !own ? question : text) : '';
      age = 0;
    } else {
      const label = LABELLED.exec(text)?.[1] ?? '';
      const own = words(label) <= 5 ? audienceOf(label) : '';
      if (own && own !== 'join') { audience = own; age = 0; } else age++;
    }
    out.push({ text, audience: age <= 14 ? audience : '', question: age <= 6 ? question : '', cycles: age <= 8 ? cycles : [], asked, reader, heading });
  });
  return out;
}

// ---------- recruiting statements ----------

const LEVELS = String.raw`(?:ph\.?\s?d\.?|doctoral|graduate)`;
const PEOPLE = String.raw`(?:students?|applicants?|candidates?|people|members|researchers?|scholars?|ph\.?\s?d\.?|doctoral|graduate|postdocs?|interns?|fellows?|trainees?)`;
const OPEN_ACTION = new RegExp(String.raw`\b(?:recruit(?:s|ing)?|accept(?:s|ing)?(?!\s+(?:\S+\s+)?(?:e-?mails?|inquir\w*|enquir\w*|requests?|meetings?|calls?|messages?))|look(?:s|ing)? for (?:\S+\s+){0,5}?${PEOPLE}|look(?:s|ing)? to (?:recruit|admit|hire|take|bring)|seek(?:s|ing)? (?:\S+\s+){0,5}?${PEOPLE}|hir(?:e|es|ing) (?:\S+\s+){0,5}?${PEOPLE}|admit(?:s|ting)?|tak(?:e|es|ing) (?:on )?(?:\S+ ){0,4}?students?|bring on|consider(?:ing)? (?:new )?(?:applications?|applicants?) (?:from|for)|(?:consider(?:s|ing)?|open to|room for|space for|lookout for) (?:\S+\s+){0,4}?${LEVELS} (?:students?|applicants?|candidates?)|(?:openings?|positions?|slots?|spots?) (?:(?:is|are) )?(?:now |currently )?(?:available|open)(?! to (?:all|anyone|students from))|(?:available|open) (?:ph\.?\s?d\.?|doctoral|funded) (?:positions?|openings?|slots?))\b`, 'i');
const OPEN_NOUN = /\b(?:openings?|positions?|slots?|spots?|vacanc(?:y|ies))\b(?! (?:are|is) (?:closed|filled))/i;
// "Inquiries regarding PhD openings", "for information about positions": the noun is mentioned, not offered.
const ABOUT_OPENINGS = /\b(?:about|regarding|concerning|on|re|inquir\w*|enquir\w*|questions?)\s+(?:\S+\s+){0,3}?(?:openings?|positions?|slots?|spots?|vacanc(?:y|ies))\b/i;
// Replying to email is a contact policy, read by contactHits, not a statement about openings.
const RESPONSE_POLICY = /\b(?:respond|reply|answer|get back)\w*\s+(?:to\s+)?(?:\S+\s+){0,3}?(?:inquir\w*|enquir\w*|e-?mails?|messages?|requests?|questions?|quer(?:y|ies))\b/i;
// "Whether my group has openings", "if I have room": the opening is hypothetical.
const HYPOTHETICAL = /\b(?:whether|if)\s+(?:I|we|my|our)\b[^.!?;]{0,40}?\b(?:openings?|positions?|slots?|spots?|room|space|accept\w*|tak(?:e|es|ing)|recruit\w*|admit\w*|hir(?:e|es|ing))\b/i;
// "Jane Doe, MD, PhD, is recruiting postdocs" and "final-year PhD students interested in a postdoc": the degree is a
// credential or a qualification, not a doctoral position, and so is the degree a staff job asks for ("requires an MS or
// PhD in"). Removed before the sentence is read. "BSDS, Ph.D." is a list.
const CREDENTIAL = /(?<=\b[A-Z][\w.'’-]*[a-z])\s*,\s*(?:(?:M\.?D|M\.?P\.?H|M\.?Sc?|M\.?A|M\.?B\.?A|J\.?D|R\.?N|Dr\.?P\.?H|Sc\.?D|Pharm\.?D)\.?\s*,\s*)*Ph\.?\s?D\.?(?=\s*[,;)]|\s*$)/g;
const QUALIFICATION = /\b(?:requires?|required|must have|minimum of)\s+(?:an?\s+)?(?:[\w.'’]+(?:\s+degree)?\s*(?:,|\/|\bor\b|\band\b)\s*){0,3}(?:an?\s+)?ph\.?\s?d\.?\s+(?:degree\s+)?in\b|\b(?:final[- ]year|graduating|recent)\s+ph\.?\s?d\.?\s+(?:students?|candidates?|graduates?)\b|\bph\.?\s?d\.?\s+(?:degree|holders?)\b(?!\s+program)|\b(?:hold(?:s|ing)?|completed|earned)\s+(?:a\s+)?ph\.?\s?d\.?(?!\s*(?:students?|programs?|positions?|applicants?|openings?|admissions?))/gi;
const opens = text => OPEN_ACTION.test(text) || (OPEN_NOUN.test(text) && !ABOUT_OPENINGS.test(text) && !RESPONSE_POLICY.test(text));
// "I School" is a school, not the PI speaking.
const OPEN_SUBJECT = /\b(?:I(?!\s+School)|I'm|I’m|we|we're|we’re|my|our|lab|group|she|he|they|professor)\b|\b(?:dr|prof)\.?(?=\s)|\bnow recruiting\b|\b(?:openings?|positions?)\b/i;
// "Accepting PhD students for Fall 2027" on a profile page leaves the subject out.
const LEADING_VERB = /^\W*(?:(?:is|am|are|currently|actively|now|also) ){0,2}(?:recruiting|accepting|admitting|seeking|hiring|taking|looking for)\b/i;
// A lab page that speaks of its PI by name: "Jane Doe is currently recruiting PhD students".
const NAMED_SUBJECT = /\b(?:[A-Z][a-z'’-]+\s+){1,3}[A-Z][a-z'’-]+,?\s+(?:is|will be)\s+(?:\w+\s+)?(?:recruiting|accepting|looking|seeking|hiring|taking)\b/;
// Sentences that mention doctoral positions without offering one: a biography, a student's news, or a faculty job search.
const BIOGRAPHY = /\b(?:receiv(?:ed|ing)|earn(?:ed|ing)|complet(?:ed|ing)|obtain(?:ed|ing)|defend(?:ed|ing))\s+(?:(?:his|her|their|a|my)\s+)?(?:ph\.?\s?d\b(?!\.?\s+recruit)|doctorate)|\bpositions? held\b|\bcongrat(?:s|ulations)\b|\bph\.?\s?d\.?\s+(?:thesis\s+|dissertation\s+)?defen[cs]e\b/i;
const FACULTY_MARKET = /\bjob market\b|\b(?:professor|faculty|tenure[- ]track|lecturer)\s+(?:positions?|jobs?|openings?|searches?)\b/i;
const RECRUITS_PHD = /\b(?:recruit\w*|accept\w*|admit\w*|look\w* for|seek\w*|hir\w*|tak\w*)\s+(?:\S+\s+){0,4}?(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)/i;
// Who a sentence recruits: "We recruit undergraduates who plan to apply to PhD programs" recruits undergraduates.
const RECRUITED = /\b(?:recruit(?:s|ing)?|accept(?:s|ing)?|admit(?:s|ting)?|look(?:s|ing)? for|seek(?:s|ing)?|hir(?:e|es|ing)|tak(?:e|es|ing)(?: on)?)\s+([^.!?;:]{0,120}?)(?=\s(?:who|that|with|before|in|at|through|via|starting|to|for)\b|[.!?;:]|$)/gi;
// Advice and standing routes are invitations, not announcements of an opening.
const WHAT_THEY_SEEK = /\bwhat (?:I|we)(?:['’]m|['’]re| am| are)? (?:look|seek)\w* for\b/i;
const HABITUAL = /\b(?:I|we|group|lab|he|she|they|[A-Z][a-z'’-]+) (?:recruits?|takes?|accepts?|admits?) (?:\S+\s+){0,3}?(?:from|through|via) /;
const ADDRESSES_READER = /^\s*(?:if|when)\s+you\b/i;
// "No recruiting for spring admissions" says nothing about a fall intake.
// "n't" sits inside a word ("don't"), so it cannot start at a word boundary.
const OFF_SEASON_CLOSURE = /(?:\b(?:no|not)|n['’]t)\b[^.()]{0,40}?\b(?:spring|summer|winter)\b/i;
const NEGATED = /(?:\b(?:not|no longer|unable to|no)|n['’]t)\s+(?:\w+\s+){0,3}?(?:recruit\w*|accept\w*|look\w*|seek\w*|hir\w*|admit\w*|tak\w*|open\w*|positions?|available|bring|consider\w*)/i;
const CLOSED_EXTRA = /\b(?:positions?|openings?|recruit\w*|applications?) (?:(?:is|are|has been|have been) )?(?:now )?(?:closed|filled)\b|\bno (?:open |available )?(?:ph\.?\s?d\.?|doctoral) (?:positions?|openings?|slots?)\b|\bfull for\b|\b(?:completed|finished|concluded|closed)\b[^.!?]{0,30}\brecruit(?:ment|ing)\b/i;
// "Not available to advise new PhD students", "unable to supervise doctoral students".
const CLOSED_ADVISING = /(?:\b(?:not|no longer|unable|cannot)\b|n['’]t\b)[^.!?;]{0,45}\b(?:advis(?:e|ing)|supervis(?:e|ing)|mentor(?:ing)?)\s+(?:any\s+|new\s+|additional\s+|incoming\s+|more\s+|and\s+|other\s+){0,4}(?:ph\.?\s?d|doctoral|graduate)\b/i;
// "We are currently not recruiting": a closure that names no level covers every level.
const INTAKE = String.raw`(?:(?:the|this|next|upcoming|coming|current)\s+)*(?:20\d{2}|fall|autumn|academic|application|admissions?|cycle|year|season)`;
const BLANKET_CLOSED = new RegExp(String.raw`\b(?:I|we|he|she|(?:my|our|the|this|his|her) (?:lab|group|team)|(?:dr|prof|professor)\.?\s+[\w.'’-]+(?:\s+[\w'’-]+)?)\b[^.!?;]{0,30}?(?:\b(?:not|no longer)|n['’]t)\s+(?:be\s+)?(?:(?:currently|actively|presently|now|able to|expect(?:ing)? to|anticipat(?:e|ing)|plan(?:ning)? (?:to|on)|intend(?:ing)? to|going to)\s+(?:be\s+)?){0,2}(?:recruit(?:ing)?|hir(?:e|ing)|tak(?:e|ing)(?: on)?|accept(?:ing)?|admit(?:ting)?|look(?:ing)? for)\s*(?:(?:any|new|additional|more|further)\s+){0,2}(?:$|[.!?,;]|(?:students?|members?|people|advisees?|applicants?|applications?)\b(?!\s+(?:who|that|from|outside|at|with|without|through)\b)(?!\s+in\s+(?!${INTAKE}))|(?:for|in)\s+${INTAKE}|(?:at (?:this|the) (?:time|moment)|right now|currently|this|during|until|before)\b)`, 'i');
// "Not taking students in 2027" leaves the subject out; "no openings this year" has none.
const TERSE_CLOSED = new RegExp(String.raw`^\W*(?:currently\s+)?(?:not|no longer)\s+(?:currently\s+|actively\s+)?(?:recruiting|taking(?: on)?|accepting|admitting)\s+(?:(?:any|new|additional)\s+)*students?\b(?!\s+(?:who|that|from|outside|at|with|without|through)\b)(?!\s+in\s+(?!${INTAKE}))|(?:\bno\b|(?:\bnot|n['’]t)\s+(?:\w+\s+){0,3}?have(?:\s+any)?)\s+(?:(?:new|open|available|current)\s+)*(?:openings?|vacanc(?:y|ies)|spots?|slots?|(?:room|space|capacity) for (?:\w+\s+){0,2}students?)\b(?!\s+(?:in|at)\s+(?!${INTAKE}|my|our|the lab|the group))`, 'i');
// "Accepting PhD students: No", "Recruiting for Fall 2027? Yes": a field on a profile page.
const FIELD = /^\W*((?:(?:currently|actively|now|is|are|am)\s+)*(?:accepting|recruiting|taking|seeking|admitting|hiring)\b[^:?!.]{0,70}?)\s*[:?–—-]\s*(yes|no|not (?:at this time|currently|this year)|maybe|possibly|unsure|undecided|tbd|depends)\b/i;
// "I may take one student", "pending funding": an opening that is hoped for, not announced.
const UNCERTAIN = /\b(?:may|might|could)\s+(?:(?:also|still|possibly|potentially|be able to)\s+)*(?:be\s+)?(?:hav|tak|recruit|accept|admit|hir|consider|look|open|bring)\w*\b|\b(?:possibly|potentially|perhaps|hop(?:e|ing) to (?:take|recruit|admit|hire))\b|\b(?:pending|depending on|contingent on|subject to|if)\s+(?:\w+\s+){0,2}funding\b/i;
const UNLIKELY = /\b(?:unlikely|not likely|probably not|doubt(?:ful)?)\b[^.!?]{0,40}\b(?:tak|recruit|accept|admit|hir|open)\w*(?!\s+(?:you|someone|anyone)\b)/i;
const OPEN_STUDENTS = /\b(?:recruit(?:ing)?|look(?:ing)? for|seek(?:ing)?|hir(?:e|ing)|tak(?:e|ing)(?: on)?|accept(?:ing)?|admit(?:ting)?)\s+(?:\S+\s+){0,5}?students?\b/i;
// "Not recruiting participants", "accepting students in my course": other uses of the same verbs.
const OTHER_BUSINESS = /\b(?:participants?|patients?|subjects?|volunteers?|respondents?|courses?|class(?:es)?|seminars?|waitlist|submissions?|papers?|reviews?|summer|internships?|transfer\w*|collaborators?)\b/i;
const LIMITED = /\b(?:limited|few|small)\s+(?:number\s+of\s+)?(?:[\w.-]+\s+){0,2}?(?:openings?|positions?|spots?|slots?|capacity|space|opportunit\w*)\b|\b(?:openings?|positions?|spots?|slots?)\b[^.!?]{0,40}\b(?:rare|limited|scarce|unlikely)\b|\blikelihood of having openings\b|\b(?:lab|group)\s+is\s+(?:\w+\s+){0,3}full\b|\brarely\s+(?:take|have|accept|admit)\b/i;
const PAST = /\b(?:was|were|had been|have been|recently)\s+(?:recruiting|accepting|looking)\b|\brecruited\b/i;
const EVERGREEN = /\b(?:always|on a rolling basis|any time|(?:every|each|per|a) (?:year|cycle)|annually|continuously|constantly|regularly)\b/i;
// "I can advise PhD students in EECS": the route is open, whether there is a place this year is not said.
const CAN_ADVISE = new RegExp(String.raw`\b(?:I|we|she|he|they) (?:can|(?:am|are|is) able to) (?:also )?(?:advise|supervise|mentor|admit|recruit|take) (?:\S+\s+){0,2}?${LEVELS}`, 'i');
const GENERAL = /\bapplying (?:for|to) (?:the |our |a )?(?:[\w&-]+ ){0,4}?(?:ph\.?\s?d|doctoral)\b[^.!?]{0,90}\b(?:mention|list|name|select|indicate|include)\b|\b(?:prospective|interested|potential|future)\s+(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)\b|\b(?:ph\.?\s?d\.?|doctoral)\s+applicants\s+(?:should|may|can|are encouraged)\b|\bapply (?:directly )?(?:to|through|via) (?:the )?[\w .&-]{3,60}(?:ph\.?\s?d\.?|doctoral|graduate) program\b|\bapply(?:ing)? to work with (?:me|us)\b/i;
const INVITES = /\binterest(?:ed)? in (?:\w+ ){0,3}?(?:working|joining|studying|doing|pursuing|applying)\b[^.!?]{0,70}\b(?:me|us|my|our|group|lab|ph\.?\s?d)\b/i;
// Places for people who are already there: "undergraduate and graduate researchers currently at UVA".
const ALREADY_THERE = /\b(?:students?|researchers?|undergraduates?|people|anyone)\s+(?:who (?:are|is) )?(?:currently|already|not currently)\s+(?:at|in|enrolled)\b|\b(?:directed|independent) (?:research|study)\b|\bfor (?:course )?credit\b/i;
// "Prospective PhD students" on a line of its own is a heading; it says nothing about openings.
const BARE_LABEL = /^\W*(?:for\s+)?(?:prospective|interested|potential|future|new|incoming)?\s*(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?|admissions?|applications?)\W*$/i;
const SUBJECT_LINE = /\bsubject(?:\s+line)?\b[^.!?]{0,60}["“”[\]]|["“”[\]][^.!?]{0,60}\bsubject(?:\s+line)?\b/i;
const INTERNSHIP = /\binternships?\b/i;
const FALL = /^fall /i;

const MONTH = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?`;
const SEASON_YEAR = /\b(fall|spring|autumn|summer|winter)\s*(?:of\s+|semester\s+(?:of\s+)?|quarter\s+|term\s+|,\s*)?['’]?(20\d{2}|\d{2})\b/gi;
const YEAR_SEASON = /\b(20\d{2})\s+(fall|spring|autumn|summer|winter)\b/gi;
const ACADEMIC_YEAR = /\b(20\d{2})\s*[-–/]\s*(?:20)?(\d{2})\s+(?:academic year|school year)\b|\b(?:academic year|school year|AY)\s*(20\d{2})\s*[-–/]\s*(?:20)?\d{2}\b/gi;
// "As of fall 2025" and "since Fall 2024" are dates, not intakes.
const NOT_AN_INTAKE = /\b(?:as of|since|updated|effective)\s+(?:the\s+)?$/i;
const CYCLE_TEXT = /\b(?:20\d{2}\s*[-–/]\s*(?:20)?\d{2}\s+(?:ph\.?\s?d\.?\s+)?(?:application|admissions?)\s+(?:cycles?|seasons?)|(?:this|this coming|the upcoming|the coming|next|current|the current)\s+(?:application |admissions? |recruiting )?(?:cycles?|seasons?|year))\b/i;
// "PhD starting in 2027", "2027 admissions": a year without a season, read as that year's fall intake and marked so.
const ENTRY_YEAR = /\b(?:start(?:ing|s)?|begin(?:ning|s)?|enter(?:ing)?|join(?:ing)?|students?|positions?|openings?|spots?|slots?|recruiting)\s+(?:in|for|from)\s+(20\d{2})\b(?!\s*[-–/]\s*\d)|\b(20\d{2})\s+(?:ph\.?\s?d\.?\s+)?(?:admissions?|recruitment|intake|entry|cohort)\b/i;
const NUMBER = { a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6' };
const COUNT = /\b(\d|one|two|three|four|five|six|a|an|several|multiple|a few|a couple of)(?:\s*(?:-|–|—|~|to|or)\s*(\d|one|two|three|four|five|six))?\s+(?:new\s+|incoming\s+|additional\s+)?(?:[a-z]+(?:-[a-z]+)?(?:ed|ive|ent|ous|ful|ic|ate)\s+){0,2}(?:fully[- ]funded\s+|funded\s+)?(?:ph\.?\s?d\.?|doctoral|graduate)(?:\s+(?:students?|positions?|openings?|candidates?|researchers?|slots?))?\b/i;
const COUNT_OPENINGS = /\b(\d|one|two|three|four|five|six|a|an|several|multiple|a few|a couple of)(?:\s*(?:-|–|—|~|to|or)\s*(\d|one|two|three|four|five|six))?\s+(?:open\s+|available\s+|funded\s+)?(?:openings?|positions?|slots?|spots?)\s+for\s+(?:new\s+|incoming\s+)?(?:ph\.?\s?d\.?|doctoral|graduate)\b/i;
const FUNDED = /\b(?:fully[- ]funded|funded (?:position|ph\.?\s?d|student)|stipend|assistantships?|tuition (?:waiver|remission|covered))\b/i;
const DATE = String.raw`(${MONTH}\s+\d{1,2},?\s+20\d{2}|\d{1,2}\/\d{1,2}\/(?:20)?\d{2}|20\d{2}[-/]\d{1,2}[-/]\d{1,2})`;
const POSTED = new RegExp(String.raw`\b(?:updated|posted|as of|last (?:updated|modified)|edited)\s*(?:on\s*)?:?\s*${DATE}`, 'i');
const PAGE_DATE = new RegExp(String.raw`\b(?:last|page)\s+(?:updated|modified|edited|revised|changed)\s*(?:on\s*)?:?\s*${DATE}`, 'i');
const DEADLINE = new RegExp(String.raw`\bdeadline\b[^.!?]{0,50}?\b(${MONTH}\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d{2})?)`, 'i');

function normalizeSeason(season, year) {
  const full = year.length === 2 ? `20${year}` : year;
  const name = season.toLowerCase() === 'autumn' ? 'Fall' : season[0].toUpperCase() + season.slice(1).toLowerCase();
  return `${name} ${full}`;
}

/** Explicit intake terms in one sentence: "Fall 2027", "2027 Fall", or the entry fall of a named academic year. */
export function cyclesIn(text) {
  const value = String(text);
  const found = new Set();
  for (const match of value.matchAll(SEASON_YEAR)) if (!NOT_AN_INTAKE.test(value.slice(0, match.index))) found.add(normalizeSeason(match[1], match[2]));
  for (const match of value.matchAll(YEAR_SEASON)) found.add(normalizeSeason(match[2], match[1]));
  for (const match of value.matchAll(ACADEMIC_YEAR)) found.add(`Fall ${match[1] ?? match[3]}`);
  return [...found];
}

/** The first intake a closure leaves open: "no applications before December 2027" is closed until Fall 2028. */
function untilIn(text) {
  const tail = /\b(?:before|until|till|prior to)\b([^.!?;]{0,90})/i.exec(text)?.[1];
  if (!tail) return '';
  const fall = cyclesIn(tail).find(cycle => FALL.test(cycle));
  if (fall) return fall;
  const month = new RegExp(String.raw`\b(${MONTH})\s+(?:\d{1,2},?\s+)?(20\d{2})\b`, 'i').exec(tail);
  // Applications sent from August on are for the fall of the next year.
  if (month) return `Fall ${Number(month[2]) + Number(/^(?:aug|sep|oct|nov|dec)/i.test(month[1]))}`;
  const year = /\b(20\d{2})\b/.exec(tail);
  return year ? `Fall ${year[1]}` : '';
}

function countIn(text) {
  const match = COUNT.exec(text) ?? COUNT_OPENINGS.exec(text);
  if (!match) return '';
  const first = NUMBER[match[1].toLowerCase()] ?? match[1].toLowerCase();
  const second = match[2] ? NUMBER[match[2].toLowerCase()] ?? match[2] : '';
  return second ? `${first}–${second}` : first;
}

/** Whether a sentence that also names post-docs, undergraduates or visitors is about PhD students. */
function includesPhd(text) {
  const targets = [...text.matchAll(RECRUITED)].map(match => match[1]);
  return targets.length ? targets.some(target => PHD.test(target) || GRAD_STUDENTS.test(target)) : PHD.test(text);
}

/**
 * Classify one sentence as an opening, a closure, or a general invitation for doctoral students. `audience` is who the
 * heading above it addresses: under "Prospective PhD students" a sentence need not say "PhD" again.
 */
export function recruitingStatement(sentence, { audience = '' } = {}) {
  const original = String(sentence ?? '').replace(/^\s*(?:learn|read|see|view) more\b[\s:»›→-]*/i, '');
  if (isMachineDirective(original) || /\?\s*$/.test(original) || READER_VOICE.test(original) || SUBJECT_LINE.test(original)) return null;
  const text = original.replace(CREDENTIAL, '').replace(QUALIFICATION, ' ').replace(/\bPh\.\s?D\.?/gi, 'PhD');
  const named = PHD.test(text) || GRAD_STUDENTS.test(text);
  if (PAST.test(text) || BIOGRAPHY.test(text) || BARE_LABEL.test(text) || ALREADY_THERE.test(text)) return null;
  // A post-doc, RA, master's or visitor opening that never names a doctoral route is not a PhD opening.
  if ((OTHER_ROLES.test(text) || /\b(?:UROP|MEng)\b/.test(text)) && !includesPhd(text)) return null;
  if (INTERNSHIP.test(text) && !RECRUITS_PHD.test(text)) return null;
  if (FACULTY_MARKET.test(text) && !RECRUITS_PHD.test(text)) return null;
  const cycles = cyclesIn(text);
  const entry = cycles.length ? null : ENTRY_YEAR.exec(text);
  let type = '';
  let limited = false;
  let evidence = PHD;
  const fall = cycles.some(cycle => FALL.test(cycle));
  const closures = [CLOSED_EXTRA, CLOSED_ADVISING, BLANKET_CLOSED, TERSE_CLOSED, ...(opens(text) ? [NEGATED] : [])];
  const field = FIELD.exec(text);
  if (field && (named || /\b(?:students?|applicants?|advisees?|mentees?|20\d{2})\b|\brecruiting$/i.test(field[1]))) {
    if (audience === 'other' || (!named && OTHER_BUSINESS.test(field[1]))) return null;
    const answer = field[2].toLowerCase();
    type = answer.startsWith('no') ? 'closed' : answer === 'yes' && (named || fall || entry) ? 'open' : 'general';
    limited = !/^(?:yes|no)/.test(answer);
    evidence = FIELD;
  } else if (!named && audience !== 'phd') {
    if (audience === 'other' || OTHER_BUSINESS.test(text)) return null;
    evidence = [BLANKET_CLOSED, TERSE_CLOSED].find(pattern => pattern.test(text)) ?? OPEN_STUDENTS;
    if (evidence !== OPEN_STUDENTS) type = 'closed';
    else if (UNLIKELY.test(text) && OPEN_STUDENTS.test(text)) [type, limited] = ['general', true];
    // "I will not be admitting students outside the program" is no invitation either.
    else if (OPEN_STUDENTS.test(text) && !NEGATED.test(text) && (OPEN_SUBJECT.test(text) || (fall && LEADING_VERB.test(text)))) type = fall ? 'open' : 'general';
  } else if (closures.some(pattern => pattern.test(text))) {
    // "No bandwidth to advise students transferring from other advisers" is not a closure for applicants.
    type = /\btransfer/i.test(text) ? '' : 'closed';
    evidence = closures.find(pattern => pattern.test(text));
  } else if ((LIMITED.test(text) && !cycles.length) || UNLIKELY.test(text)) {
    type = 'general';
    limited = true;
    evidence = LIMITED.test(text) ? LIMITED : UNLIKELY;
  } else if (opens(text) && (named || cycles.length || OPEN_STUDENTS.test(text) || OPEN_NOUN.test(text)) && (OPEN_SUBJECT.test(text) || NAMED_SUBJECT.test(text) || LEADING_VERB.test(text))) {
    const invitation = EVERGREEN.test(text) || WHAT_THEY_SEEK.test(text) || HABITUAL.test(text) || HYPOTHETICAL.test(text);
    const dated = cycles.length > 0 || Boolean(entry);
    // Under a PhD heading, "I'm looking for students with skills in …" describes whom they want, not a vacancy.
    const describes = !named && !dated && !/\b(?:recruit|accept|admit|hir)/i.test(text);
    // "We consider PhD applicants with any background" is a policy; with an intake it is an opening.
    const weighs = !dated && !CYCLE_TEXT.test(text) && /\bconsider(?:s|ing)?\b|\bopen to\b/i.test(text) && !/\b(?:recruit|accept|admit|hir|look|seek|tak)(?:s|e|ing|ting)?\b/i.test(text);
    type = invitation || describes || weighs || (ADDRESSES_READER.test(text) && !dated) ? 'general' : 'open';
    evidence = named ? PHD : OPEN_ACTION;
  } else if (INVITES.test(text)) {
    type = cycles.length || entry ? 'open' : 'general';
    evidence = INVITES;
  } else if (GENERAL.test(text) || CAN_ADVISE.test(text)) {
    type = 'general';
    evidence = GENERAL.test(text) ? GENERAL : CAN_ADVISE;
  }
  if (!type) return null;
  if (type === 'open' && UNCERTAIN.test(text)) limited = true;
  if (type === 'closed' && OFF_SEASON_CLOSURE.test(text) && !cycles.some(cycle => FALL.test(cycle))) return null;
  const until = type === 'closed' ? untilIn(text) : '';
  return {
    type, cycles: cycles.filter(cycle => cycle !== until), cycleText: CYCLE_TEXT.exec(text)?.[0] ?? entry?.[0] ?? '', count: type === 'open' ? countIn(text) : '',
    funded: FUNDED.test(text), text: quoteAround(original, evidence),
    ...(entry ? { entryYear: Number(entry[1] ?? entry[2]) } : {}), ...(until ? { until } : {}), ...(limited ? { limited } : {}),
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

const ROSTER = /\b(?:faculty|professors|PIs|advis[eo]rs|mentors|labs)\b[^.!?]{0,80}?\b(?:recruiting|accepting|seeking|taking (?:on )?(?:new )?)\b[^.!?]{0,60}?\b(?:ph\.?\s?d\.?|doctoral|graduate)\s+(?:students?|applicants?)\b|\b(?:faculty|professors|labs)\b[^.!?]{0,60}?\b(?:recruiting|accepting)\b[^.!?]{0,30}?\b(?:for|in|starting) (?:fall|autumn) 20\d{2}\b|\bwho(?:['’]s| is) recruiting\b/i;
// A page titled "Recruiting PhD students" is a list too, but the same words further down can be one lab's own notice.
const ROSTER_TITLE = /^\W*(?:\w+\s+){0,3}(?:recruiting|accepting) (?:new )?(?:ph\.?\s?d\.?|doctoral) students\b/i;
const NOT_LISTED = /\bnot (?:currently |actively )?(?:recruiting|accepting|seeking|taking)\b|\bno(?:t| longer) (?:recruiting|accepting|seeking)\b/i;
// The heading of the next list on the page: "Other Faculty Who Can Chair Committees", "Affiliate faculty".
const OTHER_LIST = /\b(?:other|affiliated?|adjunct|emerit\w+|visiting|teaching|all)\s+(?:\w+\s+)?(?:faculty|professors?|members?)\b/i;

/**
 * A program page that lists which faculty are recruiting (a "who is recruiting this year" roster). Being listed is the
 * opening; the page's own heading supplies the quote and the cycle. A page can hold several lists, each with its intake.
 */
export function rosterStatement(sections, name, url = '') {
  const titles = new Set(sections.slice(0, 15).filter(section => section.length < 90 && ROSTER_TITLE.test(section) && !/\b(?:I|we|my|our)\b/i.test(section)));
  const isHeader = section => titles.has(section) || (section.length < 400 && ROSTER.test(section) && !PAST.test(section));
  // An entry starts with the name. "Faculty recruiting for Fall 2027: A, B, C" holds its whole list, so a name in the
  // text further down is not on it.
  const holdsList = section => /:\s*\S/.test(section) && ROSTER.test(section.split(':')[0]);
  // Labs are listed too: "Larremore Lab", "Emotive Computing Lab (D'Mello)".
  const lasts = asNames(name).map(item => nameParts(item).at(-1)).filter(last => last?.length > 3);
  const isLab = section => section.length < 90 && (lasts.some(last => new RegExp(`^(?:the )?${last}s? (?:lab|group|laboratory)\\b`).test(plainWords(section)))
    || namesPerson(/\b(?:lab|laboratory|group|cent(?:er|re))\b[^()]{0,40}\(([^()]{3,60})\)/i.exec(section)?.[1] ?? '', name));
  const isEntry = section => namesPerson(section.slice(0, 70), name, { full: true }) || isLab(section);
  const index = sections.findIndex((section, at) => (isHeader(section) ? namesPerson(section, name, { full: true })
    : isEntry(section) && sections.slice(Math.max(0, at - 120), at).some(above => isHeader(above) && !holdsList(above))));
  if (index < 0) return null;
  const isEnd = section => section.length < 90 && (NOT_LISTED.test(section) || OTHER_LIST.test(section)) && !ROSTER.test(section.replace(NOT_LISTED, ''));
  let start = index;
  while (start >= 0 && !isHeader(sections[start]) && !NOT_LISTED.test(sections[start].slice(0, 90)) && !(start < index && isEnd(sections[start]))) start--;
  if (start < 0) return null;
  // A name listed under a "Not recruiting this year" subheading is a closure, not an opening.
  const closed = NOT_LISTED.test(sections[start]);
  if (!closed && !isHeader(sections[start])) return null;
  // The first line of this list's introduction makes the better quote: "Faculty Recruiting PhD Students".
  let header = start;
  while (!closed && header > 0 && isHeader(sections[header - 1])) header--;
  const before = sections.slice(Math.max(0, header - 14), header);
  const nearest = [sections[start], ...sections.slice(header, start), ...before.reverse(), ...sections.slice(0, 8)];
  const dated = nearest.find(section => cyclesIn(section).some(cycle => FALL.test(cycle)) || (isHeader(section) && RANGE.test(section)))
    ?? nearest.find(section => CYCLE_TEXT.test(section)) ?? '';
  // "2027-2028 Faculty Recruiting PhD Students" says more than the line that introduces it.
  const quoted = !closed && isHeader(dated) ? dated : sections[header];
  return {
    type: closed ? 'closed' : 'open', roster: true, cycles: cyclesIn(dated).filter(cycle => FALL.test(cycle)), cycleText: CYCLE_TEXT.exec(dated)?.[0] ?? RANGE.exec(dated)?.[0] ?? '',
    count: '', funded: nearest.some(section => FUNDED.test(section)), text: clip(quoted), listed: quoteAround(sections[index], new RegExp(asNames(name)[0].split(/\s+/).at(-1), 'i'), 220), url,
  };
}

// Questions on a page's FAQ: "Are you taking PhD students?", "How many students do you expect to take next year?"
const ASKS_OPENINGS = /^\W*(?:are|is|do|does|will|can|could|have|has|how many)\b(?! you (?:interested|an?)\b)(?=[^?]*\b(?:tak(?:e|ing)|accept(?:ing)?|recruit(?:ing)?|admit(?:ting)?|hir(?:e|ing)|openings?|positions?|spots?|slots?|join|room|work with)\b)/i;
const SAYS_YES = /^\W*(?:yes|yep|absolutely|definitely|of course|certainly)\b/i;
const SAYS_NO = /^\W*(?:no|nope|(?:unfortunately|sorry),? (?:no|not)|not (?:at this time|currently|this year))\b/i;
const SAYS_MAYBE = /\b(?:depends?|depending|not sure|maybe|perhaps|possibly|potentially|open to|unlikely|on average|case[- ]by[- ]case)\b/i;

const OPENINGS_HEADING = /^\W*(?:current |available )?(?:open positions?|openings?|job openings?|positions? available|available positions?|open(?:ings)? in the lab)\W*$/i;
const PHD_HEADING = /^\W*(?:prospective |new |funded )?(?:ph\.?\s?d\.?|doctoral|graduate)\s*(?:students?|positions?|openings?|candidates?|researchers?|applicants?)?\W*$/i;
const INVITES_APPLICATIONS = /\b(?:appl(?:y|ications?|icants?)|candidates?|qualifications|welcome|seeking|looking for)\b/i;

/** "Open Positions" with "Ph.D. students" listed under it: the headings are the announcement. */
function listedOpening(context) {
  const at = context.findIndex((item, index) => PHD_HEADING.test(item.text) && item.text.length < 60
    && context.slice(Math.max(0, index - 6), index).some(above => OPENINGS_HEADING.test(above.text)));
  if (at < 0) return null;
  const end = context.findIndex((item, index) => index > at && item.heading && audienceOf(item.text) === 'other');
  const below = context.slice(at + 1, end < 0 ? at + 16 : Math.min(end, at + 16)).map(item => item.text);
  const invitation = below.find(text => words(text) >= 8 && INVITES_APPLICATIONS.test(text));
  if (!invitation) return null;
  const dated = below.find(text => /\b(?:admission|deadline|start|begin|appl|join)\w*/i.test(text) && cyclesIn(text).some(cycle => FALL.test(cycle))) ?? '';
  return {
    type: 'open', cycles: cyclesIn(dated).filter(cycle => FALL.test(cycle)), cycleText: '', count: '', funded: below.some(text => FUNDED.test(text)),
    text: clip(`Open positions: ${context[at].text.replace(/\W+$/, '')}. ${dated || invitation}`),
  };
}

/** Every recruiting statement on a page, with the page's posted date and any named deadline. */
export function recruitingDetail(sections, url = '') {
  const context = readContext(forPeople(sections).sections);
  const statements = [];
  const answered = new Set();
  let posted = '';
  let deadline = '';
  let pageDate = '';
  context.forEach(({ text, audience, question, cycles, asked, reader }, index) => {
    posted ||= POSTED.exec(text)?.[1] ?? '';
    pageDate ||= PAGE_DATE.exec(text)?.[1] ?? '';
    deadline ||= DEADLINE.exec(text)?.[1] ?? '';
    if (asked || reader) return;
    let statement = recruitingStatement(text, { audience });
    const asksUs = question && ASKS_OPENINGS.test(question) && audience !== 'other' && !OTHER_POPULATION.test(question)
      && (audience === 'phd' || /\b(?:ph\.?\s?d|doctoral|graduate|new|more|openings?)\b|\bstudents\b/i.test(question));
    if (asksUs && !answered.has(question)) {
      const type = statement?.type ?? (SAYS_NO.test(text) ? 'closed' : SAYS_YES.test(text) ? 'open' : SAYS_MAYBE.test(text) ? 'general' : '');
      if (type) {
        answered.add(question);
        // "Yes" means nothing without its question, so the quote keeps both.
        const direct = context[index - 1].text === question;
        if (!statement || !PHD.test(text)) statement = {
          type, cycles: [], cycleText: '', count: '', funded: false, ...statement, text: clip(`${question} ${direct ? '' : '… '}${text}`),
          ...(type === 'general' && SAYS_MAYBE.test(text) && !/\bon average\b/i.test(text) ? { limited: true } : {}),
        };
        if (!statement.cycles.length) statement.cycles = cyclesIn(question);
      }
    }
    if (!statement) return;
    // A heading such as "PhD openings for Fall 2027" passes its intake to the sentence that follows it.
    const above = context[index - 1]?.text ?? '';
    if (!statement.cycles.length && !statement.until && !statement.entryYear) statement.cycles = cycles.length || above.length >= 90 || !ADMISSION.test(above) ? cycles : cyclesIn(above);
    statements.push({ ...statement, url });
  });
  const listed = listedOpening(context);
  if (listed && !statements.some(item => item.type === 'closed' || (item.type === 'open' && item.cycles.length))) statements.push({ ...listed, url });
  // "Positions for PhD students:" introduces a list; a full sentence makes the better quote.
  statements.sort((a, b) => Number(/(?:[:…]|\.{3})\s*$/.test(a.text)) - Number(/(?:[:…]|\.{3})\s*$/.test(b.text)));
  // An undated statement on a page last changed years ago is as old as the page.
  if (pageDate) for (const statement of statements) if (!statement.cycles.length && !statement.cycleText) statement.asOf = pageDate;
  return { statements: unique(statements).slice(0, 8), posted, deadline };
}

const cycleKey = cycle => String(cycle ?? '').toLowerCase().replace('autumn', 'fall').trim();
const yearIn = text => Number(/20\d{2}/.exec(text ?? '')?.[0]);

/**
 * The recruiting state for one intake, using the master-prompt vocabulary:
 * current (explicit opening for this cycle), undated (opening without an intake), general (always welcomes applicants,
 * or a program-level invitation; `limited` when they say openings are few or uncertain), closed, closedUndated,
 * otherCycle (an opening for a different, usually past, intake).
 */
export function recruitingFor(statements = [], cycle = 'Fall 2027') {
  const wanted = cycleKey(cycle);
  const year = yearIn(cycle);
  const has = (type, test) => statements.filter(item => item.type === type && test(item));
  const named = item => (item.cycles ?? []).some(value => cycleKey(value) === wanted);
  // "2027-2028 application cycle" names no season; when its years include the intake year it is read as this intake.
  const yearsOf = item => (item.entryYear ? [item.entryYear] : cycleYears(item.cycleText).length ? cycleYears(item.cycleText) : cycleYears(item.text));
  const ranged = item => !(item.cycles ?? []).length && yearsOf(item).includes(year);
  const otherRange = item => !(item.cycles ?? []).length && yearsOf(item).length > 0 && !ranged(item);
  // A statement whose only dates are two or more years before the intake ("this cycle (2021)") is out of date.
  const stale = item => {
    if ((item.cycles ?? []).length || yearsOf(item).length || item.until) return false;
    const years = [...`${item.text ?? ''} ${item.asOf ?? ''}`.matchAll(/\b(20\d{2})\b/g)].map(match => Number(match[1]));
    return years.length > 0 && Math.max(...years) < year - 1;
  };
  const undatedClosure = item => !(item.cycles ?? []).length && !item.until && !otherRange(item) && !stale(item);
  const closed = has('closed', item => named(item) || yearIn(item.until) > year);
  if (closed.length) return { state: 'closed', statement: closed[0] };
  // An announced opening says more than one that is only hoped for.
  const opening = items => ({ statement: items.find(item => !item.limited) ?? items[0], ...(items.every(item => item.limited) ? { limited: true } : {}) });
  const current = has('open', named);
  if (current.length) return { state: 'current', ...opening(current) };
  const closedRange = has('closed', ranged);
  if (closedRange.length) return { state: 'closed', statement: closedRange[0], inferred: true };
  const currentRange = has('open', ranged);
  if (currentRange.length) return { state: 'current', ...opening(currentRange), inferred: true };
  const closedUndated = has('closed', undatedClosure);
  const undated = has('open', item => !(item.cycles ?? []).length && !otherRange(item) && !stale(item));
  if (undated.length && !closedUndated.length) return { state: 'undated', ...opening(undated) };
  if (closedUndated.length) return { state: 'closedUndated', statement: closedUndated[0] };
  const general = has('general', item => !stale(item));
  const few = general.find(item => item.limited);
  if (few) return { state: 'general', statement: few, limited: true };
  if (general.length) return { state: 'general', statement: general[0] };
  const other = has('open', item => ((item.cycles ?? []).length && !named(item)) || otherRange(item) || stale(item));
  if (other.length) return { state: 'otherCycle', statement: other[0] };
  // An old closure says nothing about this intake, but it is worth knowing.
  const old = has('closed', stale)[0];
  return { state: 'none', statement: null, ...(old ? { old } : {}) };
}

/**
 * What the pages read for one PI say about an intake at the tracked university. Someone who works elsewhere now recruits
 * for the new place, so nothing on their pages is an opening here.
 */
export function openingFor(faculty, record, cycle = 'Fall 2027') {
  return faculty?.movedTo || record?.elsewhere ? { state: 'moved', statement: null } : recruitingFor(record?.recruiting?.statements ?? [], cycle);
}

export const recruitingStateLabels = {
  current: 'Opening for this cycle', undated: 'Opening, intake not stated', general: 'General invitation', closed: 'Not recruiting this cycle',
  closedUndated: 'Says not recruiting', otherCycle: 'Opening for another intake', none: 'No recruiting statement found',
  moved: 'Works at another university now',
};
export const recruitingLabel = ({ state, limited } = {}) => (limited ? (state === 'current' ? 'Possible opening for this cycle' : 'Few or uncertain openings') : recruitingStateLabels[state] ?? recruitingStateLabels.none);

// ---------- contact rules, process steps and AI stance ----------

const ASKS_NOT_TO_EMAIL = /\b(?:do not|don['’]t|refrain from|no need to|there is no need to|(?:it is )?not necessary to|(?:do not|don['’]t) need to|need not)\s+(?:e-?mail(?:ing)?|contact(?:ing)?|reach(?:ing)? out|writ(?:e|ing) to|messag(?:e|ing)|send(?:ing)? (?:me )?(?:an? )?(?:separate |individual )?e-?mails?)\b|\bno (?:separate |individual |additional )?e-?mails? (?:is |are )?(?:needed|necessary|required)\b|\binstead of e-?mailing (?:me|us)\b|\be-?mailing (?:me|us)(?: directly)? (?:will not|won['’]t|does not|doesn['’]t)\b/i;
const NO_REPLY = /\b(?:will not|cannot|(?:am|are|be) unable to|unable to|not able to|not always|may not|probably not|(?:do|does) not)\b[^.!?]{0,50}\b(?:respond|reply|answer|get back)\b|\b(?:won|can|don)['’]t\b[^.!?]{0,40}\b(?:respond|reply|answer|get back)\b|\bmore e-?mails? than (?:I|we) can\b|\bimpossible to (?:respond|reply)\b|\bcannot promise (?:an? )?(?:responses?|replies|reply)\b|\btoo many (?:e-?mails|messages|requests) to\b/i;
const EMAIL_AGAIN = /^\W*if (?:I|we) (?:do(?:n['’]t| not)|have(?:n['’]t| not)) (?:respond|repl(?:y|ied)|answer|get back)/i;
const EMAIL_WELCOME = /\b(?:feel free to|please|you (?:can|may|are (?:always |also )?welcome to|should)|welcome to|I (?:welcome|encourage) you to|(?:are )?encouraged to|(?:optional|helpful|useful|happy for you) to)\s+(?:also\s+)?(?:(?:send|drop) (?:me |us )?(?:an? )?(?:short |brief |thoughtful )?(?:e-?mail|line|note)|e-?mail|contact|reach out|write to|get in touch)\b|\b(?:send|drop) me (?:an? )?(?:short |brief |thoughtful )?e-?mail\b|\be-?mail me (?:your|with|if)\b|\bI welcome (?:inquir|enquir|e-?mail)/i;
const READ_BEFORE = /\bread (?:these|the following|one|two|three|a few|some)\b[^.!?]{0,60}\b(?:and|then) (?:e-?mail|contact|send|write)|\bbefore (?:you )?(?:e-?mail|contact|reach(?:ing)? out)|\bread (?:this|the following|below) before\b|\bthoughtful e-?mail\b/i;
// The words that show an email rule is meant for someone who wants to join as a PhD student.
const APPLICANT = /\b(?:prospective|applicants?|applying|applied|apply|applications?|admissions?|ph\.?\s?d|doctoral|graduate (?:students?|school)|join(?:ing)?|work(?:ing)? with (?:me|us)|cv|c\.v\.|resume|transcripts?|interested|opportunit\w*|research interests?)\b/i;
// Everyday mail that has nothing to do with admission: meetings, letters, courses, data requests, the press.
const OTHER_MAIL = /\b(?:office hours|meeting requests?|reference letters?|letters? of recommendation|recommendation letters?|capstones?|courses?|class|collaborat\w*|visit(?:s|ing)? (?:my|the|our)|external access|media|press|speaking|talks?|invit(?:e|ation)s?|employment|datasets?|code|software|reprints?|symposium|register)\b/i;
const STAFF = /\b(?:grad|admission|advis|info|office|help|support|dgs|registrar|coordinator|staff)[\w.-]*\s*(?:@|\(at\)|\[at\])|\b(?:coordinator|director|manager|office|staff|department|program administrator|graduate school)\b|\bcolleagues?\b/i;

/** "Contact Lorraine Kenny, communications director": the mail goes to someone other than the PI. */
function goesElsewhere(text, names) {
  if (/\b(?:contact|e-?mail|reach out to|write to|talk to)\b[^.!?]{0,60}\bcolleagues?\b/i.test(text)) return true;
  const target = /\b(?:contact|e-?mail|reach out to|write to|get in touch with|message)\s+((?:one of |any of )?(?:our |my |the )?(?:(?:Dr|Prof|Professor)\.?\s+)?[\w.'’@-]+(?:\s+[A-Z][\w'’-]+){0,3})/.exec(text)?.[1] ?? '';
  if (!target || /^(?:me|us|him|her|them|if|with|and|to|or|in|at|for)\b/i.test(target)) return STAFF.test(text) && !/\b(?:e-?mail|contact|to) me\b/i.test(text);
  if (STAFF.test(target) || /@/.test(target)) return STAFF.test(target);
  if (!/^(?:(?:Dr|Prof|Professor)\.?\s+)?[A-Z]/.test(target) || !asNames(names).length) return false;
  if (namesPerson(target, names)) return false;
  // "Email Mike" on Michael's page: a first name or its short form.
  const [first, more] = plainWords(target.replace(/^(?:Dr|Prof|Professor)\.?\s+/, '')).trim().split(' ');
  return Boolean(more) || !asNames(names).some(name => nameParts(name).some(part => part.slice(0, 2) === first.slice(0, 2)));
}

/** Whether a line is for someone other than a PhD applicant: current students, undergraduates, post-docs, visitors. */
function forOthers(context, index) {
  const { text, audience } = context[index];
  if (PROSPECTIVE.test(text)) return false;
  if (ENROLLED.test(text) && !/\bnot (?:yet |currently |already )?(?:an?|enrolled|admitted)\b/i.test(text)) return true;
  if (OTHER_POPULATION.test(text) && !PHD.test(text)) return true;
  if (audience === 'other' && !PHD.test(text) && !/\bapplicants\b/i.test(text)) return true;
  // "If this is of interest, send me your CV" carries on the line before it.
  const before = context[index - 1]?.text ?? '';
  const carriesOn = /^\W*(?:if (?:this|that|it|so|interested)|then|in (?:that|this|your) )\b/i.test(text) || (IMPERATIVE.test(text) && !PHD.test(text));
  return carriesOn && !PROSPECT.test(before) && ((OTHER_POPULATION.test(before) && !PHD.test(before)) || (INTERNSHIP.test(before) && !RECRUITS_PHD.test(before)));
}

function contactHits(context, url, names = []) {
  const hits = { discouraged: [], welcome: [], conditional: [], noReply: [] };
  context.forEach(({ text, audience, asked, reader }, index) => {
    if (asked || reader || EMAIL_AGAIN.test(text) || forOthers(context, index)) return;
    const prospect = PHD.test(text) || PROSPECT.test(text);
    const add = (kind, pattern) => hits[kind].push({ text: quoteAround(text, pattern), url });
    if (ASKS_NOT_TO_EMAIL.test(text) && !(OTHER_MAIL.test(text) && !prospect)) add('discouraged', ASKS_NOT_TO_EMAIL);
    else if (NO_REPLY.test(text) && /\b(?:e-?mails?|messages?|inquir\w*|enquir\w*|requests?|everyone|applicants?|questions?|updates)\b/i.test(text) && !(OTHER_MAIL.test(text) && !prospect)) {
      add('noReply', NO_REPLY);
      // "Send me a brief email; I can't answer most, but I see them all" both invites and warns.
      if (EMAIL_WELCOME.test(text) && !goesElsewhere(text, names)) add('welcome', EMAIL_WELCOME);
    } else if (EMAIL_WELCOME.test(text) && !OTHER_POPULATION.test(text) && (!OTHER_MAIL.test(text) || /\bstudents?\b[^.!?]{0,40}\binterested\b/i.test(text)) && (audience === 'phd' || APPLICANT.test(text)) && !goesElsewhere(text, names)
      && !/\bquestions about (?:the |our |this )?(?:program|admissions?|process)\b/i.test(text)) add('welcome', EMAIL_WELCOME);
    if (READ_BEFORE.test(text)) add('conditional', READ_BEFORE);
  });
  return hits;
}

const policyOf = ({ discouraged, welcome, conditional, noReply }) => {
  if (discouraged.length) return welcome.length ? 'conditional' : 'discouraged';
  if (conditional.length) return 'conditional';
  return welcome.length ? 'welcome' : noReply.length ? 'limited' : 'unknown';
};

/** "Email welcome, may not reply": the policy in the app's words. */
export function contactLabel(contact) {
  const labels = { welcome: 'Email welcome', conditional: 'Email if specific', discouraged: 'Asks not to email', limited: 'May not reply to email' };
  const label = labels[contact?.policy] ?? 'Email policy not stated';
  return contact?.policy === 'welcome' && contact.noReply?.length ? `${label}, may not reply` : label;
}

/** Shown where a page carries text meant for AI assistants. The tracker leaves that text out and never acts on it. */
export const aiTextWarning = 'This page has text aimed at AI assistants, often to spot AI-written email. Write to them in your own words.';

/** The sentence that best shows a page's email rule. */
export const contactQuote = contact => contact?.discouraged?.[0] ?? contact?.conditional?.[0] ?? contact?.welcome?.[0] ?? contact?.noReply?.[0] ?? null;

const RULES = [
  ['readFirst', 'Read their work first', /\b(?:actually )?read (?:one|1|two|2|a few|some|several|1[-–]2|one or two|these|three)?\s*(?:of )?(?:(?:my|our) )?(?:recent )?(?:papers?|publications)\b|\bread (?:my|our) work\b|\bbefore (?:you )?(?:e-?mail|contact|reach(?:ing)? out)/i],
  ['mentionInSop', 'Name them in the application', /\bmention(?:ing)? (?:me|my name|[\w .-]{0,30}) (?:specifically )?in (?:your|the) (?:application|statements?|sop|personal statement|research statement)\b|\b(?:list|name|select|indicate|include) me (?:as|in|among|by name)\b|\bmention(?:ing)? my name\b|\b(?:indicate|express|note|state)\b[^.!?]{0,50}\binterest(?:ed)? in working with\b|\bindicate in your application\b/i],
  ['afterSubmit', 'Tell them after you submit', /\b(?:once|after|when) (?:your |you(?:'ve| have)? )?(?:application )?(?:is |has been )?(?:submitted|submit|apply|applied)\b[^.]{0,120}\b(?:e-?mail|let me know|circle back|notify|send me|tell me|reach out)\b|\be-?mail\b[^.!?]{0,60}\blet me know that you applied\b/i],
  ['subjectLine', 'Subject-line instruction', /\bsubject(?: line)?\b[^.]{0,30}\b(?:include|use|put|start|begin|contain|with the (?:word|phrase))\b|\b(?:include|use|put)\b[^.]{0,60}\bsubject(?: line)?\b/i],
  ['includeMaterials', 'What to attach', /\b(?:include|attach|send|share)\s+(?:me\s+)?(?:your\s+)?(?:a\s+)?(?:cv|resume|transcripts?|statement|writing sample|research statement|github|portfolio)\b|\be-?mail\b[^.!?]{0,30}\bwith (?:your |an? )?(?:cv|resume|transcripts?)\b/i],
  ['formFirst', 'Fill out their form', /\b(?:fill (?:out|in)|complete|submit) (?:this|the|our|my) (?:[\w-]+ )?(?:form|survey|questionnaire)\b/i],
  ['applyThrough', 'Apply through the program', /\bapply (?:directly )?(?:to|through|via) (?:the )?[\w .&-]{3,70}(?:program|department|school|portal|admissions)\b/i],
  ['committeeDecides', 'Admissions are decided by committee', /\badmissions?\b[^.!?]{0,40}\b(?:made|decided|handled)?\s*by (?:an? |the )?(?:\w+ )?(?:committee|department|program)\b/i],
];

function ruleHits(context, url, skip = new Set()) {
  const rules = [];
  context.forEach(({ text, asked, reader }, index) => {
    if (asked || reader || skip.has(text) || INTERNSHIP.test(text) || isCitation(text) || forOthers(context, index)) return;
    if (OTHER_MAIL.test(text) && !PROSPECT.test(text)) return;
    for (const [id, label, pattern] of RULES) if (pattern.test(text)) rules.push({ id, label, text: quoteAround(text, pattern), url });
  });
  return unique(rules, item => `${item.id}|${item.text.toLowerCase()}`);
}

const AI = String.raw`(?:AI|LLMs?|ChatGPT|GPT(?:-?\d\w*)?|Claude|Gemini|Copilot|gen(?:erative)?[- ]?AI|generative (?:tools?|models?)|language models?|chat ?bots?)`;
// AI used to write, not AI as a research topic: "AI-written emails", "write it with ChatGPT", "use AI for your statement".
const AI_WRITING = new RegExp([
  String.raw`\b${AI}[- ](?:generated|written|assisted|composed|drafted|authored|produced|polished|slop|personas?|summar(?:y|ies))\b`,
  String.raw`\b(?:writ(?:e|es|ing|ten)|draft(?:ed|ing)?|compos(?:e|ed|ing)|generat(?:e|ed|ing)|polish(?:ed|ing)?|prepar(?:e|ed|ing))\b[^.!?]{0,60}?\b(?:with|by|using|via|through)\s+(?:the help of\s+)?(?:an?\s+|the\s+|any\s+)?${AI}\b`,
  String.raw`\b(?:us(?:e|es|ing|ed)|rely(?:ing)? on|outsourc\w*)\b[^.!?]{0,30}?\b${AI}\b[^.!?]{0,80}?\b(?:writ\w+|e-?mails?|statements?|sop|essays?|applications?|messages?|cover letters?|outreach|grammar|proofread\w*|polish\w*)\b`,
  String.raw`\bnot (?:the )?LLM['’]s voice\b`,
].join('|'), 'i');
const WRITE_YOURSELF = /\bwrit(?:e|ten|ing)\b[^.!?]{0,40}\b(?:yourself|in your own (?:words|voice))\b/i;
const AI_TERM = new RegExp(String.raw`\b${AI}\b`);
const AI_APPLICANT = /\b(?:you|your|applicants?|prospective|students?|e-?mails?|e-?mailing|messages?|outreach|sop|cover letters?|inquir\w*)\b/i;
const AI_NEGATIVE = /\b(?:no|not|do not|never|avoid|ignored?|delete[ds]?|discard(?:ed)?|will not|slop|flatten\w*|disqualif\w*|penali[sz]\w*|red flags?|obvious(?:ly)?|generic|templated?|outsourc\w*|persona|bland|sanitize\w*|yourself|own (?:words|voice)|impossible|unfortunately|overwhelm\w*)\b|n['’]t\b/i;
const AI_PERMISSIVE = /\b(?:(?:it['’]?s|is) (?:fine|ok(?:ay)?|acceptable)|feel free|you (?:may|can) use|welcome to use|allowed|permitted|no problem)\b/i;
const AI_CONDITIONAL = /\b(?:grammar|spell(?:ing|-check)?|proofread\w*|polish\w*|translat\w*|copy-?edit\w*|language help|non-native)\b/i;

/** The PI's stance on applicants using AI to write to them: strict, conditional, permissive or unknown. */
export function aiStance(sections, url = '') {
  const strict = [];
  const permissive = [];
  const conditional = [];
  sections.forEach((section, index) => {
    if (isCitation(section) || isMachineDirective(section)) return;
    const asked = /\?\s*$/.test(section) && AI_TERM.test(section) && AI_APPLICANT.test(section);
    const context = asked ? [section, ...sections.slice(index + 1, index + 3)].join(' ') : section;
    const own = WRITE_YOURSELF.test(section) && /\b(?:e-?mails?|statements?|applications?|messages?)\b/i.test(section);
    if (!asked && !own && !AI_WRITING.test(section)) return;
    if (!AI_APPLICANT.test(context)) return;
    const quote = { text: quoteAround(context, asked ? /./ : own ? WRITE_YOURSELF : AI_WRITING), url };
    if (asked && /^\W*(?:um+\W*)*(?:no|nope|please don['’]t|don['’]t)\b/i.test(sections[index + 1] ?? '')) strict.push(quote);
    else if (AI_PERMISSIVE.test(context) && !/\bnot (?:fine|ok(?:ay)?|acceptable|allowed|permitted)\b/i.test(context)) (AI_CONDITIONAL.test(context) ? conditional : permissive).push(quote);
    else if (AI_NEGATIVE.test(context)) strict.push(quote);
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

const ABOUT_APPLYING = /\b(?:e-?mails?|e-?mailing|appl(?:y|ying|icants?|ications?)|contact(?:ing)?|writ(?:e|ing)|messages?|students?|join(?:ing)?|statements?|cvs?|candidates?|mentees?)\b/i;
const HEADING_KINDS = [
  ['antipatterns', text => /\b(?:red flags?|pet peeves?|turn[- ]offs?|get (?:your|an) e-?mail ignored|what not to (?:do|write|send|say))\b/i.test(text)
    || (/\b(?:ignored?|mistakes?|(?:please )?(?:do not|don['’]t)|avoid|won['’]t (?:reply|respond|read)|will not (?:reply|respond|read))\b/i.test(text) && ABOUT_APPLYING.test(text))],
  ['triggers', text => (/\b(?:stand out|catch(?:es)? my (?:eye|attention)|get my attention|good e-?mails?|what (?:makes|(?:do )?(?:I|we|you) (?:look for in|like to see)))\b/i.test(text) && ABOUT_APPLYING.test(text))
    || /\b(?:strong|good|successful|competitive|compelling) (?:candidates?|applicants?|applications?)\b|\btips (?:for|on) (?:your |the |a )?(?:\w+ )?(?:application|applying|statement)/i.test(text)],
  ['archetypes', text => /\b(?:who (?:should|I am looking|I['’]?m looking|we['’]?re looking|we are looking|thrives?|succeeds?|fits?)|what (?:do |are )?(?:I|we|you)(?:['’]m| am|['’]re| are)? look(?:ing)? for|what (?:kind|type|sort) of (?:students?|candidates?|people|applicants?)|ideal (?:candidates?|students?|applicants?)|(?:required|preferred|desired|minimum)? ?(?:qualifications|requirements|skills)|successful (?:applicants?|candidates?|students?))\b/i.test(text)],
  ['values', text => /\b(?:(?:my|our|lab|group|core) (?:values|culture|principles|norms|ethos|philosophy|expectations)|^\W*(?:values|expectations|lab culture)\W*$|what (?:I|we) value)\b/i.test(text) || /^\W*(?:values|expectations|culture|philosophy)\W*$/i.test(text)],
  ['agenda', text => !ASKS_HOW.test(text) && /\b(?:research (?:areas?|interests?|directions?|questions?|topics?|themes?|projects?|agenda|focus)|currently (?:interested|working|exploring)|what we (?:do|work on|study)|open (?:questions|problems)|current projects)\b/i.test(text)],
  ['mentorship', text => /\b(?:mentor(?:ship|ing)|advising (?:style|philosophy|statement|approach)|how I (?:advise|mentor|work with)|management style|working style|what (?:to|you can) expect)\b/i.test(text)],
  ['steps', text => /\b(?:steps?|how (?:to|can I|do I|should I) (?:apply|join|contact|e-?mail)|to help me understand|e-?mail tips|tips for (?:e-?mail|contact)\w*|when (?:you )?(?:e-?mail|contact)(?:ing)?|process|before (?:you )?(?:e-?mail|apply|contact|reaching)|joining|join (?:my|our|the) (?:lab|group)|prospective|work(?:ing)? with me|for (?:prospective )?students|applying|apply)\b/i.test(text)],
];

/** Group a page's sections under the headings that introduce them. */
export function groupByHeading(sections) {
  const groups = [];
  let current = { heading: '', kind: '', items: [] };
  sections.forEach((section, index) => {
    if (isHeading(section, sections[index + 1])) {
      if (current.heading || current.items.length) groups.push(current);
      const kind = isCitation(section) ? '' : HEADING_KINDS.find(([, matches]) => matches(section))?.[0] ?? '';
      current = { heading: clip(section, 120), kind, items: [] };
    } else current.items.push(section);
  });
  if (current.heading || current.items.length) groups.push(current);
  return groups;
}

/** Publications, author lists, awards and news items, which are never advice to an applicant. */
export function isCitation(text) {
  const value = String(text ?? '');
  return /\(\s*(?:19|20)\d{2}[a-z]?\s*\)|\bet al\b|\b(?:Proceedings|Conference on|Journal of|Transactions on|Workshop on|Symposium on|arXiv|bioRxiv|medRxiv|preprint|doi\.org|In press|Under review|vol\.|pp\.)|\b[A-Z][A-Za-z&]{2,9}\s*['’]\d{2}\b|\b(?:ICML|ICLR|NeurIPS|ACL|EMNLP|NAACL|CHI|CSCW|AAAI|KDD|SIGIR|FAccT|UbiComp|IMWUT|SIGMOD|VLDB|CVPR|ICCV|ICWSM|UIST)\s*(?:20\d{2}|\d{2})\b/.test(value)
    || (value.match(/\b\p{Lu}[\p{L}'’-]+,\s+\p{Lu}\./gu) ?? []).length >= 2
    || (value.match(/(?:^|,\s*(?:and\s+)?)\p{Lu}[\p{L}'’.-]+(?:\s+\p{Lu}[\p{L}'’.-]*){1,3}(?=\s*[,.]|\s*$)/gu) ?? []).length >= 3
    || /^\W*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+20\d{2}|(?:19|20)\d{2})\s*[:–—-]/i.test(value)
    || /\b(?:award(?:ed)?|prize|honou?r roll|fellowship recipient|named one of|dissertation|recipient of|honou?red to (?:be|receive))\b/i.test(value);
}

const TO_READER = /\b(?:you|your|yours|I|I['’]m|I['’]ve|we|we['’]re|my|our|students?|applicants?|candidates?|someone|people|mentees?|lab members?)\b/i;
/** Sentences that can stand as advice: addressed to someone, and not a publication, a name, an address or a button. */
const isAdvice = text => words(text) >= 5 && TO_READER.test(text) && !isCitation(text) && !NOT_ADVICE.test(text) && !/^\W*(?:check out|click|see|read more|learn more|visit|download)\b/i.test(text);

// Lines between research topics that are none: greetings, links, courses, openings, a career and headings.
const NOT_RESEARCH = new RegExp([
  String.raw`^\W*(?:please|thank you|thanks|visit|check out|google scholar|full cv|here(?:['’]s| is| are)|previously|prior to|before (?:my|that|joining|coming))\b`,
  String.raw`\bupdate (?:our|my|this|the)\b[^.!?]{0,40}\bpages?\b|\binterested in (?:positions?|hearing|meeting|talking|recruiting|taking|students?|people)\b`,
  String.raw`\b(?:look(?:ing)? for|recruiting|hiring)\b[^.!?]{0,40}\b(?:students?|researchers?|post-?docs?|candidates?|people)\b`,
  String.raw`\([A-Z\s]{2,7}\d{3,4}\s*\)|\bfellow\s*\)`,
  String.raw`^\W*(?:(?:current|past|recent|ongoing|selected|active|our|my|and|research|projects?|training|grants?|publications?|areas?|interests?|topics?)\b\W*)+$`,
].join('|'), 'i');
// A line to the reader or contact details end the research topics under a heading, whatever follows.
const ENDS_RESEARCH = /\b(?:you|your|yours)\b|\bfeel free\b|@|^\W*(?:applicants?|(?:junior|senior) (?:students?|researchers?))\b/i;
// "How do I lead a research project?" is not about what they study.
const ASKS_HOW = /^\W*(?:Q\W+)?(?:how|should|can|could|do|does|when|where|will|may|if)\b/i;
// "Her research explores …": whose research, the line does not say.
// "Dr. Ada Example's research", "Professor Example": the name in front of a sentence, with or without its possessive.
const NAMED = /^(\W*)(?:(?:Dr|Prof|Professor)\.?\s+)?(?:\p{Lu}[\p{L}.'’-]*\s+){0,3}?\p{Lu}[\p{L}-]*(['’]s?)?(?=\s+\p{Ll})/u;
const THIRD_PERSON = /^\W*(?:(?:currently|specifically|broadly|recently),? )?(?:in (?:his|her|their) \w+,? )?(?:he|she|his|her)\b/i;
const FIRST_PERSON = /\bI['’](?:m|ve)\b|\bI (?:am|have|work|study|teach|lead|direct|build|develop|design|also|currently|focus|investigate|explore|will)\b|\bmy (?:students?|research|work|group|lab|(?:current|recent) (?:research|work))\b/i;
const PEOPLE_PAGE = /\/(?:[a-z]+-)?(?:team|people|members|students|group|alumni|lab)(?:\.\w+)?\/?$/i;

const RESEARCH_SENTENCE = /\b(?:(?:my|our|her|his|their) (?:current |recent |ongoing )?(?:research|work|lab|group)\b[^.]{0,40}\b(?:focus(?:es)? on|cent(?:er|re)s on|examines|studies|develops|explores|investigates|addresses|spans|lies at|aims to|seeks to|is (?:on|about|at the intersection))\b|\b(?:I|we|she|he|they) (?:currently |also |primarily )?(?:study|studies|develop|develops|build|builds|design|designs|investigate|investigates|examine|examines|explore|explores|work on|works on|focus on|focuses on|am interested in|are interested in|is interested in)\b|\bI['’]?m (?:especially |particularly |currently )?interested in\b)/i;
// List items that tell the reader what to do: "Provide relevant background", "State clearly what you are asking".
const IMPERATIVE = /^\W*(?:(?:please|then|next|first|second|finally|also|briefly|clearly),? )?(?:read|include|describe|state|apply|mention|send|check|explain|list|fill|title|connect|indicate|submit|name|attach|select|choose|write|tell|show|introduce|prepare|provide|complete|review|make sure|put|e-?mail|contact|reach out|build|familiarize)\b/i;
const VALUE_SENTENCE = /\b(?:I|we) (?:value|care (?:deeply )?about|believe (?:in|that)|prioriti[sz]e|(?:strongly )?appreciate|expect (?:my |our )?(?:students|members|mentees|collaborators))\b/i;
const MENTOR_SENTENCE = /\b(?:my|our|his|her|their) (?:advising|mentoring|mentorship|management) (?:style|philosophy|approach|statement)\b|\bas an advis[eo]r\b|\badvis[eo]r[-– ]advisee\b|\b(?:weekly|regular|bi-?weekly|one[- ]on[- ]one) meetings?\b|\bhands[- ]on (?:mentor|advis)\w*|\b(?:I|we) (?:meet|mentor|advise|support|encourage|help|work closely with) (?:\w+ ){0,3}?(?:students?|mentees|advisees)\b|\bstrong mentoring\b/i;
const ARCHETYPE_SENTENCE = /\b(?:ideal (?:candidates?|students?)|successful (?:applicants?|students?|candidates?)|(?:I|we) (?:look|(?:am|are) (?:\w+ )?looking) for (?:students|people|applicants|someone|a combination)|(?:I['’]m|we['’]re) (?:\w+ )?looking for (?:students|people|applicants|someone|a combination)|(?:I|we) (?:want|need) (?:someone|people|students) who|(?:I|we) expect my (?:graduate |ph\.?d\.? )?students|students (?:who|with) (?:a )?(?:strong|solid|background|skills)|strong (?:background|foundation|skills) in|(?:experience|background) in [^.]{3,60} (?:is|are) (?:helpful|required|preferred|a plus|desirable))\b/i;
const NOT_ADVICE = /\boften asked\b|\bcit(?:e|ing|ations?)\b|^\W*if (?:I|we) do(?:n['’]t| not) (?:respond|reply)/i;
const ANTI_SENTENCE = /\b(?:generic|template[sd]?|mass[- ]e-?mails?|copy[- ]paste\w*|will (?:be )?ignored?|won['’]t (?:read|respond|reply)|do(?:n['’]t| not) (?:read|respond|reply)|keyword(?:s| matches?)|resume dump)\b/i;
const TRIGGER_SENTENCE = /\b(?:I (?:love|appreciate|enjoy|like) (?:to (?:see|hear|read)|when (?:you|students|applicants)|e-?mails? that)|stand out (?:to me|in)|catch(?:es)? my (?:attention|eye)|I['’]?m (?:much )?(?:more )?likely to (?:reply|respond)|makes? me want to (?:reply|respond))\b/i;
const SPECIAL_SENTENCE = /^\W*(?:for|if you are(?: an?)?)\s+(?:slac|small liberal arts|liberal arts|international|underrepresented|first[- ]gen\w*|veterans?)\b|\b(?:under-?represented|first[- ]generation|small liberal arts college|SLAC|underserved)\b/i;
const FUNDING_SENTENCE = /\b(?:fully[- ]funded|stipend|tuition|assistantships?|fellowships?|funding|funded)\b/i;
const QUOTED = /[“"]([A-Za-z][A-Za-z' -]{3,48})[”"]/g;

function itemFrom(section, url) {
  const [title, ...rest] = section.split(/:\s+/);
  if (rest.length && words(title) <= 8 && words(rest.join(': ')) >= 3) return { title: clip(title.replace(/^[^\p{L}\p{N}]+/u, ''), 80), text: clip(rest.join(': ')), url };
  return { title: '', text: clip(section.replace(/^[^\p{L}\p{N}“"(]+/u, '')), url };
}

/** Read one PI page (profile, lab, recruiting or "join us") into structured expectations. `names`: what the PI is called. */
export function extractPage(allSections, url = '', kind = 'page', { names = [] } = {}) {
  const { sections, directives } = forPeople(allSections);
  const context = readContext(sections);
  const groups = groupByHeading(sections);
  const warnings = new Set(groups.filter(group => group.kind === 'antipatterns').flatMap(group => group.items));
  // Lines for other readers, and the questions on a FAQ page, are not advice from the PI.
  const elsewhere = new Set(context.filter(item => item.audience === 'other' || item.asked || item.reader).map(item => item.text));
  const ai = aiStance(sections, url);
  // On a team page, and on a page where the PI writes as "I", a line about "her research" is about someone else, unless
  // the lines before it name the PI.
  const manyPeople = PEOPLE_PAGE.test(url) || sections.some(section => FIRST_PERSON.test(section));
  const isOthers = section => {
    const at = sections.indexOf(section);
    return manyPeople && THIRD_PERSON.test(section) && !sections.slice(Math.max(0, at - 3), at + 1).some(line => namesPerson(line, names));
  };
  // A sentence that names the PI reads like one that says "their research" or "they study".
  const unnamed = section => (namesPerson(NAMED.exec(section)?.[0] ?? '', names) ? section.replace(NAMED, (_, before, possessive) => `${before}${possessive ? 'their' : 'they'}`) : section);
  const out = {
    url, kind, recruiting: recruitingDetail(sections, url), rules: ruleHits(context, url, warnings), contact: contactHits(context, url, names),
    ai: directives ? { ...ai, directives } : ai, steps: [], agenda: [], questions: [], archetypes: [], values: [], antipatterns: [], triggers: [],
    special: [], funding: [], mentorship: [], concepts: [],
  };
  for (const group of groups) {
    const items = group.items.filter(item => words(item) >= 3 && !elsewhere.has(item)).slice(0, 14);
    if (['antipatterns', 'triggers', 'values', 'mentorship'].includes(group.kind)) out[group.kind].push(...items.filter(isAdvice).map(item => itemFrom(item, url)));
    // Requirements are often fragments ("Strong Python skills"), so these need no "you" or "I".
    if (group.kind === 'archetypes') out.archetypes.push(...items.filter(item => !isCitation(item) && !/\d{3}|@|\b(?:post-?doc|room|suite|street)\b/i.test(item) && (isAdvice(item) || /\b(?:experience|skills?|background|knowledge|passion|interests?|motivated|curios\w+|ability|familiar\w*)\b/i.test(item)) && !/\bPaths?\b/.test(item)).map(item => itemFrom(item, url)));
    if (group.kind === 'agenda') {
      const end = items.findIndex(item => ENDS_RESEARCH.test(item));
      out.agenda.push(...items.slice(0, end < 0 ? items.length : end).filter(item => !isCitation(item) && !NOT_RESEARCH.test(item) && !isOthers(item)).map(item => itemFrom(item, url)));
    }
    if (group.kind === 'steps') {
      for (const item of items) {
        const inline = inlineSteps(item);
        if (inline.length) out.steps.push(...inline.map(text => ({ text, url })));
        else if (IMPERATIVE.test(item) && words(item) >= 4 && !OTHER_POPULATION.test(item) && !/@|\bdot (?:edu|com|org)\b|\bcheck out\b|\be-?mail:/i.test(item)) out.steps.push({ text: clip(item), url });
      }
    }
  }
  // Sentence-level scans skip sections that sit under a heading with a different purpose ("What gets you ignored").
  const owner = new Map(groups.flatMap(group => group.items.map(item => [item, group.kind])));
  for (const section of sections) {
    if (elsewhere.has(section) || isCitation(section)) continue;
    const group = owner.get(section) ?? '';
    const free = !group || ['agenda', 'steps'].includes(group);
    const inline = inlineSteps(section);
    if (inline.length && /\bsteps?\b|\bplease\b|\bbefore\b/i.test(section)) out.steps.push(...inline.map(text => ({ text, url })));
    if (/^how might we\b/i.test(section.trim()) || /\bhow might we\b[^?]{5,200}\?/i.test(section)) out.questions.push({ text: clip(section), url });
    if (free && RESEARCH_SENTENCE.test(unnamed(section)) && !FUNDING_SENTENCE.test(section) && !NOT_RESEARCH.test(section) && !ENDS_RESEARCH.test(section) && !isOthers(section) && words(section) >= 8 && words(section) <= 80) {
      out.agenda.push({ title: '', text: clip(section), url });
    }
    const advice = isAdvice(section) && !OTHER_ROLES.test(section) && recruitingStatement(section)?.type !== 'closed';
    if ((free || group === 'mentorship') && advice && VALUE_SENTENCE.test(section)) out.values.push(itemFrom(section, url));
    if ((free || group === 'mentorship') && advice && MENTOR_SENTENCE.test(section)) out.mentorship.push({ text: clip(section), url });
    if (free && advice && ARCHETYPE_SENTENCE.test(section)) out.archetypes.push(itemFrom(section, url));
    if (free && advice && ANTI_SENTENCE.test(section) && /\b(?:e-?mails?|messages?|applications?|statements?|inquir\w*)\b/i.test(section)) out.antipatterns.push(itemFrom(section, url));
    if (free && advice && TRIGGER_SENTENCE.test(section)) out.triggers.push(itemFrom(section, url));
    if (advice && SPECIAL_SENTENCE.test(section) && /\b(?:apply|encourag\w*|welcom\w*|applicants?|candidates?|join)\b/i.test(section)) out.special.push({ text: clip(section), url });
    if (FUNDING_SENTENCE.test(section) && !OTHER_ROLES.test(section) && (PHD.test(section) || /\b(?:students?|positions?)\b/i.test(section))) out.funding.push({ text: clip(section), url });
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
  const read = pages.filter(page => page && !page.error && !page.notNamed && !page.thin);
  const take = (key, limit = 8) => unique(read.flatMap(page => page[key] ?? [])).slice(0, limit);
  const contact = Object.fromEntries(['discouraged', 'welcome', 'conditional', 'noReply']
    .map(kind => [kind, unique(read.flatMap(page => page.contact?.[kind] ?? [])).slice(0, 3)]));
  const stances = read.map(page => page.ai).filter(Boolean);
  const order = ['strict', 'conditional', 'permissive', 'unknown'];
  const directives = stances.reduce((sum, stance) => sum + (stance.directives ?? 0), 0);
  const ai = {
    level: order.find(level => stances.some(stance => stance.level === level)) ?? 'unknown',
    snippets: unique(stances.flatMap(stance => stance.snippets ?? [])).slice(0, 4), ...(directives ? { directives } : {}),
  };
  return {
    checkedAt,
    pages: pages.map(page => ({
      url: page.url, kind: page.kind, status: page.error ? 'unreachable' : page.notNamed ? 'notNamed' : page.thin ? 'thin' : 'read', message: page.error || page.message || undefined,
    })),
    recruiting: {
      statements: unique(read.flatMap(page => page.recruiting?.statements ?? [])).slice(0, 8),
      posted: read.map(page => page.recruiting?.posted).find(Boolean) ?? '',
      deadline: read.map(page => page.recruiting?.deadline).find(Boolean) ?? '',
    },
    contact: { policy: policyOf(contact), ...contact },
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
const SKIP_LINK = /\.(?:pdf|docx?|pptx?|zip|png|jpe?g|gif|mp4)(?:$|\?)|\b(?:calendar|news|events?|talks?|teaching|courses?|blog|twitter|linkedin|scholar\.google|github\.com\/[^/]+$)\b|\/(?:user\/)?(?:login|log-in|signin|sign-in|sso|cas\/login|shibboleth|auth|(?:wp-)?admin|edit)(?:\/|\.\w+|\?|$)/i;
export const hostingPlatforms = /(?:^|\.)(?:wixsite\.com|sites\.google\.com|github\.io|squarespace\.com|wordpress\.com|notion\.site|webflow\.io|netlify\.app|vercel\.app|weebly\.com|gitlab\.io|hcommons\.org)$/i;

// One site per host: on a university domain a lab subdomain and the registrar are different sites.
function siteKey(url) {
  const host = url.hostname.replace(/^www\./, '');
  if (hostingPlatforms.test(host)) return `${host}${url.pathname.split('/').slice(0, 2).join('/')}`;
  return host;
}

/** Links on a PI page that likely lead to recruiting, "join us" or FAQ pages on the same site, best first. */
export function findJoinLinks(html, pageUrl, limit = 3, hosts = new Set()) {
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
    // The openings page of their lab may sit on the lab's own site.
    if ((siteKey(url) !== siteKey(base) && !isHome(url, hosts)) || url.href.replace(/\/$/, '') === base.href.replace(/\/$/, '')) continue;
    const label = match[4].replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    if (SKIP_LINK.test(url.href) || label.length > 80) continue;
    // A page for post-docs or undergraduates answers nothing for a PhD applicant.
    const where = `${label} ${url.pathname}`;
    if (/post-?doc|undergrad|high-?school|\bmasters?\b|\binterns?\b|visitors?/i.test(where) && !/ph\.?d|doctoral|\bgrad(?:uate)?\b/i.test(where)) continue;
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
// Forms, calendars, ticket portals and short links are where a page sends people, not a page about anyone.
const FORM_HOSTS = /(?:^|\.)(?:service-now\.com|forms\.gle|docs\.google\.com|drive\.google\.com|calendar\.google\.com|qualtrics\.com|airtable\.com|typeform\.com|calendly\.com|jotform\.com|surveymonkey\.com|smartsheet\.com|zoom\.us|eventbrite\.com|bit\.ly|tinyurl\.com|amazon\.com)$|^go\./i;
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
  const lasts = asNames(name).map(item => nameParts(item).at(-1) ?? '').filter(part => part.length >= 4);
  const found = new Map();
  const anchors = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi;
  for (const match of String(html).matchAll(anchors)) {
    const raw = (match[1] || match[2] || match[3] || '').replace(/&amp;/g, '&');
    if (!raw || raw.startsWith('#') || /^(?:mailto|tel|javascript):/i.test(raw)) continue;
    let url;
    try { url = new URL(raw, base); } catch { continue; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || SOCIAL.test(url.href) || SKIP_LINK.test(url.href) || FORM_HOSTS.test(url.hostname)) continue;
    url.hash = '';
    if (url.href.replace(/\/$/, '') === base.href.replace(/\/$/, '')) continue;
    const label = match[4].replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
    const where = fold(`${url.hostname}${url.pathname}`);
    const named = lasts.some(last => where.includes(last));
    const labelled = PERSONAL_LABEL.test(label) && label.length <= 40;
    const sameSite = url.hostname === base.hostname;
    const institution = host => host.split('.').slice(-2).join('.');
    const sameInstitution = institution(url.hostname) === institution(base.hostname);
    // Within the institution, only a page under the person's name is theirs (the department's own profile pages
    // excluded); elsewhere a "website" link or their name in the address is.
    if (url.pathname.replace(/\/$/, '') === '' && sameInstitution && !lasts.some(last => fold(url.hostname).includes(last))) continue;
    if (strict) {
      if (!(named || lasts.some(last => fold(label).includes(last)))) continue;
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
  const parts = asNames(name).flatMap(nameParts);
  const where = fold(`${url.hostname}${url.pathname}`);
  if (isHome(url, homeHosts) || url.pathname.startsWith('/~') || parts.some(part => part.length >= 4 && where.includes(part))) return true;
  const text = String(html);
  const heading = fold(`${/<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1] ?? ''} ${/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(text)?.[1] ?? ''}`.replace(/<[^>]*>/g, ' '));
  if (asNames(name).some(item => nameParts(item).at(-1)?.length >= 3 && namesPerson(heading, item))) return true;
  // A lab's own subdomain (langcog.stanford.edu) at its root is the lab's site. Any other page on a university, hospital
  // or company host is someone else's until the catalog or the PI's own profile links to it.
  return !/^www\./i.test(url.hostname) && url.hostname.split('.').length >= 3 && ROOT_PATH.test(url.pathname) && !SHARED_HOSTS.test(url.hostname);
}

/**
 * Hosts that are the person's own site according to the catalog: a host carrying their name, a lab subdomain at its
 * root, or a non-university site that is not a directory profile. A department host is never one, even when a profile
 * on it carries the name. A lab that lives in a folder of a shared host ("u.osu.edu/lab/") adds that folder: every page
 * inside it is the lab's, its neighbors are not.
 */
export function homeHostsFor(name, urls, labUrl = '') {
  const parts = asNames(name).flatMap(nameParts).filter(part => part.length >= 4);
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
    else if (raw === labUrl && !root) hosts.add(`${url.hostname}${url.pathname.replace(/\/?$/, '/')}`);
  }
  return hosts;
}

/** Whether an address is on one of the person's own sites, given as whole hosts or as a lab's folder on a shared host. */
export function isHome(url, homes) {
  if (homes.has(url.hostname)) return true;
  const address = `${url.hostname}${url.pathname}/`;
  return [...homes].some(home => home.includes('/') && address.startsWith(home));
}

// ---------- people who moved ----------

// "Nanyang Technological University", "University of California, San Francisco", "Georgia Institute of Technology".
const SCHOOL_NAME = new RegExp(String.raw`\b(?:University of (?:the )?[A-Z][\w.'’-]+(?:(?:,? (?:at )?|[-–])[A-Z][\w.'’-]+){0,3}|(?:[A-Z][\w.'’&-]+ ){1,4}(?:University|Institute of Technology|College)(?:(?: at |, |[-–])[A-Z][\w.'’-]+(?: [A-Z][\w.'’-]+)?)?)`, 'g');
// What people call their university. Its id in the tracker ("umd", "ucla", "pitt") counts too.
const SHORT_NAMES = { gatech: 'georgia tech', psu: 'penn state', vt: 'virginia tech', tamu: 'texas a&m', utexas: 'ut austin', cuboulder: 'cu boulder', uiuc: 'illinois', uw: 'washington' };
const GENERIC = new Set(['university', 'of', 'the', 'at', 'and', 'college', 'institute', 'technology', 'main', 'campus', 'school', 'department']);
const schoolWords = name => fold(name).replace(/['’]s\b/g, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(word => word.length > 1 && !GENERIC.has(word));
/** "University of Michigan" and "University of Michigan–Ann Arbor" are one school; "Michigan State University" is not. */
function sameSchool(a, b) {
  const [first, second] = [schoolWords(a), schoolWords(b)];
  if (!first.length || !second.length) return true;
  return first.every(word => second.includes(word)) || second.every(word => first.includes(word));
}
const APPOINTMENT = /\b(?:professor|faculty member|lecturer|research scientist)\b/i;
const NOT_CURRENT = /\b(?:was|were|former(?:ly)?|previous(?:ly)?|prior|before|until|earned|received|ph\.?\s?d\.?(?:,| from| in| at)|b\.?s\.?c?\.? |postdoc\w*|visiting|visited|adjunct|affiliat\w*|courtesy|honorary|emerit\w*|guest|collaborat\w*|student of|advised by|joint(?:ly)?|award|prize|fellow at)\b/i;
const HEADED_THERE = new RegExp(String.raw`\b(?:I|we|my (?:lab|group)|our (?:lab|group)|the (?:lab|group))\b[^.!?;]{0,30}?\b(?:(?:will be|will|am|are|is|have|has|['’]ll|['’]ve|['’]m) (?:\w+ ){0,2}?(?:mov(?:e|ing|ed) (?:\w+ ){0,3}?to|relocat(?:e|ing|ed) to|join(?:ing)?|start(?:ing)? (?:\w+ ){0,6}?at)|(?:recently |just )?moved (?:\w+ ){0,3}?to)\b`, 'i');

/**
 * Where a person's own pages place them now, when that is another university: a current professorship elsewhere, or a
 * stated move. Returns null where the pages still give them a post at the tracked school, and for visiting, adjunct
 * and past posts. Meant as a reason to look, never as proof.
 */
export function placedElsewhere(sections, { names, schools }) {
  const short = new RegExp(String.raw`\b(?:${schools.flatMap(school => [school.id, SHORT_NAMES[school.id]]).filter(Boolean).join('|')})\b`, 'i');
  let found = null;
  for (const text of sections.slice(0, 160)) {
    if (text.length > 700 || isCitation(text)) continue;
    const speaks = /^\W*(?:(?:hi|hello)\b[^.!?]{0,40}[.!,]\s*)?(?:I|I['’]m)\b/i.test(text) || asNames(names).some(name => namesPerson(text.slice(0, 120), name));
    const moving = HEADED_THERE.exec(text);
    const post = speaks && APPOINTMENT.test(text) && /\b(?:am|is|['’]m)\b/i.test(text);
    if (!moving && !post) continue;
    const named = [...text.matchAll(SCHOOL_NAME)].map(match => ({ name: match[0].replace(/['’]s\b.*$/, ''), at: match.index }));
    if (short.test(text) || named.some(item => schools.some(school => sameSchool(school.name, item.name)))) { if (post) return null; continue; }
    const place = named.find(item => (moving ? item.at >= moving.index && item.at - moving.index < 140 : !NOT_CURRENT.test(text.slice(0, item.at))));
    if (place && !found) found = { school: place.name, text: clip(text), moving: Boolean(moving) };
  }
  return found;
}

/**
 * A site the PI's own profile links to as theirs ("Lab website"): trusted as their site when it is off the university
 * domain and the link points at the site itself rather than a page deep inside a large organization's site.
 */
export function personalHost(url, name) {
  const value = url instanceof URL ? url : new URL(url);
  if (INSTITUTIONAL.test(value.hostname) || SHARED_HOSTS.test(value.hostname) || AGGREGATORS.test(value.hostname)) return false;
  const parts = asNames(name).flatMap(nameParts).filter(part => part.length >= 4);
  // An organization's profile of the PI ("knightcolumbia.org/people/…") is about them, but the site is not theirs.
  if (PROFILE_PATH.test(`${value.pathname}/`) && !parts.some(part => fold(value.hostname).includes(part))) return false;
  const depth = value.pathname.split('/').filter(Boolean).length;
  return depth <= 1 || parts.some(part => fold(`${value.hostname}${value.pathname}`).includes(part));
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
