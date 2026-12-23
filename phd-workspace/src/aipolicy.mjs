// What a program or graduate school lets applicants do with AI in their materials. A rule often stands in the words
// around a sentence: the "PROHIBITED" column of a table, or the line before a list ("Unethical use would include:").
// So the page is read with its headings, lists and tables, never as loose sentences.
import { plainText } from './watch.mjs';

export const RESTRICTIVE = { prohibited: 3, conflicting: 2, conditional: 1, allowed: 0 };
export const stricter = (a, b) => ((RESTRICTIVE[b] ?? -1) > (RESTRICTIVE[a] ?? -1) ? b : a) || '';

const clip = (text, max = 420) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const wordCount = text => text.split(/\s+/).filter(Boolean).length;

// ---------- the page as lines, each with the heading, list or table column it belongs to ----------

const BLOCK_TAG = /<(\/?)(h[1-6]|p|ul|ol|li|dl|dt|dd|table|caption|tr|td|th|div|section|article|blockquote|summary|button|br|hr|main|header)\b[^>]*>/gi;
const HEADING = /^(?:h[1-6]|dt|summary|button|caption)$/;

function blocksOf(html) {
  const body = html.replace(/<(nav|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  const lines = [];
  const lists = [];
  const tables = [];
  let headings = [];
  let lead = '';
  let kind = '';
  let from = 0;
  const flush = until => {
    const raw = body.slice(from, until);
    const text = plainText(raw);
    if (!text) return;
    const table = tables.at(-1);
    const cell = table && table.col >= 0 && !lists.some(list => list.table === table);
    if (cell && table.row === 0) table.heads[table.col] = `${table.heads[table.col] ?? ''} ${text}`.trim();
    // A line that is bold from end to end works as a heading.
    const bold = !cell && !lists.length && wordCount(text) <= 12 && /^\s*(?:<[^>]+>\s*)*<(?:strong|b)\b[^>]*>[^<]*<\/(?:strong|b)>\s*(?:<[^>]+>\s*)*$/i.test(raw);
    const isHeading = HEADING.test(kind) || bold;
    const list = lists.at(-1);
    lines.push({
      text, heading: headings.at(-1)?.text ?? '', above: headings.map(item => item.text), isHeading, lead: list ? list.lead : '', item: Boolean(list) || kind === 'li',
      column: cell && table.row > 0 ? table.heads[table.col] ?? '' : '', row: cell && table.row > 0 ? `${tables.length}:${table.id}:${table.row}` : '',
    });
    if (isHeading) {
      const level = Number(/^h([1-6])$/.exec(kind)?.[1] ?? 7);
      headings = [...headings.filter(item => item.level < level), { text, level }];
    }
    if (!list) lead = text;
    else list.last = text;
  };
  let ids = 0;
  for (const match of body.matchAll(BLOCK_TAG)) {
    const [tag, closing, raw] = match;
    const name = raw.toLowerCase();
    flush(match.index);
    from = match.index + tag.length;
    kind = closing || name === 'br' ? (name === 'br' ? kind : '') : name;
    if (name === 'ul' || name === 'ol') {
      if (closing) lists.pop();
      else lists.push({ lead: lists.at(-1)?.last ?? lead, last: '', table: tables.at(-1) });
    } else if (name === 'table') {
      if (closing) tables.pop(); else tables.push({ id: ids++, row: -1, col: -1, heads: [] });
    } else if (tables.length && !closing) {
      const table = tables.at(-1);
      if (name === 'tr') { table.row++; table.col = -1; } else if (name === 'td' || name === 'th') table.col++;
    }
  }
  flush(body.length);
  // Items typed as "• one <br> • two" arrive as separate lines already; several on one line are parted here.
  return lines.flatMap(line => (/^\s*[•‣▪]/.test(line.text)
    ? line.text.split(/\s*[•‣▪]\s*/).filter(Boolean).map(text => ({ ...line, text, item: true })) : [line]));
}

// ---------- what a phrase allows ----------

// Names of degrees, courses and research fields are not rules about using AI.
const AI_AS_SUBJECT = new RegExp([
  String.raw`\b(?:M\.?S\.?|M\.?A\.?|B\.?S\.?|M\.?Eng\.?|master['’]?s?|ph\.?\s?d\.?|doctorate|degrees?|programs?|majors?|minors?|certificates?|tracks?|concentrations?|speciali[sz]ations?|courses?|research|cent(?:er|re)|institute|lab|school|department|faculty|experts?|interests?|advances|foundations|careers?|background|experience) (?:in|of|on|for|at) (?:[\w-]+ (?:and |& )?){0,3}?(?:generative AI|artificial intelligence|AI)\b`,
  String.raw`\b(?:generative AI|artificial intelligence|AI) (?:and (?:machine learning|society|ethics|governance|data)|governance|research(?:ers?)?|lab|institute|cent(?:er|re)|programs?|degrees?|systems|innovation|initiative|safety|for (?:science|health|medicine|good))\b`,
].join('|'), 'gi');
const AI = /\b(?:Gen(?:erative)?[ -]?AI|(?:generative )?artificial intelligence|ChatGPT|GPT-?\d|Copilot|Gemini|Grammarly|large language models?|language models?|chatbots?)\b|\bAI\b|\bLLMs?\b/;
const AI_ANY_CASE = /\b(?:gen(?:erative)?[ -]?AI|generative artificial intelligence|artificial intelligence|chatgpt|large language models?)\b/i;
const mentionsAi = text => { const rest = String(text).replace(AI_AS_SUBJECT, ' '); return AI.test(rest) || AI_ANY_CASE.test(rest); };
const APPLICATION = /\b(?:applications?|applicants?|applying|statements?|essays?|writing samples?|admissions?|materials|submit(?:ted)?|cover letters?)\b/i;
// Rules for people who are not applying: enrolled students, instructors, reviewers and letter writers.
const NOT_APPLICANTS = /\b(?:recommenders?|letter writers?|referees?|reviewers?|(?:admissions?|review) committees?|instructors?|coursework|classrooms?|syllab\w+|theses|thesis|dissertations?|qualifying exams?|enrolled students?|current students?)\b/i;

const NEGATED = String.raw`(?:not|never|n['’]t)(?: be)?(?: \w+)? ?(?:permitted|allowed|acceptable|appropriate|permissible|ethical|okay|ok)`;
const NO = new RegExp([
  String.raw`\b(?:may|must|should|can|could|shall|will)(?: |)(?:not|n['’]t)\b(?! (?:need|have|limited|only|hesitate|worry|change|mean|assume|anticipate|reali[sz]e|know|expect|be aware|treat|endorse|always|necessarily)\b)`,
  String.raw`(?:^|[.:;,]\s*|\b(?:please|you|applicants?|students?) )do(?:es)?(?: not|n['’]t) (?:use|submit|rely|ask|let|have|allow|permit|accept|copy|paste)\b`, String.raw`\bcannot\b(?! guarantee)`, String.raw`\bnever\b`,
  NEGATED, String.raw`\bprohibit\w*`, String.raw`\bforbid\w*`, String.raw`\bunacceptable\b`, String.raw`\bunethical\w*`, String.raw`\binappropriate\w*`,
  String.raw`\bimpermissible\b`, String.raw`\bdisallow\w*`, String.raw`\bban(?:s|ned)?\b`, String.raw`\bdisqualif\w*`, String.raw`\bgrounds for\b`, String.raw`\bacademic dishonesty\b`, String.raw`\b(?:revok|rescind)\w*`, String.raw`\bplagiari\w*`, '[✗✘❌🚫]',
].join('|'), 'i');
const YES = /\b(?:may|can|could) (?:\w+ ){0,2}?(?:use[ds]?|utili[sz]e[ds]?|consult(?:ed)?|help|assist|rely|turn to|be (?:helpful|useful))\b|\b(?:is|are|it['’]?s) (?:\w+ )?(?:permitted|allowed|acceptable|appropriate|permissible|fine|ok|okay|great|useful|helpful)\b|^\W*(?:permitted|allowed|acceptable|appropriate|ethical|permissible)\b|\b(?:permitted|acceptable|appropriate|allowed|ethical|allowable|encouraged) (?:\w+ ){0,3}?(?:uses?|ways?|examples?)\b|\bethically use\b|\b(?:welcome|free|encourage[ds]?) to use\b|[✓✔✅]/i;
const LIMITED = /\b(?:limited|sparingly|cautio\w*|with care|carefully|judicious\w*|supportive|in moderation|at your own risk|only (?:as|for|to|in)|discourag\w*|not recommend\w*|recommend(?:ed|s)? against|refrain|avoid)\b/i;
const NO_AS_WORDS = new RegExp(`${NO.source}`, 'gi');

/** 'prohibited', 'conditional', 'allowed', or '' when the words give no rule, or give both. */
function ruleIn(text) {
  const no = NO.test(text);
  const yes = YES.test(text.replace(NO_AS_WORDS, ' '));
  if (no && yes) return '';
  if (no) return 'prohibited';
  if (LIMITED.test(text)) return 'conditional';
  return yes ? 'allowed' : '';
}
/** The rule a heading, a table column or the line before a list gives to what stands under it. A question gives none. */
const ruleOver = text => (!text || /\?\s*$/.test(text) || wordCount(text) > 45 ? '' : ruleIn(text));

const WRITTEN = String.raw`(?:statements?|essays?|texts?|contents?|prose|responses?|answers?|materials?|writing samples?|portfolios?|portions?|parts?|sections?|paragraphs?|sentences?|language|documents?|(?:cover )?letters?|applications?|work|it|them|all|any)`;
const CAPABILITIES = [
  ['brainstorming', /\bbrainstorm\w*|\b(?:explor|generat|develop|suggest|find)\w* (?:\w+ ){0,3}?(?:ideas?|topics?)\b|\bideas? (?:generated|generation)\b/i],
  ['outlining', /\boutlin\w*|\bstructur(?:e|ing) (?:(?:your|the|an?|their) \w+|(?:and \w+ )?writing)|\bsupport (?:\w+, )*organi[sz]ation\b|\borgani[sz](?:e|ing) (?:your |their )?(?:\w+ )?(?:ideas|thoughts|essays?|statements?)\b/i],
  ['drafting', new RegExp([
    String.raw`(?<!\b(?:you|your|they|their|applicants?|yourself|own|academic|personal|final|required) )\b(?:draft|re-?write|write|writing|compos|generat|produc|creat|author)(?:e|es|s|ing)?\b(?! (?:samples?|topics?|ideas?|style|cent(?:er|re)|tools?|assistants?|skills?|tutors?))[^.;:]{0,70}?\b${WRITTEN}\b`,
    String.raw`\b(?:AI|GenAI|ChatGPT|LLM|machine|computer)[ -](?:generated|written|authored|drafted|produced|created)\b`,
    String.raw`\b(?:written|generated|produced|drafted|authored|created|composed)\b[^.;:]{0,40}?\b(?:by|with|using|through)\b[^.;:]{0,30}?\b(?:AI|artificial intelligence|GenAI|ChatGPT|LLMs?|language models?|chatbots?)\b`,
    String.raw`\bsubstantive(?:ly)?\b`, String.raw`\breplace your (?:\w+ ){0,3}?voice\b`,
  ].join('|'), 'i')],
  ['editing', /\bgrammar\b|\bspell(?:ing)?\b|\bproof-?read\w*|\bcopy-?edit\w*|\bpolish(?:ing)?\b|\bpunctuation\b|\b(?:minor|light) edit(?:s|ing)?\b|\bediting (?:writing|your)\b|\bgeneral editing\b/i],
];
// "Your essays must be your own work": the applicant has to be the one who writes.
const OWN_WORK = /\b(?:must|should|needs? to|have to|has to|expected? to|required? to|will be asked to|attest\w*|certif\w*|affirm\w*)\b[^.;]{0,140}?\b(?:(?:your|their|the applicant['’]s|his or her) own (?:\w+[, ]+(?:and )?){0,3}?(?:work|words?|writing|ideas|voice|thoughts?|thinking)|sole(?:ly)? (?:the )?(?:author\w*|by)|(?:authored|written|completed|prepared) (?:entirely |solely |only )?by (?:you|the applicant)\b)|\bsole author\b|\bapplicant-generated\b|\bexpected to be (?:your|their) own\b/i;
// "It should primarily be the voice of the applicant": help is fine, handing the writing over is not.
const MAINLY_OWN = /\b(?:primar(?:y|ily)|mainly|mostly|largely)\b[^.;]{0,60}?\b(?:voice|author|work|words?|writing)\b/i;
const ASK_FIRST = /\b(?:ask|check with|contact|consult|confirm with) (?:the|your|each) (?:\w+ ){0,2}?(?:program|department|school|admissions)\b/i;
const PASSED_OFF = /\b(?:re)?present\w*\b[^.;]{0,160}?\bas (?:your|their|his or her|one['’]s) own\b/i;
const DISCLOSE = /\bdisclos\w*|\b(?:must|should|needs? to|has to) be (?:\w+ )?(?:cited|disclosed|acknowledged|declared|credited|noted|documented)\b|\backnowledge (?:your |any |the |their )?(?:use|AI|how)\b|\b(?:describe|explain|state|indicate|declare|note|cite) (?:\w+ ){0,3}?(?:how|whether|if|your use|the use|any use|use)\b/i;
const ATTEST = /\b(?:attest\w*|certif(?:y|ies|ication)|affirm\w*|sign(?:ed|ature)?|confirm (?:that|by))\b/i;
// The clause that says how far something goes ("as long as the final writing is yours") names no further use.
const CONDITION = /\s*(?:[—–-]\s*)?\b(?:as long as|so long as|provided(?: that)?|on (?:the )?condition|if (?:and only if )?the final)\b.*$/i;
// "Forbidden, as opposed to minor edits": what follows is ruled the other way.
const EXCEPTION = /,?\s*\b(?:as opposed to|other than|except(?:ing)?(?: for| to| when)?|with the exception of|apart from|aside from)\b([^,;.]*),?/i;
const CLAUSES = /;\s+|,?\s+\b(?:but|however|although|though|whereas|while|rather than|instead of|unless)\b,?\s+|\s+[—–]\s+(?=(?:but|not|never|do not)\b)/i;

/**
 * Classify what a page allows applicants to do with AI in their materials.
 * @param {string} html the page's markup, as `fetchOfficial` returns it
 * @param {string} [url]
 * @param {object} [options]
 * @param {boolean} [options.dedicated] the whole page is about applicants' use of AI
 */
export function readAiPolicy(html, url = '', { dedicated = false } = {}) {
  const capabilities = {};
  const found = [];
  let disclosure = false;
  let attestation = false;
  let limited = false;
  const lines = blocksOf(html);
  const rowRules = new Map();
  for (const line of lines) if (line.row && !ruleOver(line.column) && wordCount(line.text) <= 4) {
    const rule = /^\W*yes\b/i.test(line.text) ? 'allowed' : /^\W*no\b/i.test(line.text) ? 'prohibited' : ruleOver(line.text);
    if (rule) rowRules.set(line.row, rule);
  }
  const note = (id, rule) => { capabilities[id] = capabilities[id] === undefined ? rule : stricter(capabilities[id], rule); };

  lines.forEach((line, index) => {
    const { text, heading, lead, column, above } = line;
    if (line.isHeading || wordCount(text) < 3 || text.length > 2500) return;
    const under = [...above, lead, column].filter(Boolean);
    if (NOT_APPLICANTS.test(`${heading} ${lead}`) && !/\b(?:your?|applicants?|application)\b/i.test(`${heading} ${lead}`)) return;
    const about = mentionsAi(text) || under.some(mentionsAi);
    if (!dedicated && (!about || !(APPLICATION.test(text) || under.some(part => APPLICATION.test(part))))) return;
    if (NOT_APPLICANTS.test(text) && !/\byour?\b/i.test(text)) return;
    const over = ruleOver(column) || rowRules.get(line.row) || (line.item ? ruleOver(lead) || ruleOver(heading) : '');
    // "Can I use ChatGPT for my statement?" "No, …": the question says what, and the answer says whether.
    const asked = /\?\s*$/.test(heading) && lines[index - 1]?.isHeading ? /^\W*(yes|no)\b/i.exec(text)?.[1].toLowerCase() : '';
    const sentences = text.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z“"])/);
    let rules = 0;
    let heard = mentionsAi(text.slice(0, sentences[0].length)) || under.some(mentionsAi) || dedicated;
    if (asked) {
      for (const [id, pattern] of CAPABILITIES) if (pattern.test(heading)) { note(id, asked === 'no' ? 'prohibited' : 'allowed'); rules++; }
      if (rules) found.push({ text: `${heading} ${sentences.slice(0, 2).join(' ')}`, rule: asked === 'no' ? 'prohibited' : 'allowed' });
    }
    for (const sentence of sentences) {
      heard ||= mentionsAi(sentence);
      if (!heard || /^\W*(?:example|sample)\b/i.test(sentence) || /^[“"]/.test(sentence)) continue;
      // Asking a friend or a mentor for help is a different rule.
      if (!mentionsAi(sentence) && /\b(?:other (?:individuals|people)|others|someone else|another person|friends?|mentors?)\b/i.test(sentence)) continue;
      const own = OWN_WORK.test(sentence);
      const passedOff = PASSED_OFF.test(sentence);
      const discloses = DISCLOSE.test(sentence) && /\b(?:must|should|required?|asked|please|add|will)\b/i.test(sentence);
      const attests = ATTEST.test(sentence) && /\b(?:must|will|required?|requires|asked|need)\b/i.test(sentence) && !/\bfalse(?:ly)?\b/i.test(sentence) && (own || mentionsAi(sentence));
      disclosure ||= discloses && mentionsAi(sentence);
      attestation ||= attests;
      let rule = '';
      if (own) { note('drafting', 'prohibited'); rule = 'prohibited'; }
      else if (MAINLY_OWN.test(sentence)) { note('drafting', 'conditional'); rule = 'conditional'; limited = true; }
      if (ASK_FIRST.test(sentence) && mentionsAi(sentence)) { limited = true; rule ||= 'conditional'; }
      if (passedOff) {
        // Ideas from AI may help as long as they are not claimed; text from AI may not be handed in as one's own.
        const ideas = /\bideas?\b/i.test(sentence);
        note(ideas ? 'brainstorming' : 'drafting', ideas ? 'conditional' : 'prohibited');
        rule ||= ideas ? 'conditional' : 'prohibited';
      }
      for (const clause of passedOff || own ? [] : sentence.split(CLAUSES)) {
        const except = EXCEPTION.exec(clause)?.[1] ?? '';
        const part = except ? clause.replace(EXCEPTION, ' ') : clause;
        // A ban in the sentence itself outranks the "Permitted" above it.
        const verdict = stricter(over, ruleIn(part));
        if (!verdict) continue;
        if (except && verdict === 'prohibited') for (const [id, pattern] of CAPABILITIES) if (pattern.test(except)) note(id, 'allowed');
        const uses = part.replace(CONDITION, '');
        if (verdict === 'conditional') limited = true;
        for (const [id, pattern] of CAPABILITIES) {
          if (!pattern.test(uses)) continue;
          note(id, verdict);
          rule = rule ? stricter(rule, verdict) : verdict;
        }
        if (!rule && verdict === 'conditional' && mentionsAi(part)) rule = 'conditional';
      }
      if (discloses && mentionsAi(sentence)) found.push({ text: sentence, rule: 'required' });
      else if (rule) found.push({ text: sentence, rule, general: own || passedOff });
      else if (attests) found.push({ text: sentence, rule: 'required' });
    }
  });

  const rules = Object.values(capabilities);
  const level = capabilities.drafting === 'prohibited' || (rules.includes('prohibited') && !rules.includes('allowed')) ? 'prohibited'
    : rules.some(rule => rule !== 'allowed') || limited || disclosure || attestation ? 'conditional' : rules.length ? 'allowed' : 'unknown';
  // One quote for each kind of rule first, the most direct wording before "must be your own work", then more of them.
  const quotes = [...new Map(found.map(item => [item.text, item])).values()].sort((a, b) => Number(Boolean(a.general)) - Number(Boolean(b.general)));
  const picked = new Set(['prohibited', 'required', 'conditional', 'allowed'].map(rule => quotes.find(item => item.rule === rule)).filter(Boolean));
  for (const item of quotes) if (picked.size < 5) picked.add(item);
  const order = ['prohibited', 'required', 'conditional', 'allowed'];
  const snippets = [...picked].sort((a, b) => order.indexOf(a.rule) - order.indexOf(b.rule)).map(({ text, rule }) => ({ text: clip(text), rule, ...(url ? { url } : {}) }));
  return { level, capabilities, disclosure, attestation, snippets };
}

const same = text => plainText(String(text)).normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** A page whose address says that it is about AI holds nothing but such rules. */
export const isAiPolicyPage = url => /(?:^|[/_-])(?:gen-?ai|generative-ai|ai)(?:[/_.-]|$)/i.test(new URL(url).pathname);

/** Several pages of one program: the strictest rule wins for each use. */
export function combinePolicies(found) {
  const known = found.filter(policy => policy.level !== 'unknown');
  const capabilities = {};
  for (const policy of known) for (const [id, rule] of Object.entries(policy.capabilities)) capabilities[id] = capabilities[id] === undefined ? rule : stricter(capabilities[id], rule);
  return {
    level: ['prohibited', 'conditional', 'allowed'].find(level => known.some(policy => policy.level === level)) ?? 'unknown', capabilities,
    disclosure: known.some(policy => policy.disclosure), attestation: known.some(policy => policy.attestation),
    snippets: [...new Map(known.flatMap(policy => policy.snippets).map(item => [item.text, item])).values()].slice(0, 6),
  };
}

/** Which of the quotes that a person checked are no longer on the page. */
export function missingQuotes(html, quotes) {
  const page = same(html);
  return quotes.filter(quote => !page.includes(same(quote)));
}
