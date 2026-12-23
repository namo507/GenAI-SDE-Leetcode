// Research-fit coach. It turns a PI's stated expectations, their recent papers and the applicant's verified record into
// reading prompts, idea seeds, transfer frames, scaffolds and checklists. It is not a ghostwriter: in Coach Mode every
// prose field stays empty until the applicant writes it, and Draft Mode marks generated text for rewriting.
import { aiTextWarning, contactQuote, generalGuidance, openingFor, recruitingLabel } from './expectations.mjs';
import { combinePolicies } from './aipolicy.mjs';
import { stems, wordCount } from './audit.mjs';

const clip = (text, max = 160) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
};
const surname = name => String(name ?? '').trim().replace(/,?\s+(?:Jr\.?|Sr\.?|II|III|IV|Ph\.?D\.?)$/i, '').split(/\s+/).at(-1) ?? '';
const firstSentence = text => String(text ?? '').split(/(?<=[.!?])\s+/)[0] ?? '';

// ---------- pipeline ----------

export const pipelineStages = [
  'Discover', 'Profile built', 'Reading done', 'Idea formed', 'Email drafted', 'Sent', 'Follow-up due', 'Application submitted', 'Notify PI', 'Outcome',
];
const legacyStages = { Researching: 'Discover', Planning: 'Idea formed', Drafting: 'Email drafted', Ready: 'Email drafted', Submitted: 'Application submitted' };
export function migrateStage(stage) {
  return pipelineStages.includes(stage) ? stage : legacyStages[stage] ?? 'Discover';
}

// ---------- policies on applicants' AI use ----------

/** The program's and university's stated rules on AI use, the most restrictive rule winning for each capability. */
export function policyFor(program, live = {}, policies = []) {
  if (!program) return { level: 'unknown', capabilities: {}, disclosure: false, attestation: false, sources: [], known: false };
  const sources = [];
  const quoted = snippets => (snippets ?? []).map(item => (typeof item === 'string' ? { text: item } : { text: item.text, rule: item.rule }));
  const scraped = live.programs?.[program.id];
  if (scraped && scraped.level && scraped.level !== 'unknown') {
    sources.push({ scope: `${program.name} admissions pages`, url: scraped.snippets?.find(item => item.url)?.url ?? scraped.pages?.[0], checkedAt: scraped.checkedAt, level: scraped.level,
      capabilities: scraped.capabilities ?? {}, disclosure: scraped.disclosure, attestation: scraped.attestation, snippets: quoted(scraped.snippets) });
  }
  const entry = policies.find(item => item.universityId === program.universityId && (!item.programIds || item.programIds.includes(program.id)));
  const read = entry && live.policies?.[program.universityId];
  const page = read?.status === 'read' ? read : null;
  if (entry?.reviewed) {
    // What a person read on the page stands. A refresh can confirm it, and can only make it stricter when the wording changed.
    const { reviewed } = entry;
    const now = page?.gone?.length ? combinePolicies([{ snippets: [], ...reviewed }, { snippets: [], ...page }]) : reviewed;
    sources.push({ scope: entry.scope, url: entry.url, checkedAt: page && !page.gone?.length ? page.checkedAt : reviewed.checkedAt, level: now.level, capabilities: now.capabilities ?? {},
      disclosure: now.disclosure, attestation: now.attestation, snippets: quoted(reviewed.snippets), changed: Boolean(page?.gone?.length), reviewed: true, blocked: read?.status === 'blocked' });
  } else if (page?.level && page.level !== 'unknown') {
    sources.push({ scope: entry.scope, url: page.url, checkedAt: page.checkedAt, level: page.level, capabilities: page.capabilities ?? {}, disclosure: page.disclosure, attestation: page.attestation, snippets: quoted(page.snippets) });
  }
  const { level, capabilities, disclosure, attestation } = combinePolicies(sources);
  return { level, capabilities, disclosure, attestation, sources, known: sources.length > 0 };
}

// ---------- the PI Expectations Profile ----------

const yearOf = work => Number(work.year) || Number(String(work.date ?? '').slice(0, 4)) || 0;
/** Recent work counts most: the last year fully, two to four years back less, older work little. */
export function recencyWeight(work, now = new Date()) {
  const age = now.getUTCFullYear() - yearOf(work);
  return age <= 1 ? 1 : age === 2 ? 0.8 : age <= 4 ? 0.6 : 0.25;
}

/** Curated papers plus the latest OpenAlex works (with abstracts), newest first. */
export function papersFor(row) {
  const byTitle = new Map();
  for (const work of [...(row?.faculty?.recentWorks ?? []), ...(row?.works ?? [])]) {
    const key = String(work.title ?? '').toLowerCase().trim();
    if (!key) continue;
    byTitle.set(key, { ...byTitle.get(key), ...work });
  }
  return [...byTitle.values()].sort((a, b) => String(b.date ?? b.year ?? '').localeCompare(String(a.date ?? a.year ?? '')));
}

/**
 * Everything known about what one PI expects, each item with its source. Falls back to general guidance, marked as
 * such, where their own pages say nothing.
 */
export function expectationsFor(row, live = {}, policies = [], cycle = 'Fall 2027') {
  const faculty = row?.faculty ?? null;
  const record = faculty ? (faculty.custom ? live.custom?.[faculty.id] : live.pi?.[faculty.id]) ?? null : null;
  const papers = papersFor(row);
  const recruiting = record?.recruiting || faculty?.movedTo ? { ...openingFor(faculty, record, cycle) } : { state: 'none', statement: null };
  recruiting.label = recruitingLabel(recruiting);
  recruiting.deadline = record?.recruiting?.deadline ?? '';
  recruiting.posted = record?.recruiting?.posted ?? '';
  recruiting.checkedAt = record?.checkedAt ?? null;
  const own = key => (record?.[key] ?? []).map(item => ({ ...item, source: 'page' }));
  const general = key => (generalGuidance[key] ?? []).map(text => ({ text, source: 'general' }));
  const pick = key => (own(key).length ? own(key) : general(key));
  const ai = record?.ai ?? { level: 'unknown', snippets: [] };
  const themes = [...new Set([...(faculty?.keywords ?? []), ...papers.flatMap(work => work.topics ?? [])])].slice(0, 14);
  return {
    name: faculty?.name ?? '', last: surname(faculty?.name), custom: Boolean(faculty?.custom), recruiting,
    contact: { policy: 'unknown', discouraged: [], welcome: [], conditional: [], noReply: [], ...record?.contact },
    ai, policy: policyFor(row?.program, live, policies),
    rules: record?.rules ?? [], steps: pick('steps'), antipatterns: pick('antipatterns'), triggers: pick('triggers'), values: pick('values'),
    archetypes: own('archetypes'), agenda: own('agenda'), questions: own('questions'), special: own('special'), funding: own('funding'),
    mentorship: own('mentorship'), concepts: own('concepts'), themes, papers, recent: papers.filter(work => recencyWeight(work) >= 0.6),
    seeking: faculty?.seeking ?? '', research: faculty?.research ?? '', sources: record?.pages ?? [], verifiedAt: record?.checkedAt ?? null,
    lastAttempt: record?.lastAttempt ?? null, lastAttemptAt: record?.lastAttemptAt ?? null, hasRecord: Boolean(record?.checkedAt),
    usesGeneral: { steps: !own('steps').length, antipatterns: !own('antipatterns').length, triggers: !own('triggers').length, values: !own('values').length },
  };
}

/** One text describing the PI, recent work weighted up, used for similarity and distinctive vocabulary. */
export function piText(expectations) {
  const recent = expectations.papers.flatMap(work => {
    const repeat = Math.round(recencyWeight(work) * 2) || 1;
    return Array.from({ length: repeat }, () => `${work.title}. ${work.abstract ?? ''} ${(work.topics ?? []).join('. ')}`);
  });
  return [expectations.research, expectations.seeking, ...expectations.themes, ...expectations.agenda.map(item => item.text), ...recent].filter(Boolean).join('. ');
}

// ---------- mode: Compliance, Coach or Draft ----------

const MATERIALS = new Set(['sop', 'personal', 'research', 'essay']);
const PROSE = new Set([...MATERIALS, 'outreach', 'followup', 'onepager']);
export const modeLabels = { compliance: 'Compliance mode', coach: 'Coach Mode', draft: 'Draft Mode', facts: 'Record mode' };

export function modeFor({ expectations, type, prefs = {}, targetKey = 'master' }) {
  if (!PROSE.has(type)) return { mode: 'facts', locked: false, canOutline: true, canDraft: true, reasons: [], notice: 'The CV reorders your verified record for this target. It adds no new sentences.' };
  const policy = expectations?.policy ?? { capabilities: {}, sources: [], level: 'unknown' };
  // The source that sets the rule is the one to name.
  const ruling = policy.sources.find(source => source.capabilities?.outlining === 'prohibited') ?? policy.sources.find(source => source.capabilities?.drafting === 'prohibited') ?? policy.sources[0];
  const scope = ruling?.scope ?? 'This program';
  const reasons = [];
  if (MATERIALS.has(type) && policy.capabilities.outlining === 'prohibited') {
    const banned = policy.sources.find(source => source.capabilities?.outlining === 'prohibited');
    reasons.push({ text: `${scope} prohibits AI-generated outlines and drafts.`, quote: banned?.snippets.find(item => item.rule === 'prohibited' && /\boutlin/i.test(item.text))?.text ?? '', url: banned?.url });
    return { mode: 'compliance', locked: true, canOutline: false, canDraft: false, reasons,
      notice: `${scope} prohibits AI-generated outlines and drafts for application statements. Here I only ask questions and check writing you did yourself.` };
  }
  // A page that addresses AI assistants is checking who writes the emails it gets.
  const watched = !MATERIALS.has(type) && expectations?.ai?.directives > 0;
  const strict = expectations?.ai?.level === 'strict' || watched;
  if (watched && expectations.ai.level !== 'strict') reasons.push({ text: aiTextWarning, url: expectations.sources?.[0]?.url });
  else if (strict) reasons.push({ text: `${expectations.name || 'This PI'} discourages AI-written outreach and applications.`, quote: expectations.ai.snippets?.[0]?.text, url: expectations.ai.snippets?.[0]?.url });
  const draftingBlocked = MATERIALS.has(type) && (['prohibited', 'conflicting'].includes(policy.capabilities.drafting) || (policy.level === 'prohibited' && !policy.capabilities.drafting));
  if (draftingBlocked) reasons.push({ text: `${scope} does not allow AI-drafted application text.`, url: ruling?.url });
  const locked = strict || draftingBlocked;
  if (!locked && prefs.draftMode?.[targetKey]) {
    return { mode: 'draft', locked: false, canOutline: true, canDraft: true, reasons, attested: Boolean(prefs.draftAttest?.[targetKey]),
      notice: 'Draft Mode: generated paragraphs are marked [APPLICANT TO REWRITE: …]. Rewrite each one in your own words before you send or submit.' };
  }
  return {
    mode: 'coach', locked, canOutline: true, canDraft: !locked, reasons,
    notice: strict ? `${expectations.ai.level === 'strict' ? 'This PI discourages AI-written outreach.' : 'This PI’s page speaks to AI assistants, often a check for AI-written email.'} I will help you think and structure; the sentences must be yours.`
      : draftingBlocked ? `${scope} does not allow AI-drafted statements. I will help you think and structure; the sentences must be yours.`
        : 'Coach Mode: you write every sentence. I ask questions, show what this PI looks for, and check your draft.',
  };
}

// ---------- reading protocol ----------

export const readingQuestions = [
  { id: 'q1', label: 'Before you read', prompt: 'From the title alone, what question do you expect this paper to answer, and why would it matter to you?' },
  { id: 'q2', label: 'The problem', prompt: 'In one sentence of your own, what problem does the paper actually address?' },
  { id: 'q3', label: 'The non-obvious move', prompt: 'What did the authors do that was not the obvious approach, and why do you think they chose it?' },
  { id: 'q4', label: 'Assumption to test', prompt: 'Which assumption or limitation would you test next, and how?' },
  { id: 'q5', label: 'Where your work touches it', prompt: 'Name one of your projects that meets this paper. What carries over, and what does not?' },
  { id: 'q6', label: 'Your question for them', prompt: 'What would you ask the authors if you had five minutes?' },
];

const termsOf = text => {
  const counts = new Map();
  for (const token of stems(text)) if (token.length > 5) counts.set(token, (counts.get(token) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([token]) => token);
};

/** Comprehension probes written from the paper's own abstract, so they cannot be answered from the title. */
export function probesFor(paper) {
  const abstract = paper?.abstract ?? '';
  if (!abstract) return [{ id: 'p1', prompt: 'No abstract is available here. Open the paper and write down the one result you would check first if you doubted it.' }];
  const sentencesOf = abstract.split(/(?<=[.!?])\s+/).filter(item => item.split(/\s+/).length > 6);
  const terms = termsOf(abstract).slice(0, 6);
  const phrase = token => {
    const match = new RegExp(`\\b(${token}\\w*)\\b`, 'i').exec(abstract);
    return match?.[1] ?? token;
  };
  const probes = terms.slice(0, 2).map((token, index) => ({ id: `p${index + 1}`, prompt: `In your own words, what does “${phrase(token)}” do in this paper, and why did the authors need it?` }));
  const result = sentencesOf.find(item => /\b(?:we find|results? (?:show|suggest|indicate)|outperform|improv|reduc|increas|significant|demonstrat)\w*/i.test(item));
  if (result) probes.push({ id: 'p3', prompt: 'The abstract reports a result. What evidence in the paper would convince you it holds beyond their data?' });
  return probes;
}

/** Answers that mostly repeat the abstract show reading, not understanding. */
export function echoCheck(answer, source) {
  const toks = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const a = toks(answer);
  const b = toks(source);
  if (a.length < 8 || b.length < 8) return { echo: false, share: 0 };
  const grams = new Set();
  for (let index = 0; index + 5 <= b.length; index++) grams.add(b.slice(index, index + 5).join(' '));
  let hits = 0;
  for (let index = 0; index + 5 <= a.length; index++) if (grams.has(a.slice(index, index + 5).join(' '))) hits++;
  const share = hits / Math.max(1, a.length - 4);
  return { echo: share >= 0.25, share: Math.round(share * 100) / 100 };
}

export const paperKey = paper => String(paper?.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80);

/** Papers worth reading first: recent, with an abstract, and close to the applicant's record. */
export function paperShortlist(expectations, applicantText, limit = 3) {
  const mine = new Set(stems(applicantText));
  return expectations.papers.map(work => {
    const tokens = stems(`${work.title} ${work.abstract ?? ''} ${(work.topics ?? []).join(' ')}`);
    const overlap = tokens.filter(token => mine.has(token)).length / Math.max(8, tokens.length);
    return { work, score: recencyWeight(work) * 2 + overlap * 6 + (work.abstract ? 0.5 : 0) };
  }).sort((a, b) => b.score - a.score).slice(0, limit).map(item => item.work);
}

const MIN_MINUTES = 10;
/** A paper counts as read when four of the six questions have real answers and at least ten minutes were logged. */
export function ledgerStatus(ledger = {}) {
  const papers = Object.entries(ledger).map(([key, entry]) => {
    const answered = readingQuestions.filter(question => wordCount(entry.answers?.[question.id] ?? '') >= 12).length;
    const minutes = Math.round((entry.seconds ?? 0) / 60);
    return { key, title: entry.title, answered, minutes, done: answered >= 4 && minutes >= MIN_MINUTES };
  });
  return { papers, done: papers.filter(paper => paper.done).length, minutes: papers.reduce((sum, paper) => sum + paper.minutes, 0), minMinutes: MIN_MINUTES };
}

// ---------- why a PhD ----------

export const whyPhdQuestions = [
  { id: 'w1', prompt: 'What can you not do as a data scientist today that a PhD would let you do? Be concrete.' },
  { id: 'w2', prompt: 'Why these problems? When did you first notice them, and what did you see?' },
  { id: 'w3', prompt: 'Why now, rather than in three years or never?' },
  { id: 'w4', prompt: 'Why this kind of adviser and group, beyond the topic?' },
  { id: 'w5', prompt: 'What would make you want to quit a PhD, and why will you keep going?' },
  { id: 'w6', prompt: 'Six years from now, what do you want to be true about your work?' },
];
export function whyPhdStatus(answers = {}) {
  const answered = whyPhdQuestions.filter(question => wordCount(answers[question.id] ?? '') >= 25).length;
  return { answered, done: answered >= 4 };
}

// ---------- experience atoms and transfer ----------

const ATOM_KINDS = new Set(['Experience', 'Research', 'Publication', 'Working paper', 'Conference presentation', 'Project', 'Teaching']);

/** The applicant's record as small, reusable facts: what they did, with which methods, and where it is documented. */
export function experienceAtoms(evidence = [], skills = []) {
  return evidence.filter(item => ATOM_KINDS.has(item.kind)).map(item => {
    const text = `${item.title} ${item.summary} ${item.details ?? ''}`.toLowerCase();
    const methods = skills.map(skill => skill.name ?? skill).filter(name => name.length > 3 && text.includes(name.toLowerCase())).slice(0, 4);
    return { id: item.id, title: item.title, kind: item.kind, year: item.year, themeIds: item.themeIds ?? [], did: clip(firstSentence(item.applicationLine || item.summary), 220), methods, url: item.sourceUrl, text };
  });
}

/** For each of the applicant's strongest atoms, the PI paper or agenda item it meets, with a question to answer. */
export function transferMap(atoms, expectations, limit = 4) {
  const items = [
    ...expectations.papers.slice(0, 10).map(work => ({ kind: 'paper', label: work.title, year: yearOf(work) || '', url: work.url, text: `${work.title} ${work.abstract ?? ''} ${(work.topics ?? []).join(' ')}`, weight: recencyWeight(work) })),
    ...expectations.agenda.slice(0, 8).map(item => ({ kind: 'agenda', label: clip(item.title || item.text, 110), url: item.url, text: `${item.title ?? ''} ${item.text}`, weight: 0.8 })),
  ];
  if (!items.length) return [];
  const pairs = atoms.map(atom => {
    const mine = new Set(stems(atom.text));
    const best = items.map(item => {
      const shared = [...new Set(stems(item.text).filter(token => mine.has(token) && token.length > 4))];
      return { item, shared, score: shared.length * item.weight };
    }).sort((a, b) => b.score - a.score)[0];
    return { atom, ...best };
  // One shared word ("clinical") is a coincidence, not a bridge.
  }).filter(pair => pair.shared.length >= 2).sort((a, b) => b.score - a.score);
  const used = new Set();
  const out = [];
  for (const pair of pairs) {
    if (used.has(pair.item.label) && out.length < pairs.length - 1) continue;
    used.add(pair.item.label);
    out.push({
      atom: pair.atom, target: pair.item, shared: pair.shared.slice(0, 5),
      prompt: `Your “${pair.atom.title}” and their ${pair.item.kind === 'paper' ? `paper “${pair.item.label}”` : `stated interest in ${pair.item.label}`} share ${pair.shared.slice(0, 3).join(', ')}. What carries over: the data problem, the method or the evaluation habit? What would you still need to learn?`,
    });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- idea forge: research directions grounded in the applicant's record ----------

export const lenses = {
  ds: 'Data science and methods', social: 'Social data science', people: 'People analytics', clinical: 'Clinical research data science', public: 'Public health data science',
};

/** Idea seeds. Each is a starting question built from the applicant's own projects, to be rewritten as their own. */
export const ideaSeeds = [
  {
    id: 'llm-mode-effects', lens: 'social', title: 'Model updates as mode effects',
    question: 'When a hosted language model is updated, does a sentiment or stance series measured with it break the way a survey series breaks after a mode change, and can a bridging design recover the trend?',
    novelty: 'Treats model version drift with the survey toolkit for redesigns (overlap samples, bridge estimates) instead of as an engineering nuisance.',
    firstStudy: 'Re-score a fixed archive of Reddit and news text with several dated model versions, estimate the break, and test whether a small human-coded overlap sample recovers the trend.',
    evidenceIds: ['aapor-sentiment', 'reddit-stance-classification'], keywords: 'language model llm sentiment stance annotation measurement public opinion social media text nlp drift time series evaluation',
  },
  {
    id: 'synthetic-nonresponders', lens: 'social', title: 'Do silicon samples reproduce the people who do not respond?',
    question: 'Synthetic respondents are benchmarked against people who answered a survey. Do they also reproduce the people who usually do not, or do they inherit the nonresponse bias of the data they were trained on?',
    novelty: 'Moves the silicon-sample debate from whether averages match to whose absence the model reproduces, a question survey nonresponse research is built to answer.',
    firstStudy: 'Use a panel with information on later-converted nonrespondents to compare synthetic answers for responders and converted nonresponders.',
    evidenceIds: ['nonresponse-simulation', 'psid-question-selection', 'aapor-sentiment'], keywords: 'synthetic respondents silicon sample simulation survey nonresponse public opinion language model bias representation polling',
  },
  {
    id: 'organic-coverage', lens: 'social', title: 'Who is missing from the web trace?',
    question: 'When opinion research combines a probability sample with social-media text, can a total-error model estimate the coverage gap of the organic source well enough to use it as an auxiliary variable in small-area estimates?',
    novelty: 'Uses organic data as a model input with its own error budget instead of as a replacement for the survey.',
    firstStudy: 'Link geo-referenced posts to tract-level survey estimates and test whether volume-adjusted auxiliary variables improve small-area estimates against a held-out benchmark.',
    evidenceIds: ['michigan-geospatial', 'reddit-stance-classification', 'detroit-sampling'], keywords: 'data integration social media small area estimation coverage organic data designed data survey census tract geospatial',
  },
  {
    id: 'engagement-nonresponse', lens: 'people', title: 'Engagement surveys miss the disengaged',
    question: 'In employee engagement surveys the least engaged are the least likely to answer. Under which missing-not-at-random mechanisms do team-level scores mislead, and can chained equations, model-based imputation or propensity weighting with HR data correct them?',
    novelty: 'Brings formal nonresponse-bias analysis to people analytics, where response rates are reported but rarely modeled.',
    firstStudy: 'Simulate MNAR nonresponse on a workforce dataset with turnover outcomes, then compare MICE, model-based imputation and response-propensity weights on team-level estimates.',
    evidenceIds: ['nonresponse-simulation', 'football-multilevel', 'umd-survey-ms'], keywords: 'organizational employee workforce engagement turnover hr people analytics management labor work survey nonresponse missing data',
  },
  {
    id: 'open-text-rare-voices', lens: 'people', title: 'Coding open-text comments without losing rare voices',
    question: 'When a language model codes thousands of open-ended employee comments, does it miss the rare but serious concerns (harassment, accessibility, safety) a human coder would flag, and how should coding be audited by category rather than by overall agreement?',
    novelty: 'Judges model coding on recall for rare, high-stakes categories instead of overall accuracy.',
    firstStudy: 'Build a human-coded gold set that oversamples rare categories, compare manual, supervised and LLM coding as in the Reddit stance project, and report per-category recall with uncertainty.',
    evidenceIds: ['reddit-stance-classification', 'aapor-sentiment', 'jpsm-course-support'], keywords: 'text open-ended classification annotation workplace employee fairness nlp coding qualitative content analysis',
  },
  {
    id: 'small-team-privacy', lens: 'people', title: 'Privacy floors for small-team dashboards',
    question: 'People-analytics dashboards suppress results for small teams. What do suppression rules and differential privacy actually protect when n is under 10, and what do they cost in decision quality?',
    novelty: 'Measures the privacy-utility trade-off for the small cells that HR reporting is full of.',
    firstStudy: 'Apply cell suppression, noise and synthetic data to simulated team-level survey results; measure re-identification risk alongside the accuracy of the decisions they support.',
    evidenceIds: ['privacy-instruction', 'usc-metadata-governance'], keywords: 'privacy confidentiality disclosure differential privacy synthetic data small groups hr organizational dashboard reporting',
  },
  {
    id: 'team-produced-value', lens: 'people', title: 'Separating individual and team contributions',
    question: 'When performance is produced by teams, how much of an individual’s measured value is really the team’s? Can the multilevel models used to price football players separate the two in workforce data, with honest uncertainty?',
    novelty: 'Carries a sports-analytics design into personnel evaluation, where team effects are usually ignored.',
    firstStudy: 'Fit cross-classified multilevel models to public team-performance data and test how individual rankings move once team and context effects are modeled.',
    evidenceIds: ['football-multilevel', 'epl-forecasting'], keywords: 'performance multilevel team workforce compensation labor market valuation hierarchical',
  },
  {
    id: 'metadata-drift', lens: 'clinical', title: 'Instrument versions as data',
    question: 'Can REDCap metadata (instrument revisions, branching logic, visit schedules) detect measurement drift across study waves before pooled analyses treat different measures as one variable?',
    novelty: 'Treats study metadata as a measurement signal rather than paperwork.',
    firstStudy: 'Mine metadata histories from consenting studies, flag revisions, and test whether flagged variables show measurement non-invariance across waves.',
    evidenceIds: ['usc-metadata-governance', 'usc-developmental-data'], keywords: 'redcap metadata clinical research data quality harmonization longitudinal cohort informatics provenance ehr',
  },
  {
    id: 'conformal-subgroups', lens: 'clinical', title: 'Coverage guarantees for the smallest subgroups',
    question: 'Do group-conditional conformal intervals give honest uncertainty for models trained on small developmental and clinical cohorts, and where do the guarantees break as subgroups shrink?',
    novelty: 'Makes distribution-free uncertainty the reporting standard for small clinical cohorts instead of one held-out metric.',
    firstStudy: 'Apply split and group-conditional conformal prediction to multimodal developmental models and chart empirical coverage by subgroup size.',
    evidenceIds: ['usc-developmental-ml', 'usc-developmental-data'], keywords: 'conformal uncertainty prediction clinical biomarker pediatric infant fairness subgroup machine learning evaluation calibration',
  },
  {
    id: 'grounded-assistant-audit', lens: 'clinical', title: 'When can a cohort-data assistant be trusted?',
    question: 'Retrieval-grounded LLM assistants now answer questions about cohort data. Which errors do they make (wrong denominators, invented variables, silent filters), and do provenance traces let a reviewer catch them?',
    novelty: 'Evaluates research assistants on auditable correctness rather than fluency.',
    firstStudy: 'Build a benchmark of real cohort questions with known answers, log the assistant’s queries, and measure how often reviewers catch errors with and without the trace.',
    evidenceIds: ['usc-cohort-analytics-platform', 'usc-metadata-governance'], keywords: 'llm assistant retrieval clinical data informatics ehr question answering provenance reproducibility human-ai',
  },
  {
    id: 'broadband-data-deserts', lens: 'public', title: 'Broadband deserts are data deserts',
    question: 'Broadband access shapes health outcomes (telehealth, patient portals) and also how complete the data about those outcomes are. Can a joint model of outcome and missingness stop small-area estimates from mistaking missing data for missing need?',
    novelty: 'Models data completeness as an outcome with the same social determinants as health itself.',
    firstStudy: 'Extend the tract-level broadband, census and health linkage with indicators of data completeness and fit a joint model of outcome and missingness, rural against urban.',
    evidenceIds: ['michigan-geospatial'], keywords: 'broadband social determinants census tract geospatial missing data health disparities rural telehealth small area epidemiology',
  },
  {
    id: 'sensor-exposure-error', lens: 'public', title: 'Low-cost sensors as an exposure instrument',
    question: 'Low-cost air sensors are dense but noisy; regulatory monitors are accurate but sparse. Can a total-error framework from survey measurement fuse the two so exposure estimates in health studies carry honest uncertainty?',
    novelty: 'Applies measurement-error and calibration models from survey methodology to environmental exposure.',
    firstStudy: 'Calibrate a public sensor network against co-located monitors and carry the calibration error into an exposure–outcome model.',
    evidenceIds: ['bits-air-pollution-thesis', 'michigan-geospatial'], keywords: 'air pollution exposure environmental health sensors measurement error calibration spatial epidemiology',
  },
  {
    id: 'fused-prevalence', lens: 'public', title: 'Local prevalence from fused designed and organic data',
    question: 'Can probability surveys be combined with administrative or surveillance streams to estimate local prevalence while carrying each source’s coverage and measurement error into the final interval?',
    novelty: 'Makes the uncertainty of data fusion visible to the health departments that use the estimates.',
    firstStudy: 'Combine a state health survey with an administrative source in a Bayesian small-area model and check interval calibration on held-out areas.',
    evidenceIds: ['michigan-geospatial', 'detroit-sampling', 'nonresponse-simulation'], keywords: 'prevalence surveillance small area estimation bayesian survey administrative data public health data integration',
  },
  {
    id: 'tabular-fm-imputation', lens: 'ds', title: 'Tabular foundation models as imputation engines',
    question: 'Tabular foundation models predict well on small data. Are their imputations proper in Rubin’s sense under MAR and MNAR, or do they shrink variance and distort the estimates analysts report?',
    novelty: 'Judges a new model class by the standards of multiple imputation rather than prediction accuracy.',
    firstStudy: 'Extend the in-context learning versus chained equations simulation to TabPFN, scoring bias, interval coverage and the fraction of missing information.',
    evidenceIds: ['nonresponse-simulation'], keywords: 'imputation missing data foundation model tabular machine learning simulation inference uncertainty',
  },
  {
    id: 'prompt-variance', lens: 'ds', title: 'Prompt variance is interviewer variance',
    question: 'Can the variance that prompt wording, model choice and temperature add to LLM annotations be decomposed the way survey methodologists decompose interviewer variance, so each measurement reports its own error components?',
    novelty: 'Borrows interpenetrated assignment, a long-standing survey design, to make prompt sensitivity estimable.',
    firstStudy: 'Randomly assign texts to prompt-by-model cells, fit a cross-classified multilevel model, and estimate the variance share of each component.',
    evidenceIds: ['aapor-sentiment', 'reddit-stance-classification', 'football-multilevel'], keywords: 'prompt llm annotation variance reliability multilevel measurement evaluation language model robustness',
  },
  {
    id: 'tiny-sample-forecasting', lens: 'ds', title: 'Forecasting with decades, not millions, of observations',
    question: 'When a series has a few dozen observations and its drivers are shifting, which mix of mechanistic covariates and conformal intervals keeps forecasts calibrated?',
    novelty: 'A small-data counterpoint to foundation-model forecasting, judged on calibration under drift.',
    firstStudy: 'Benchmark degree-day models, gradient boosting and simple ensembles on long phenology records with rolling-origin evaluation and conformal intervals.',
    evidenceIds: ['gmu-cherry-blossom', 'epl-forecasting'], keywords: 'forecasting time series climate small data conformal calibration prediction distribution shift',
  },
];

/**
 * Idea seeds ranked for one PI: lens, overlap with their recent work, and whether the applicant has the evidence.
 * Each comes with the paper it touches and the question a skeptical PI would ask.
 */
export function forgeIdeas({ expectations, lens = 'all', evidenceIds = new Set(), limit = 4 }) {
  const text = expectations ? piText(expectations) : '';
  const theirs = new Set(stems(text));
  return ideaSeeds.filter(seed => lens === 'all' || seed.lens === lens).map(seed => {
    const tokens = [...new Set(stems(`${seed.keywords} ${seed.question}`))];
    const shared = tokens.filter(token => theirs.has(token));
    const backed = seed.evidenceIds.filter(id => evidenceIds.has(id)).length;
    const paper = expectations?.papers.slice(0, 12).map(work => {
      const words = new Set(stems(`${work.title} ${work.abstract ?? ''} ${(work.topics ?? []).join(' ')}`));
      return { work, overlap: tokens.filter(token => words.has(token)).length * recencyWeight(work) };
    }).sort((a, b) => b.overlap - a.overlap)[0];
    return {
      ...seed, shared: shared.slice(0, 6), backed, score: shared.length * 1.4 + backed * 0.8 + (paper?.overlap ?? 0),
      paper: paper?.overlap > 0 ? paper.work : null,
      skeptic: paper?.overlap > 0
        ? `What would ${expectations.last ? `Professor ${expectations.last}` : 'the PI'} say this idea gets wrong about “${clip(paper.work.title, 90)}”?`
        : 'Which recent paper of theirs would this idea need to engage, and does it?',
    };
  }).sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------- tensions and growth ----------

const TENSIONS = [
  ['privacy', 'utility', /\bprivac\w*|\bconfidential\w*|\bdisclosure/i, /\butility|\baccura\w*|\buseful\w*|\bsharing|\breuse/i],
  ['interpretability', 'performance', /\binterpretab\w*|\bexplainab\w*|\btransparen\w*/i, /\bperformance|\baccura\w*|\bstate[- ]of[- ]the[- ]art|\bscal\w*/i],
  ['automation', 'human judgment', /\bautomat\w*|\bAI\b|\bmodels?\b/i, /\bhuman\w*|\bexpert\w*|\bclinician\w*|\bjudg\w*/i],
  ['scale', 'validity', /\bscal\w*|\blarge[- ]scale|\bbig data|\bweb\b/i, /\bvalid\w*|\bmeasurement|\bbias\w*|\brepresentativ\w*/i],
  ['fairness', 'efficiency', /\bfair\w*|\bequit\w*|\bbias\w*/i, /\befficien\w*|\bcost\w*|\boptimi[sz]\w*/i],
  ['generality', 'context', /\bgenerali[sz]\w*|\bfoundation models?|\buniversal/i, /\bcontext\w*|\blocal\w*|\bsite\w*|\bpopulation\w*/i],
];
/** Pairs of values that pull against each other in the PI's own text, as prompts for a position of your own. */
export function tensionsIn(expectations) {
  const text = piText(expectations);
  return TENSIONS.filter(([, , left, right]) => left.test(text) && right.test(text)).slice(0, 3)
    .map(([a, b]) => ({ pair: `${a} ↔ ${b}`, prompt: `Their work touches both ${a} and ${b}. Where would you draw the line in your first project, and what would change your mind?` }));
}

export function growthPrompts(atoms) {
  return atoms.slice(0, 3).map(atom => ({
    atom: atom.title, prompt: `In “${atom.title}”: what went wrong or surprised you, what did you change, and what do you now do differently because of it?`,
  }));
}

// ---------- scaffolds ----------

const wantFrom = (list, fallback) => (list?.length ? list[0].text ?? list[0] : fallback);

/** Slots for one document. `want` says what this PI looks for there; `prompt` asks the applicant for their own words. */
export function scaffoldFor(type, { expectations, paper, idea, transfer, school, program, peers = [] } = {}) {
  const pi = expectations?.last ? `Professor ${expectations.last}` : 'the PI';
  const paperName = paper ? `“${clip(paper.title, 90)}”` : 'their most recent paper';
  const subjectRule = expectations?.rules?.find(rule => rule.id === 'subjectLine');
  const materialsRule = expectations?.rules?.find(rule => rule.id === 'includeMaterials');
  const mentionRule = expectations?.rules?.find(rule => rule.id === 'mentionInSop');
  const discouraged = expectations?.contact?.policy === 'discouraged';
  if (type === 'outreach') {
    return {
      range: [150, 250], blocked: discouraged ? `Their page says: “${contactQuote(expectations.contact)?.text}” Put this thinking into your statement instead of an email.` : '',
      slots: [
        { id: 'subject', label: 'Subject line', words: [3, 12], want: subjectRule ? `Their instruction: “${subjectRule.text}”` : 'Specific to one idea of theirs. “Prospective PhD student” alone looks like every other email.', prompt: `Name the paper or question in about ten words.` },
        { id: 'spark', label: 'The spark', words: [25, 60], want: wantFrom(expectations?.triggers, 'One idea from their recent work that changed how you think. Skip “My name is” and “I hope this finds you well”.'), prompt: `Which sentence, result or figure in ${paperName} made you stop, and what did it make you wonder?` },
        { id: 'thinking', label: 'Your thinking', words: [25, 60], want: 'A question or extension you formed while reading. Build on the idea; do not manufacture a disagreement.', prompt: idea ? `You have an idea seed (“${idea.title}”). In your own words: what would you test first, and why?` : 'If you had their data for a week, what would you test first, and why?' },
        { id: 'bridge', label: 'The bridge', words: [25, 60], want: 'One piece of your work that transfers, and what carries over. Not a list of projects.', prompt: transfer?.prompt ?? 'Which one project of yours is the same problem in a different setting? Say what transfers.' },
        { id: 'ask', label: 'The ask', words: [10, 35], want: expectations?.rules?.some(rule => rule.id === 'committeeDecides') ? 'Their page says admissions are decided by committee: do not ask whether they will admit you.' : 'One question they can answer in two lines.', prompt: 'What single question can they answer quickly?' },
        { id: 'logistics', label: 'Logistics', words: [10, 30], want: materialsRule ? `Their instruction: “${materialsRule.text}”` : 'Program, intake, and attachments only if they asked for them.', prompt: `Which program and intake${program ? ` (${program.name})` : ''}?` },
        { id: 'signoff', label: 'Sign-off', words: [2, 20], want: 'Your name and one link.', prompt: 'Close briefly.' },
      ],
    };
  }
  if (type === 'sop' || type === 'research') {
    return {
      range: [600, 1000],
      slots: [
        { id: 'question', label: 'Opening: the question you cannot put down', words: [60, 120], want: 'A research question in plain words and why it matters now. No quotation, no childhood origin story.', prompt: 'Finish the sentence “The question I keep returning to is…”, then say who is affected if no one answers it.' },
        { id: 'origin', label: 'Where the question came from', words: [80, 150], want: 'A specific moment in your work that produced the question, including what went wrong.', prompt: 'Pick one project: what broke, what did you change, what did you learn?' },
        { id: 'preparation', label: 'Preparation that transfers', words: [120, 200], want: wantFrom(expectations?.archetypes, 'Two experiences, each with its method and what it taught you that applies to their problems.'), prompt: transfer?.prompt ?? 'For two projects: what you did, and what it taught you that applies here.' },
        { id: 'whyPhd', label: 'Why a PhD, why now', words: [60, 110], want: 'What you cannot do in your current role, and why doctoral training is the route.', prompt: 'Use your Why-PhD answers. Which one is truest?' },
        { id: 'whyThem', label: `Why ${pi} and ${school ? `this program at ${school}` : 'this program'}`, words: [120, 200], want: mentionRule ? `Their instruction: “${mentionRule.text}”` : 'Engage two specific ideas of theirs at depth L3 or L4, and name a second faculty member.', prompt: `What would you do next with ${paperName}?${peers[0] ? ` What would you learn from Professor ${peers[0].faculty.name}?` : ''}` },
        { id: 'offer', label: 'What you bring and what you will learn', words: [60, 110], want: 'Two-way fit: learn, bring, work together, transfer.', prompt: 'One thing you can contribute in year one; one thing you need to be trained in.' },
        { id: 'future', label: 'Where this leads', words: [30, 70], want: 'A concrete direction, briefly.', prompt: 'What kind of work, where, for whom?' },
      ],
    };
  }
  if (type === 'personal') {
    return {
      range: [500, 800],
      slots: [
        { id: 'dignity', label: 'A moment your work touched real people', words: [100, 180], want: 'Dignity and impact: the people are not props in your story. Say what you did, what changed for them, and what it taught you about who data serves.', prompt: 'Who could not use the system before, what did you change, and how do you know it mattered to them?' },
        { id: 'path', label: 'Your path and its turns', words: [80, 140], want: 'Moves between fields and countries, and what pulled you each time.', prompt: 'At each turn, what did you notice that the field you were in did not?' },
        { id: 'obstacle', label: 'An obstacle and what you changed', words: [80, 140], want: 'No adversity story is required; growth is.', prompt: 'What did you get wrong, and what do you do differently now?' },
        { id: 'community', label: `What you will add${school ? ` at ${school}` : ''}`, words: [60, 120], want: 'Something specific: mentoring, an open tool, a reading group, outreach.', prompt: 'What will you start or sustain, and for whom?' },
      ],
    };
  }
  if (type === 'followup') {
    return {
      range: [60, 170], blocked: discouraged ? 'Their page discourages emails about admissions. Do not follow up.' : '',
      slots: [
        { id: 'update', label: 'What changed since you wrote', words: [15, 50], want: 'One concrete update: a submitted application, a result, a paper.', prompt: 'What is new and true?' },
        { id: 'ask', label: 'One easy question', words: [10, 35], want: 'No guilt, no pressure.', prompt: 'What can they answer in a line?' },
      ],
    };
  }
  if (type === 'essay') {
    return { range: [300, 500], slots: [
      { id: 'answer', label: 'Answer the prompt directly', words: [40, 90], want: 'The committee reads for a direct answer first.', prompt: 'Answer it in two sentences before any story.' },
      { id: 'example', label: 'One example', words: [120, 220], want: 'One specific, documented example rather than several thin ones.', prompt: 'Which single experience proves your answer?' },
      { id: 'lesson', label: 'What it shows', words: [40, 100], want: 'What you would do with it at this program.', prompt: 'Why does this matter for your doctoral work?' },
    ] };
  }
  if (type === 'onepager') {
    return { range: [200, 450], slots: [
      { id: 'question', label: 'Question', words: [20, 50], want: 'One question in plain words.', prompt: 'Your question, in one sentence.' },
      { id: 'why', label: 'Why it matters', words: [25, 60], want: 'Who is affected.', prompt: 'Who is harmed if no one answers it?' },
      { id: 'bring', label: 'What you bring', words: [40, 120], want: 'Three documented facts from your record.', prompt: 'Pick three atoms from your record.' },
      { id: 'first', label: 'A first project', words: [40, 100], want: 'Something feasible with data that exists.', prompt: 'What could you start in the first semester?' },
    ] };
  }
  return { range: [0, 0], slots: [] };
}

/** In Draft Mode, every generated prose paragraph is marked until the applicant rewrites it. */
export function markForRewrite(text) {
  return String(text).split(/\n\s*\n/).map(part => {
    const value = part.trim();
    if (!value || /^(?:subject:|dear\b|best regards|thank you|[A-Z][A-Z &·-]{3,}$)/i.test(value) || value.split(/\s+/).length < 12 || /^\[.*\]$/.test(value)) return value;
    return `[APPLICANT TO REWRITE: ${value}]`;
  }).join('\n\n');
}

// ---------- the per-PI checklist that blocks "ready to send" ----------

export function complianceChecklist({ type, expectations, mode, audit, ledger, why, ticks = {} }) {
  const items = [];
  const add = (id, label, ok, detail = '', blocking = true, manual = false) => items.push({ id, label, ok, detail, blocking, manual });
  const outreachDoc = type === 'outreach' || type === 'followup';
  const statement = ['sop', 'personal', 'research', 'essay'].includes(type);
  if (outreachDoc || type === 'sop' || type === 'research') {
    add('reading', 'Read at least one recent paper yourself', ledger.done >= 1, ledger.done ? `${ledger.done} paper${ledger.done === 1 ? '' : 's'} read, ${ledger.minutes} minutes logged.` : `Answer four reading questions and log ${ledger.minMinutes}+ minutes on one paper.`);
  }
  if (statement) add('whyPhd', 'Answer the Why-PhD interview', why.done, `${why.answered} of 6 answered (4 needed).`);
  if (outreachDoc && expectations?.contact?.policy === 'discouraged') {
    add('contact', 'Their page asks you not to email about admissions', false, `“${contactQuote(expectations.contact)?.text}”`, true);
  }
  for (const rule of expectations?.rules ?? []) {
    if (outreachDoc && ['subjectLine', 'includeMaterials', 'formFirst', 'readFirst'].includes(rule.id)) add(`rule-${rule.id}`, `Follow their instruction: ${rule.label.toLowerCase()}`, Boolean(ticks[`rule-${rule.id}`]), `“${rule.text}”`, true, true);
    if (type === 'sop' && rule.id === 'mentionInSop') add('rule-mention', 'Name them in your statement, as they ask', new RegExp(`\\b${expectations.last}\\b`, 'i').test(audit?.text ?? ''), `“${rule.text}”`);
  }
  if (mode.mode !== 'facts') {
    const strict = mode.locked || mode.mode === 'compliance';
    add('authorship', strict ? 'Every sentence is yours (required here)' : 'Every sentence is yours', audit ? audit.human.ratio >= (strict ? 0.97 : 0.9) && audit.placeholders === 0 && Boolean(ticks.authorship) : false,
      audit && audit.placeholders ? `${audit.placeholders} marker${audit.placeholders === 1 ? '' : 's'} to rewrite remain.` : 'Tick to confirm you wrote this yourself.', true, true);
  }
  if (statement && expectations?.policy?.disclosure) add('disclosure', 'State how you used AI, as your program requires', Boolean(ticks.disclosure), `${expectations.policy.sources.find(source => source.disclosure)?.scope}: any AI use, even a permitted one, must be stated.`, true, true);
  if (audit) {
    if (audit.swap?.score != null && (outreachDoc || statement)) add('swap', 'Interchangeability under 20', audit.swap.score < 20, `Now ${audit.swap.score}: fits ${audit.swap.swap} of ${audit.swap.compared} similar professors as well as this one.`);
    if (audit.needDeep && expectations?.name) add('depth', `At least ${audit.needDeep} sentence${audit.needDeep === 1 ? '' : 's'} at depth L3 or L4`, audit.depth.deep >= audit.needDeep, `${audit.depth.deep} so far.`);
    add('facts', 'Every claim has a source', !audit.facts.problems.length, audit.facts.problems.length ? `${audit.facts.problems.length} claim${audit.facts.problems.length === 1 ? '' : 's'} to check.` : 'Claims about them match their papers or pages.');
    if (type === 'outreach') add('length', 'Between 150 and 250 words', audit.words >= 150 && audit.words <= 250, `${audit.words} words.`);
    add('aiPhrases', 'No stock AI phrases', !audit.ai.hits.length, audit.ai.hits.length ? audit.ai.hits.slice(0, 5).map(hit => hit.text).join(', ') : '', false);
    add('opener', 'No stock opener', !audit.opener, '', outreachDoc);
  }
  const blocking = items.filter(item => item.blocking && !item.ok);
  return { items, ready: !blocking.length, blocking };
}

// ---------- follow-ups and the post-application notice ----------

const DAY = 86_400_000;
export function followUpPlan({ saved, expectations, now = new Date() }) {
  const stage = migrateStage(saved?.stage);
  const notes = [];
  const contactNo = expectations?.contact?.policy === 'discouraged';
  if (saved?.sentAt && ['Sent', 'Follow-up due'].includes(stage) && !saved.repliedAt) {
    const days = Math.floor((now - new Date(saved.sentAt)) / DAY);
    if (contactNo) notes.push({ tone: 'red', text: 'Their page discourages admissions emails. Do not follow up.' });
    else if (days >= 14) notes.push({ tone: 'amber', due: true, text: `${days} days since you wrote. One short follow-up is fine. What is new since then?` });
    else notes.push({ tone: 'neutral', text: `${days} day${days === 1 ? '' : 's'} since you wrote. Wait until day 14 before following up.` });
  }
  const after = expectations?.rules?.find(rule => rule.id === 'afterSubmit');
  if (stage === 'Application submitted' || stage === 'Notify PI') {
    notes.push(after ? { tone: 'green', text: `Their page asks to hear from you after you apply: “${after.text}”`, url: after.url }
      : contactNo ? { tone: 'neutral', text: 'No post-application note: their page discourages emails about admissions.' }
        : { tone: 'neutral', text: 'If you already corresponded, a one-line note that your application is in is enough.' });
  }
  return { stage, notes, prompts: ['What concrete thing has changed since you last wrote?', 'Can they answer your question in one line?', 'Would you be comfortable if they forwarded this to the admissions committee?'] };
}

// ---------- multi-PI differentiation ----------

/** Shortlisted PIs side by side: what is distinctive about each and whether your drafts are telling them apart. */
export function differenceMatrix(entries) {
  const vectors = entries.map(entry => new Set(stems(entry.draft ?? '')));
  const overlap = (a, b) => {
    if (!a.size || !b.size) return 0;
    let shared = 0;
    for (const token of a) if (b.has(token)) shared++;
    return shared / Math.min(a.size, b.size);
  };
  return entries.map((entry, index) => {
    const twins = entries.map((other, otherIndex) => ({ name: other.name, value: otherIndex === index ? 0 : overlap(vectors[index], vectors[otherIndex]) }))
      .filter(item => item.value >= 0.7).map(item => item.name);
    return { ...entry, twins };
  });
}

// ---------- red and green flags for the PI Radar ----------

export function radarFlags(row, expectations) {
  const flags = [];
  const push = (tone, text) => flags.push({ tone, text });
  const state = expectations.recruiting.state;
  if (state === 'moved') push('red', row?.faculty?.movedTo ? `Works at ${row.faculty.movedTo} now` : 'Their page places them at another university');
  else if (state === 'current' && expectations.recruiting.limited) push('amber', 'Says an opening for this intake is possible, not certain');
  else if (state === 'current') push('green', expectations.recruiting.inferred ? 'Listed as recruiting for this intake (cycle inferred from the page)' : 'Opening stated for this intake');
  else if (['closed', 'closedUndated'].includes(state)) push('red', 'Their page says they are not recruiting');
  else if (state === 'undated') push('amber', 'Opening stated without an intake');
  else if (state === 'general') push('amber', expectations.recruiting.limited ? 'Says openings are few or uncertain' : 'General invitation only');
  else if (expectations.hasRecord) push('amber', 'No recruiting statement on their pages');
  if (expectations.contact.policy === 'welcome') push('green', 'Their page welcomes email');
  if (expectations.contact.policy === 'discouraged') push('red', 'Their page asks you not to email about admissions');
  if (expectations.contact.noReply?.length) push('amber', 'Says they may not be able to reply');
  if (expectations.ai.level === 'strict') push('amber', 'Strict about AI-written messages');
  if (expectations.ai.directives > 0) push('amber', 'Page has text aimed at AI assistants: write your own email');
  if (expectations.steps.length && !expectations.usesGeneral.steps) push('green', `They list ${expectations.steps.length} steps for applicants`);
  if (expectations.recent.length) push('green', `${expectations.recent.length} paper${expectations.recent.length === 1 ? '' : 's'} from the last four years`);
  else if (row?.faculty) push('amber', 'No papers from the last four years found');
  if (expectations.mentorship.length) push('green', 'Describes how they mentor');
  if (row?.paused) push('red', 'Admissions are paused for this intake');
  else if (row?.deadlineClosed) push('red', 'Application deadline has passed');
  else if (row?.late) push('amber', 'Main deadline has passed; late applications are considered');
  if (row && !['notAccepted', 'notRequired', 'optional'].includes(row.gre)) push('red', 'GRE policy not verified as optional');
  return flags;
}
