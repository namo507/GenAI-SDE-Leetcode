// Anti-slop audit: checks the applicant's own text against a PI's profile. Every check is rule-based and explainable,
// runs in the browser, and only reports; nothing here rewrites the applicant's sentences.

const STOP = new Set(`a about above across after again against all almost also although always am among an and another any are around
as at be because been before being below between both but by can could did do does doing done down during each either else even
ever every few for from further had has have having he her here hers herself him himself his how however i if in into is it its
itself just least less like made make many may me might more most much must my myself neither no nor not now of off often on once
one only or other others our ours ourselves out over own per perhaps please rather same several she should since so some such than
that the their theirs them themselves then there these they this those though through thus to too toward towards under until up upon
us very via was we well were what when where whether which while who whom whose why will with within without would yet you your
yours yourself yourselves also using use used uses based new paper papers work works study studies research approach approaches
method methods result results show shows propose proposes present presents across within including include includes`.split(/\s+/));

const words = text => String(text ?? '').trim().split(/\s+/).filter(Boolean);
export const wordCount = text => words(text).length;
const fold = text => String(text ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Content-word stems used for similarity: lower case, no stop words, light suffix stripping. */
export function stems(text) {
  return fold(text).replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(word => word.length > 2 && !STOP.has(word)).map(word => {
    if (word.length > 5 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (word.length > 6 && word.endsWith('ing')) return word.slice(0, -3);
    if (word.length > 5 && word.endsWith('ed')) return word.slice(0, -2);
    if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
  });
}

/** Sentences, keeping line breaks as boundaries (subject lines, greetings and sign-offs stay separate). */
export function sentences(text) {
  return String(text ?? '').split(/\n+/).flatMap(line => line.split(/(?<=[.!?…])\s+(?=[A-Z“"(\[])/)).map(item => item.trim()).filter(Boolean);
}

const isFrame = line => /^(?:subject:|dear\b|hi\b|hello\b|best(?: regards)?,?$|sincerely,?$|thank you,?$|thanks,?$|regards,?$|cheers,?$|warmly,?$)/i.test(line.trim())
  || /^(?:https?:\/\/|\S+@\S+)/.test(line.trim()) || (wordCount(line) <= 4 && !/[.?!]$/.test(line.trim()));
export const bodySentences = text => sentences(text).filter(line => !isFrame(line));
const paragraphs = text => String(text ?? '').split(/\n\s*\n/).map(item => item.trim()).filter(item => item && !isFrame(item));

// ---------- TF-IDF ----------

export function vectorize(tokens) {
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

export function idfFor(documents) {
  const df = new Map();
  for (const tokens of documents) for (const token of new Set(tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  const total = documents.length + 1;
  return token => Math.log(total / ((df.get(token) ?? 0) + 1)) + 1;
}

function weighted(counts, idf) {
  const vector = new Map();
  let norm = 0;
  for (const [token, count] of counts) {
    const value = (1 + Math.log(count)) * idf(token);
    vector.set(token, value);
    norm += value * value;
  }
  return { vector, norm: Math.sqrt(norm) || 1 };
}

export function cosine(a, b) {
  let dot = 0;
  const [small, large] = a.vector.size < b.vector.size ? [a, b] : [b, a];
  for (const [token, value] of small.vector) dot += value * (large.vector.get(token) ?? 0);
  return dot / (a.norm * b.norm);
}

/** The documents most similar to `text`, for the 50-professor swap test. */
export function nearestDocuments(text, documents, limit = 50) {
  const tokens = documents.map(item => stems(item.text));
  const idf = idfFor([stems(text), ...tokens]);
  const base = weighted(vectorize(stems(text)), idf);
  return documents.map((item, index) => ({ item, sim: cosine(base, weighted(vectorize(tokens[index]), idf)) }))
    .sort((a, b) => b.sim - a.sim).slice(0, limit).map(entry => entry.item);
}

/** The words that set one professor's text apart from the rest of the catalog, most distinctive first. */
export function distinctiveTerms(text, corpus, limit = 25) {
  const counts = vectorize(stems(text));
  const idf = idfFor(corpus.map(item => stems(item)));
  return [...counts].map(([token, count]) => ({ token, score: (1 + Math.log(count)) * idf(token) }))
    .filter(item => item.token.length > 3).sort((a, b) => b.score - a.score).slice(0, limit).map(item => item.token);
}

// ---------- LLM smell, generic openers, flattery ----------

const AI_WORDS = [
  ['delve', /\bdelv(?:e|es|ed|ing)\b/gi], ['tapestry', /\btapestr(?:y|ies)\b/gi], ['intricate', /\bintricac(?:y|ies)|\bintricate\b/gi],
  ['pivotal', /\bpivotal\b/gi], ['testament', /\btestament to\b/gi], ['underscore', /\bunderscor(?:e|es|ed|ing)\b/gi],
  ['showcase', /\bshowcas(?:e|es|ed|ing)\b/gi], ['multifaceted', /\bmultifaceted\b/gi], ['realm', /\brealms?\b/gi],
  ['landscape', /\b(?:research|evolving|digital|academic|ever-changing|complex) landscape\b/gi], ['navigate', /\bnavigat(?:e|es|ed|ing) (?:the|this|complex)\b/gi],
  ['foster', /\bfoster(?:s|ed|ing)?\b/gi], ['leverage', /\bleverag(?:e|es|ed|ing)\b/gi], ['seamless', /\bseamless(?:ly)?\b/gi],
  ['holistic', /\bholistic(?:ally)?\b/gi], ['synergy', /\bsynerg(?:y|ies|istic)\b/gi], ['unwavering', /\bunwavering\b/gi],
  ['profound', /\bprofound(?:ly)?\b/gi], ['embark', /\bembark(?:s|ed|ing)?\b/gi], ['journey', /\b(?:my|this|academic|research) journey\b/gi],
  ['ever-evolving', /\bever[- ](?:evolving|changing)\b/gi], ['groundbreaking', /\bgroundbreaking\b/gi], ['cutting-edge', /\bcutting[- ]edge\b/gi],
  ['game-changer', /\bgame[- ]chang(?:er|ing)\b/gi], ['paradigm shift', /\bparadigm shift\b/gi], ['plethora', /\bplethora\b/gi],
  ['myriad', /\bmyriad\b/gi], ['meticulous', /\bmeticulous(?:ly)?\b/gi], ['invaluable', /\binvaluable\b/gi], ['resonate', /\bresonat(?:e|es|ed|ing)\b/gi],
  ['passion', /\b(?:deeply |truly )?passionate about\b|\bmy passion for\b/gi], ['ignite', /\b(?:ignited|sparked|fueled|fuelled) my (?:interest|passion|curiosity)\b/gi],
  ['rapidly evolving', /\b(?:rapidly|fast)[- ](?:evolving|changing|paced)\b/gi], ['in today’s world', /\bin today['’]s\b/gi],
  ['furthermore', /\b(?:furthermore|moreover|additionally)\b/gi], ['in conclusion', /\bin conclusion\b/gi],
  ['not only… but also', /\bnot only\b[^.]{3,80}\bbut also\b/gi], ['bridge the gap', /\bbridg(?:e|es|ing) the gap\b/gi],
  ['shed light', /\bshed(?:s|ding)? light on\b/gi], ['pave the way', /\bpav(?:e|es|ing) the way\b/gi],
  ['harness', /\bharness(?:es|ing)? the (?:power|potential)\b/gi], ['unlock', /\bunlock(?:s|ing)? the (?:potential|power)\b/gi],
  ['transformative', /\btransformative\b/gi], ['vibrant', /\bvibrant\b/gi], ['elevate', /\belevat(?:e|es|ing)\b/gi], ['empower', /\bempower(?:s|ing)?\b/gi],
  ['aligns perfectly', /\baligns? (?:perfectly|seamlessly|closely|well) with\b/gi], ['a deep dive', /\bdeep dive\b/gi],
  ['crucial role', /\b(?:crucial|vital|key|pivotal) role\b/gi], ['nuanced', /\bnuanced\b/gi],
];
const OPENERS = [
  /^\s*(?:dear [^\n]*\n+\s*)?(?:my name is|i am writing to (?:express|inquire)|i hope (?:this|my) (?:e-?mail|message) finds you|i am reaching out|i came across your|i am a prospective|i recently came across|to whom it may concern|dear sir or madam|ever since i was|since i was (?:a child|young)|i have always been (?:passionate|fascinated|interested))/i,
];
const FLATTERY = /\b(?:groundbreaking|seminal|pioneering|brilliant|incredible|amazing|inspiring|fascinat(?:ing|ed)|remarkable|admire|deeply impressed|honou?red|visionary|world[- ]class|renowned|esteemed|outstanding work)\b/gi;
const CYNICAL = /\b(?:flawed|fails? to|overlook(?:s|ed)?|naive|wrong|ignores?|problematic|outdated|misguided|neglect(?:s|ed)?|superficial|simplistic)\b/gi;
const CONSTRUCTIVE = /\b(?:I would|could|one way|might|a next step|extend|build on|test whether|what if|would it)\b/i;

export function aiPhrases(text) {
  const hits = [];
  for (const [label, pattern] of AI_WORDS) {
    for (const match of String(text).matchAll(pattern)) hits.push({ label, text: match[0], index: match.index });
  }
  const dashes = (String(text).match(/—|–|\s--\s/g) ?? []).length;
  const perHundred = dashes / Math.max(1, wordCount(text) / 100);
  return { hits: hits.sort((a, b) => a.index - b.index), dashes, dashHeavy: dashes >= 3 && perHundred > 1.2 };
}

export function genericOpener(text) {
  const body = String(text).replace(/^subject:[^\n]*\n+/i, '');
  return OPENERS.some(pattern => pattern.test(body));
}

/** Sycophantic or cynical: praise words against critique words, and critique offered without a constructive turn. */
export function balance(text) {
  const flattery = [...String(text).matchAll(FLATTERY)].map(match => match[0]);
  const critical = new RegExp(CYNICAL.source, 'i');
  const critique = bodySentences(text).filter(line => critical.test(line));
  const bare = critique.filter(line => !CONSTRUCTIVE.test(line));
  return { flattery, critique: critique.length, bareCritique: bare, verdict: flattery.length >= 2 ? 'sycophantic' : bare.length ? 'contrarian' : 'balanced' };
}

// ---------- fit, humility, accomplishments ----------

const FIT = {
  learn: /\b(?:learn(?:ing)? (?:from|how|to)|I (?:want|hope|need) to (?:learn|develop|build depth|gain|strengthen)|training in|I (?:lack|have not yet|haven['’]t yet|don['’]t yet)|gain experience)\b/i,
  bring: /\b(?:I (?:can |could |would )?(?:bring|contribute|offer|add)|my experience (?:in|with|building)|I have (?:built|developed|designed|run|led|worked))\b/i,
  together: /\b(?:together|collaborat\w*|with your (?:group|lab|team)|in your (?:group|lab)|jointly|we could|your group['’]s|alongside)\b/i,
  transfer: /\b(?:transfer\w*|carr(?:y|ies) over|the same (?:problem|question|logic)|analog\w*|translat\w* (?:to|into)|appl(?:y|ied|ying) (?:it|this|that|the same)[^.]{0,30}\bto\b|maps? onto|parallel)\b/i,
};
export function fitArgument(text) {
  const found = Object.fromEntries(Object.entries(FIT).map(([key, pattern]) => [key, pattern.test(text)]));
  return { ...found, missing: Object.entries(found).filter(([, ok]) => !ok).map(([key]) => key) };
}

const OVERCLAIM = /\b(?:ideal candidate|perfect (?:fit|match|candidate)|uniquely (?:qualified|positioned)|I have mastered|expert in|I will revolutioni[sz]e|no doubt|undoubtedly|I am confident that I (?:will|can)|best (?:suited|candidate)|exceptional(?:ly)? (?:skilled|talented)|I excel)\b/gi;
const HUMBLE = /\b(?:I (?:don['’]t|do not) (?:yet )?know|I am not sure|I['’]m not sure|I (?:need|want) to learn|I was wrong|I underestimated|I missed|I had to (?:rethink|change)|uncertain|I may be wrong|my understanding is)\b/gi;
export function humility(text) {
  const overclaims = [...String(text).matchAll(OVERCLAIM)].map(match => match[0]);
  const humble = [...String(text).matchAll(HUMBLE)].map(match => match[0]);
  return { overclaims, humble, ok: !overclaims.length };
}

const ACCOMPLISHMENT = /\b(?:I|we) (?:built|developed|led|created|designed|implemented|achieved|published|presented|won|managed|launched|delivered|engineered|automated|improved|increased|reduced|spearheaded|architected|deployed|optimi[sz]ed|received|was awarded|authored|co-authored)\b|\b\d+(?:\.\d+)?\s?(?:%|percent|x\b|times\b)/i;
export function accomplishmentRatio(text) {
  const body = bodySentences(text);
  const hits = body.filter(line => ACCOMPLISHMENT.test(line));
  return { ratio: body.length ? hits.length / body.length : 0, sentences: hits, ok: !body.length || hits.length / body.length <= 0.3 };
}

// ---------- references to the PI and engagement depth ----------

const L4 = /\b(?:I(?:['’]d| would) (?:test|try|extend|measure|compare|model|study|build|check|simulate|ask whether|look at whether)|one way to|a natural next step|next step would|could be extended|would (?:it|this|that) (?:still )?(?:hold|work|change|survive)|what (?:would happen|happens) (?:if|when)|test(?:ing)? whether|I(?:['’]d| would) like to (?:test|try|see whether|explore whether|find out whether)|hypothesi[sz]e|predict(?:s|ion)? that|would expect)\b/i;
const CONDITION = /\b(?:if|when|under|using|with|by|across|compared|versus|vs\.?|instead of|without)\b/i;
const L3 = /\?|\b(?:made me (?:wonder|think|ask|question|reconsider|rethink)|I wondered|I was surprised|surpris\w+ me|raises (?:the|a) question|I(?:['’]m| am) curious|connects? to|similar to (?:what|how) I|in my (?:own )?(?:work|project|experience|data)|when I (?:worked|built|ran|compared|tried|studied)|remind\w* me|assum(?:e|es|ed|ption)|limitation|I noticed|unlike|in contrast|tension|whether|puzzl\w+|I disagree|I(?:['’]m| am) not sure)\b/i;
const L2 = /\b(?:propos|show|demonstrat|examin|stud(?:y|ies|ied)|develop|introduc|present|find|found|argu|focus(?:es|ed)? on|investigat|explor|use[sd]? (?:a|an|the)|model(?:s|ed)?)\w*\b/i;
export const depthLabels = ['L0 · no engagement', 'L1 · name-drop', 'L2 · summary', 'L3 · engagement', 'L4 · extension'];

/** Anchors that tie a sentence to this PI: their surname, their paper titles, their distinctive concepts. */
export function anchorsFor({ name = '', works = [], concepts = [], distinctive = [] }) {
  const last = fold(name).replace(/[^a-z\s-]/g, ' ').trim().split(/\s+/).at(-1) ?? '';
  const titleGrams = [];
  for (const work of works) {
    const tokens = stems(work.title);
    for (let index = 0; index + 2 < tokens.length; index++) titleGrams.push(tokens.slice(index, index + 3).join(' '));
  }
  return {
    surname: last.length > 2 ? last : '', titleGrams: [...new Set(titleGrams)], concepts: concepts.map(item => fold(item.text ?? item)).filter(item => item.length > 4),
    distinctive: distinctive.slice(0, 25),
  };
}

function anchorHits(sentence, anchors, outreach = false) {
  const text = fold(sentence);
  const tokens = stems(sentence);
  const joined = tokens.join(' ');
  const hits = [];
  if (anchors.surname && new RegExp(`\\b${escape(anchors.surname)}\\b`).test(text)) hits.push('name');
  if (outreach && /\byour (?:paper|work|study|article|recent|lab|group|research|findings?|analysis|framework|model|approach|argument|point)\b/i.test(sentence)) hits.push('your');
  if (anchors.titleGrams.some(gram => joined.includes(gram))) hits.push('paper');
  if (anchors.concepts.some(concept => text.includes(concept))) hits.push('concept');
  const distinctive = tokens.filter(token => anchors.distinctive.includes(token));
  if (distinctive.length >= 2) hits.push('terms');
  return { hits, distinctive };
}

/** Engagement Depth Meter: L0 (no engagement) to L4 (extension), per sentence that refers to the PI's work. */
const CONTINUES = /^(?:it|this|that|these|those|they|their|its|the (?:paper|authors?|study|method|approach|results?|findings?|models?|framework|argument|idea|data)s?)\b/i;

export function depthMeter(text, anchors, { outreach = false } = {}) {
  // A sentence that continues a paragraph about their work ("This made me wonder…") refers to it too.
  const rows = String(text ?? '').split(/\n\s*\n/).flatMap(part => {
    let context = false;
    return sentences(part).filter(line => !isFrame(line)).map(line => {
      const found = anchorHits(line, anchors, outreach);
      const hits = found.hits.length ? found.hits
        : context && (found.distinctive.length || CONTINUES.test(line) || /\b(?:your|their)\b/i.test(line)) ? ['context'] : [];
      context = context || found.hits.length > 0;
      if (!hits.length) return { text: line, level: 0, hits };
      const level = L4.test(line) && CONDITION.test(line) ? 4 : L3.test(line) ? 3 : L2.test(line) ? 2 : 1;
      return { text: line, level, hits };
    });
  });
  const referenced = rows.filter(row => row.hits.length);
  return {
    rows: referenced, deep: referenced.filter(row => row.level >= 3).length, max: Math.max(0, ...referenced.map(row => row.level)),
    nameDrops: referenced.filter(row => row.level === 1).length,
  };
}

/** Too many of the PI's own keywords, or the same one repeated, reads as keyword matching rather than thought. */
export function keywordStuffing(text, anchors) {
  const tokens = stems(text);
  const counts = vectorize(tokens.filter(token => anchors.distinctive.includes(token)));
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const density = total / Math.max(1, wordCount(text) / 100);
  const repeated = [...counts].filter(([, count]) => count >= 3).map(([token]) => token);
  return { density: Math.round(density * 10) / 10, repeated, stuffed: density > 4.5 || repeated.length >= 2 };
}

// ---------- interchangeability: would this text work for fifty other professors? ----------

const GENERIC_FIT = /\byour (?:fascinating|inspiring|groundbreaking|impressive|excellent) (?:work|research)\b|\b(?:aligns?|matches|fits) (?:closely |perfectly |well |nicely )?with my (?:research )?(?:interests|goals|background)\b|\bI am (?:very |deeply |particularly )?interested in your (?:work|research|lab)\b|\bI would love to (?:join|work (?:with|in))\b|\bmy research interests (?:align|match|overlap)\b|\byour (?:work|research) (?:on|in) (?:this|the) (?:area|field)\b|\bconnects? (?:directly|closely|perfectly|well) (?:to|with)\b/gi;

/**
 * Interchangeability (0-100, aim for under 20): how well the text would fit other professors as well as this one.
 * It combines the swap test (how many of the 50 most similar professors the text matches as closely as the target),
 * the share of paragraphs anchored in something only this PI did, and stock fit phrases.
 */
export function interchangeability({ text, target, others, anchors }) {
  const body = paragraphs(text).join('\n\n');
  if (wordCount(body) < 25) return { score: null, swap: 0, compared: 0, anchorRate: 0, generic: 0, closest: [], reason: 'Write at least a paragraph to score it.' };
  const drop = new Set(stems(target.name ?? ''));
  const documents = [target, ...others].map(item => stems(item.text).filter(token => !drop.has(token)));
  const idf = idfFor(documents);
  const draft = weighted(vectorize(stems(body).filter(token => !drop.has(token))), idf);
  const targetSim = cosine(draft, weighted(vectorize(documents[0]), idf));
  const sims = others.map((item, index) => ({ id: item.id, name: item.name, sim: cosine(draft, weighted(vectorize(documents[index + 1]), idf)) }))
    .sort((a, b) => b.sim - a.sim);
  const swap = targetSim > 0 ? sims.filter(item => item.sim >= targetSim * 0.85).length : sims.length;
  // Specificity is expected in the paragraphs that carry the argument, not in a one-line ask or sign-off.
  const all = paragraphs(text);
  const substantive = all.filter(part => wordCount(part) >= 20);
  const parts = substantive.length ? substantive : all;
  const anchored = parts.filter(part => sentences(part).some(line => anchorHits(line, anchors).hits.some(hit => hit !== 'name' || /\b(?:your|their|her|his)\b/i.test(line))));
  const anchorRate = parts.length ? anchored.length / parts.length : 0;
  const generic = (body.match(GENERIC_FIT) ?? []).length;
  const score = Math.round(100 * (0.5 * Math.min(1, swap / 8) + 0.35 * (1 - anchorRate) + 0.15 * Math.min(1, generic / 3)));
  return { score, swap, compared: others.length, anchorRate, generic, targetSim, closest: sims.slice(0, 3), reason: '' };
}

// ---------- facts: claim → source → date ----------

const DISPUTED = /200\+ experts|1\.1\s?M\b|91\.6|\+0\.57|HIPAA[- ]compliant|TabPFN|129,572|72\.3\s?%/i;
const RECRUIT_CLAIM = /\b(?:you(?:['’]re| are)|your (?:lab|group) is|(?:she|he|they) (?:is|are))\s+(?:currently\s+)?(?:recruiting|looking for|taking|accepting|hiring)\b/i;
const PI_FACT = /\byou (?:published|wrote|showed|found|proposed|developed|argued|introduced|built|demonstrated|reported)\b|\byour (?:\d{4} )?(?:paper|article|study|work|book|chapter|talk|keynote)\b|“[^”]{8,}”|"[^"]{8,}"|\b(?:19|20)\d{2}\b/i;

export function factIntegrity({ text, works = [], recruiting, profileEvidence = [], anchors, piName = '' }) {
  const claims = [];
  const evidenceText = fold(profileEvidence.map(item => `${item.title} ${item.summary} ${item.details ?? ''} ${item.applicationLine ?? ''}`).join(' '));
  for (const line of bodySentences(text)) {
    if (DISPUTED.test(line)) { claims.push({ text: line, kind: 'self', status: 'disputed', note: 'This figure is disputed. Remove it.' }); continue; }
    const about = anchors ? anchorHits(line, anchors, true).hits.length > 0 : false;
    if (RECRUIT_CLAIM.test(line) || (about && /\b(?:recruit|opening|position)\w*\b/i.test(line))) {
      claims.push(recruiting?.state === 'current' && !recruiting.limited
        ? { text: line, kind: 'pi', status: 'sourced', source: { label: `“${recruiting.statement.text}”`, url: recruiting.statement.url, date: recruiting.checkedAt } }
        : { text: line, kind: 'pi', status: 'unsourced', note: `No current opening is verified for ${piName || 'this PI'}. Check their page before saying they are recruiting.` });
      continue;
    }
    if (about && PI_FACT.test(line)) {
      const tokens = new Set(stems(line));
      const quoted = /[“"]([^”"]{8,})[”"]/.exec(line)?.[1];
      const match = works.map(work => {
        const title = stems(work.title);
        const shared = title.filter(token => tokens.has(token)).length;
        return { work, overlap: title.length ? shared / title.length : 0 };
      }).sort((a, b) => b.overlap - a.overlap)[0];
      const year = /\b((?:19|20)\d{2})\b/.exec(line)?.[1];
      if (match && (match.overlap >= 0.5 || (quoted && fold(match.work.title).includes(fold(quoted).slice(0, 30))))) {
        const conflict = year && match.work.year && Number(year) !== Number(match.work.year);
        claims.push({
          text: line, kind: 'pi', status: conflict ? 'conflict' : 'sourced',
          note: conflict ? `The paper is dated ${match.work.year}, not ${year}.` : undefined,
          source: { label: `${match.work.title}${match.work.year ? ` (${match.work.year})` : ''}`, url: match.work.url, date: match.work.date ?? String(match.work.year ?? '') },
        });
      } else if (quoted || year) {
        claims.push({ text: line, kind: 'pi', status: 'unsourced', note: 'This names a paper, quote or date that is not among their verified papers or pages. Check it.' });
      }
      continue;
    }
    // Numbers about the applicant must appear in the evidence library.
    for (const number of line.match(/\b\d[\d,.]*\d%?|\b\d%/g) ?? []) {
      if (/^(?:19|20)\d{2}$/.test(number)) continue;
      if (!evidenceText.includes(number.toLowerCase())) {
        claims.push({ text: line, kind: 'self', status: 'unsourced', note: `“${number}” is not in your evidence library. Use only figures you can document.` });
        break;
      }
    }
  }
  return { claims, problems: claims.filter(claim => claim.status !== 'sourced') };
}

// ---------- voice fingerprint ----------

const FUNCTION_WORDS = ['the', 'a', 'and', 'but', 'so', 'because', 'which', 'that', 'i', 'my', 'we', 'it', 'this', 'just', 'really', 'actually', 'also', 'however', 'though'];
export function voiceProfile(text) {
  const lines = bodySentences(text);
  const lengths = lines.map(wordCount).filter(Boolean);
  const all = fold(text).match(/[a-z']+/g) ?? [];
  const mean = lengths.reduce((sum, value) => sum + value, 0) / Math.max(1, lengths.length);
  const spread = Math.sqrt(lengths.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, lengths.length));
  const rate = pattern => (String(text).match(pattern) ?? []).length / Math.max(1, all.length / 100);
  return {
    words: all.length, sentenceMean: Math.round(mean * 10) / 10, sentenceSpread: Math.round(spread * 10) / 10,
    typeToken: Math.round((new Set(all).size / Math.max(1, all.length)) * 100) / 100,
    firstPerson: Math.round(rate(/\b(?:I|my|me)\b/g) * 10) / 10, contractions: Math.round(rate(/\b\w+['’](?:m|re|s|ve|d|ll|t)\b/g) * 10) / 10,
    dashes: Math.round(rate(/—|–/g) * 10) / 10, semicolons: Math.round(rate(/;/g) * 10) / 10, questions: Math.round(rate(/\?/g) * 10) / 10,
    functionWords: Object.fromEntries(FUNCTION_WORDS.map(word => [word, all.filter(token => token === word).length / Math.max(1, all.length)])),
  };
}

/** How close a draft sounds to the applicant's own writing sample (100 = same habits). */
export function voiceMatch(sample, text) {
  if (!sample || wordCount(sample) < 120 || wordCount(text) < 60) return null;
  const a = voiceProfile(sample);
  const b = voiceProfile(text);
  const notes = [];
  const gap = (x, y, scale) => Math.min(1, Math.abs(x - y) / scale);
  const parts = [
    gap(a.sentenceMean, b.sentenceMean, 12), gap(a.sentenceSpread, b.sentenceSpread, 8), gap(a.typeToken, b.typeToken, 0.25),
    gap(a.firstPerson, b.firstPerson, 4), gap(a.contractions, b.contractions, 2), gap(a.dashes, b.dashes, 1.2), gap(a.semicolons, b.semicolons, 1),
  ];
  const fw = FUNCTION_WORDS.reduce((sum, word) => sum + Math.abs(a.functionWords[word] - b.functionWords[word]), 0);
  parts.push(Math.min(1, fw / 0.12));
  if (Math.abs(a.sentenceMean - b.sentenceMean) > 6) notes.push(`Your sentences average ${a.sentenceMean} words; this draft averages ${b.sentenceMean}.`);
  if (b.dashes - a.dashes > 0.6) notes.push('This draft uses far more dashes than you usually do.');
  if (a.contractions - b.contractions > 0.8) notes.push('You use contractions; this draft avoids them, which can sound stiff.');
  if (b.semicolons - a.semicolons > 0.6) notes.push('More semicolons than your own writing.');
  if (b.typeToken - a.typeToken > 0.12) notes.push('The vocabulary is noticeably more varied and formal than yours.');
  const score = Math.round(100 * (1 - parts.reduce((sum, value) => sum + value, 0) / parts.length));
  return { score, notes, sample: a, draft: b };
}

// ---------- human tokens: how much of the text the applicant typed ----------

/** Share of the text not copied from tool-inserted samples (8-word spans that still match count as inserted). */
export function humanTokenRatio(text, inserted = []) {
  const tokens = words(fold(text).replace(/[^a-z0-9\s']/g, ' '));
  if (!tokens.length || !inserted.length) return { ratio: 1, inserted: 0 };
  const grams = new Set();
  for (const source of inserted) {
    const sourceTokens = words(fold(source).replace(/[^a-z0-9\s']/g, ' '));
    for (let index = 0; index + 8 <= sourceTokens.length; index++) grams.add(sourceTokens.slice(index, index + 8).join(' '));
  }
  const covered = new Array(tokens.length).fill(false);
  for (let index = 0; index + 8 <= tokens.length; index++) {
    if (grams.has(tokens.slice(index, index + 8).join(' '))) for (let offset = 0; offset < 8; offset++) covered[index + offset] = true;
  }
  const copied = covered.filter(Boolean).length;
  return { ratio: Math.round((1 - copied / tokens.length) * 100) / 100, inserted: copied };
}

// ---------- the PI's 30-second read ----------

export function piEyeRead(text, type, anchors) {
  const notes = [];
  const subject = /^subject:\s*(.+)$/im.exec(text)?.[1] ?? '';
  const body = bodySentences(text);
  if (type === 'outreach') {
    if (!subject) notes.push({ tone: 'red', text: 'No subject line. Many PIs triage by subject alone.' });
    else if (/^(?:prospective (?:ph\.?d\.? )?student|ph\.?d\.? (?:inquiry|application|opportunity)|research (?:opportunity|interest)|inquiry)\b/i.test(subject.trim()) && wordCount(subject) <= 6) {
      notes.push({ tone: 'red', text: `Subject “${subject.trim()}” looks like every other applicant email.` });
    } else notes.push({ tone: 'green', text: 'Subject names something specific.' });
  }
  if (genericOpener(text)) notes.push({ tone: 'red', text: 'The first line is a stock opener. The PI decides whether to keep reading here.' });
  const firstTwo = body.slice(0, 2).join(' ');
  if (anchors && firstTwo && anchorHits(firstTwo, anchors, true).hits.length) notes.push({ tone: 'green', text: 'Their work appears in the first two sentences.' });
  else if (firstTwo) notes.push({ tone: 'amber', text: 'Their work does not appear until later. Lead with the idea that made you write.' });
  if (type === 'outreach') {
    const words = wordCount(text);
    if (words > 250) notes.push({ tone: 'amber', text: `${words} words. Over 250 often gets skimmed.` });
    const last = body.slice(-3).join(' ');
    if (!/\?/.test(last)) notes.push({ tone: 'amber', text: 'No clear question near the end, so there is nothing easy to reply to.' });
  }
  const verdict = notes.some(note => note.tone === 'red') ? 'Likely skimmed' : notes.some(note => note.tone === 'amber') ? 'Might be read' : 'Likely read in full';
  return { verdict, notes };
}

// ---------- everything together ----------

const PLACEHOLDER = /\[(?:APPLICANT TO REWRITE|Add|Name|Answer|Connect|Paste|on date|date)[^\]]*\]/g;

/**
 * Run every check on one draft. `context`: { type, target: {name, text}, others: [{id,name,text}], works, concepts,
 * distinctive, recruiting, profileEvidence, voiceSample, inserted }.
 */
export function auditDraft(text, context = {}) {
  const type = context.type ?? 'sop';
  const anchors = anchorsFor({ name: context.target?.name, works: context.works, concepts: context.concepts, distinctive: context.distinctive });
  const outreach = ['outreach', 'followup'].includes(type);
  const ai = aiPhrases(text);
  const depth = depthMeter(text, anchors, { outreach });
  const swap = context.target?.text ? interchangeability({ text, target: context.target, others: context.others ?? [], anchors }) : null;
  const facts = factIntegrity({ text, works: context.works, recruiting: context.recruiting, profileEvidence: context.profileEvidence, anchors, piName: context.target?.name });
  const fit = fitArgument(text);
  const humble = humility(text);
  const accomplishments = accomplishmentRatio(text);
  const tone = balance(text);
  const stuffing = keywordStuffing(text, anchors);
  const voice = voiceMatch(context.voiceSample, text);
  const human = humanTokenRatio(text, context.inserted);
  const eye = piEyeRead(text, type, anchors);
  const placeholders = (String(text).match(PLACEHOLDER) ?? []).length;
  const opener = genericOpener(text);
  const needDeep = type === 'outreach' ? 1 : type === 'sop' ? 2 : 0;

  let points = 0;
  const reasons = [];
  const add = (value, reason) => { if (value > 0) { points += value; reasons.push(reason); } };
  add(Math.min(30, ai.hits.length * 6) + (ai.dashHeavy ? 4 : 0), `${ai.hits.length} stock AI phrase${ai.hits.length === 1 ? '' : 's'}${ai.dashHeavy ? ' and heavy dash use' : ''}`);
  if (swap?.score != null) add(Math.round(swap.score * 0.3), `interchangeability ${swap.score}`);
  if (context.target?.name && needDeep && depth.deep < needDeep) add(15, `${depth.deep} of ${needDeep} required L3/L4 sentences`);
  if (!accomplishments.ok) add(10, `${Math.round(accomplishments.ratio * 100)}% of sentences are accomplishments`);
  if (tone.verdict !== 'balanced') add(8, tone.verdict === 'sycophantic' ? 'flattery' : 'critique without a constructive turn');
  if (opener) add(10, 'stock opener');
  if (voice && voice.score < 55) add(10, `voice match ${voice.score}`);
  if (human.ratio < 0.7) add(15, `${Math.round((1 - human.ratio) * 100)}% of the text is still tool-inserted`);
  if (stuffing.stuffed) add(6, 'keyword stuffing');
  const meter = points >= 50 ? 'red' : points >= 25 ? 'yellow' : 'green';
  return {
    words: wordCount(text), ai, depth, swap, facts, fit, humble, accomplishments, tone, stuffing, voice, human, eye, placeholders, opener,
    needDeep, slop: { points: Math.min(100, points), meter, reasons },
  };
}
