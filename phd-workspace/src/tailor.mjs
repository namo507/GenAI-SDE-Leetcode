import { familyTraining } from './lexicon.mjs';
import { rankEvidence, targetText, themeAffinity, themeStrength } from './fit.mjs';
import { conceptLearn } from './concepts.mjs';
import { bestPairings, matchWork } from './match.mjs';

/* Writing rules: every factual sentence comes from approved evidence; bracketed text marks what only Namit can add.
   Hooks, questions and connectors are suggestions the editor shows with their source. */

const wordCount = text => (text ?? '').trim().split(/\s+/).filter(Boolean).length;
const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });
const list = items => listFormat.format(items.filter(Boolean));
const sentence = text => {
  const value = (text ?? '').trim();
  return value && !/[.!?"”)]$/.test(value) ? `${value}.` : value;
};
const lowerFirst = text => !text ? '' : /^[A-Z]{2,}|^[A-Z][a-z]*[A-Z]/.test(text) ? text : text[0].toLowerCase() + text.slice(1);
const upperFirst = text => !text ? '' : text[0].toUpperCase() + text.slice(1);
const firstSentence = text => (text ?? '').split(/(?<=[.!?])\s+/)[0] ?? '';
const surname = name => name.trim().replace(/,?\s+(?:Jr\.?|Sr\.?|II|III|IV|Ph\.?D\.?)$/i, '').split(/\s+/).at(-1);
const schoolName = name => /^(?:University of|College of)/.test(name) ? `the ${name}` : name;
const programPhrase = target => `the ${target.program.name.replace(/^the\s+/i, '')} at ${schoolName(target.school.name)}`;
const themeLabel = (profile, id) => profile.themes.find(theme => theme.id === id)?.label ?? id;

export const themePhrases = {
  survey: 'survey measurement and missing data',
  causal: 'study design and statistical inference',
  health: 'health and developmental data',
  'responsible-ai': 'trustworthy evaluation of models',
  social: 'computational social science',
  'data-systems': 'research data infrastructure',
};

const contributions = {
  'data-systems': 'experience building reproducible research data pipelines that collaborators can audit',
  survey: "a survey methodologist's attention to how data are collected and measured",
  'responsible-ai': 'the habit of examining where a model fails before trusting its averages',
  health: 'familiarity with the practical realities of clinical and developmental research data',
  causal: 'care about which conclusions a design can actually support',
  social: 'experience measuring attitudes and behavior from text and survey data',
};

const connectors = {
  survey: 'That work made me treat collection and measurement decisions as part of the analysis rather than a step before it.',
  causal: 'It made me careful about which conclusions a design can support.',
  health: 'It showed me how much of the value of health and developmental data depends on how carefully it is integrated and checked.',
  'responsible-ai': 'It made evaluation the part of modeling I care most about.',
  social: 'It left me asking what a computational measure actually captures about people.',
  'data-systems': 'It convinced me that research infrastructure is part of the method.',
};

export const positionings = {
  measurement: {
    label: 'Measurement-aware health and behavioral data science', themes: ['health', 'survey', 'responsible-ai'],
    sentence: 'My goal is to make data science for health and behavioral research more trustworthy by treating measurement, missingness, and evaluation as research questions in their own right.',
  },
  css: {
    label: 'Computational social science and survey methodology', themes: ['survey', 'social', 'responsible-ai'],
    sentence: 'I want to work where survey methodology meets computational social science, on the question of when new computational measures, including language models, can be trusted to tell us what people think and do.',
  },
  informatics: {
    label: 'Clinical and research informatics', themes: ['health', 'data-systems', 'survey'],
    sentence: 'I want to study how clinical and developmental research data are defined, integrated, and governed, and how those choices shape the evidence that eventually reaches patients and families.',
  },
  hcds: {
    label: 'Human-centered data systems and workflows', themes: ['data-systems', 'social', 'health'],
    sentence: 'I want to design and study the data systems researchers depend on, so that the path from collection to conclusion is easier to inspect, reproduce, and trust.',
  },
  statlearn: {
    label: 'Statistical learning with incomplete, longitudinal data', themes: ['causal', 'survey', 'responsible-ai'],
    sentence: 'I want to develop statistical and machine learning methods for data that are incomplete, longitudinal, and collected under imperfect designs, which describes most of the data I have worked with.',
  },
  responsible: {
    label: 'Responsible AI in research organizations', themes: ['responsible-ai', 'data-systems', 'social'],
    sentence: 'I want to study how research organizations can adopt AI responsibly: evaluating models honestly, protecting sensitive data, and keeping people able to audit what automated systems produce.',
  },
};
const familyPositioning = {
  'Survey Methodology': { css: 1 }, 'Computational Social Science': { css: 1 }, Statistics: { statlearn: 1 },
  Biostatistics: { statlearn: 0.8, measurement: 0.4 }, 'Data Science': { statlearn: 0.4, measurement: 0.4 },
  'Health & Biomedical Informatics': { informatics: 1 }, 'Public Health & Epidemiology': { measurement: 0.7, informatics: 0.4 },
  'Human-Computer Interaction': { hcds: 1 }, 'Information Science': { hcds: 0.8, responsible: 0.3 },
  'Information Systems': { responsible: 1 }, 'Computer Science': { responsible: 0.5, measurement: 0.3 },
  'Quantitative Psychology & Education': { measurement: 0.6, statlearn: 0.5 }, 'Engineering & Operations': { statlearn: 0.5 },
};

// Questions grounded in Namit's record; each names the evidence that makes it credible.
export const questionBank = [
  {
    id: 'llm-imputation', themeIds: ['survey', 'responsible-ai', 'causal'], evidenceId: 'nonresponse-simulation',
    text: 'When a language model imputes survey answers that respondents skipped, under which missingness mechanisms do its imputations preserve population estimates, and when do they import the model’s own priors?',
    short: 'language models for survey item nonresponse',
    approach: 'Extend my simulation comparing in-context learning with chained equations to settings where missingness depends on unobserved values, then test the most promising configurations on a public panel study with known benchmarks.',
    stakes: 'Survey researchers are already experimenting with language models to fill gaps, and without a clear error account those imputations can bias the estimates that policy relies on.',
  },
  {
    id: 'silicon-respondents', themeIds: ['social', 'responsible-ai', 'survey'], evidenceId: 'aapor-sentiment',
    text: 'Do language-model simulations of survey respondents reproduce the variance and subgroup structure of real populations, or only their averages?',
    short: 'language-model simulations of public opinion',
    approach: 'Compare model-generated and observed responses on repeated public-opinion items, scoring agreement on subgroup distributions and uncertainty rather than on means alone.',
    stakes: 'If synthetic respondents match averages but erase disagreement, studies built on them will understate exactly the differences social science is meant to explain.',
  },
  {
    id: 'question-selection', themeIds: ['survey', 'social', 'data-systems'], evidenceId: 'psid-question-selection',
    text: 'Can NLP methods select or shorten survey instruments so that respondent burden falls without losing the constructs a panel study needs to measure?',
    short: 'NLP-guided survey instrument design',
    approach: 'Represent candidate items with text embeddings and past response data, define construct coverage explicitly, and evaluate shortened modules against full-instrument estimates.',
    stakes: 'Panel studies face falling response rates, and every minute of burden removed without losing measurement quality protects long-running data infrastructure.',
  },
  {
    id: 'harmonization-drift', themeIds: ['data-systems', 'health', 'survey'], evidenceId: 'usc-developmental-data',
    text: 'When developmental studies revise instruments and visit schedules across cohorts, how can harmonization pipelines detect measurement drift before pooled analyses treat different measures as the same?',
    short: 'measurement drift in harmonized developmental data',
    approach: 'Combine metadata comparison with statistical checks for measurement invariance across cohorts, and report which pooled results survive each harmonization choice.',
    stakes: 'Pooled cohorts are how developmental science gets enough statistical power, so silent measurement differences can manufacture or hide effects.',
  },
  {
    id: 'subgroup-evaluation', themeIds: ['responsible-ai', 'health', 'causal'], evidenceId: 'usc-developmental-ml',
    text: 'How should models trained on small, multimodal developmental datasets be evaluated so that performance claims survive subgroup checks, site differences, and resampling uncertainty?',
    short: 'trustworthy evaluation of models on developmental data',
    approach: 'Build an evaluation protocol that pairs ablations and subgroup metrics with bootstrap and cross-site validation, and compare how conclusions change as each check is added.',
    stakes: 'Clinical and developmental models are often judged on one metric from one sample, which can overstate how well they will work for the children who most need them.',
  },
  {
    id: 'data-gaps-equity', themeIds: ['health', 'causal', 'social'], evidenceId: 'michigan-geospatial',
    text: 'How do gaps in broadband access and other social determinants shape both health outcomes and the completeness of the data used to study them?',
    short: 'social determinants and the completeness of health data',
    approach: 'Model missingness and coverage as outcomes in their own right alongside health measures, using tract-level linkage and sensitivity analyses for rural and urban areas.',
    stakes: 'When the places with the least access also have the least data, standard analyses can mistake missing evidence for missing need.',
  },
  {
    id: 'privacy-validity', themeIds: ['responsible-ai', 'survey', 'data-systems'], evidenceId: 'privacy-instruction',
    text: 'Which privacy-protection methods, such as synthetic data and differential privacy, preserve the analytic validity of small, sensitive research datasets?',
    short: 'privacy-preserving release of sensitive research data',
    approach: 'Benchmark synthetic-data and differentially private releases against confidential analyses on the estimates researchers actually report, with attention to small subgroups.',
    stakes: 'Data-sharing mandates are growing faster than our understanding of what protected releases do to small-sample findings.',
  },
  {
    id: 'frame-coverage', themeIds: ['survey', 'causal', 'social'], evidenceId: 'detroit-sampling',
    text: 'How should sample designs balance precision, cost, and coverage when the sampling frame itself is incomplete or changing?',
    short: 'sample design under imperfect frames',
    approach: 'Use simulation on realistic frames to compare stratified cluster designs with adaptive alternatives under coverage error, cost, and precision targets.',
    stakes: 'Frame problems are growing as traditional sources degrade, and design choices made early are hard to correct with weighting later.',
  },
  {
    id: 'metadata-quality', themeIds: ['data-systems', 'social', 'survey'], evidenceId: 'umd-ckan',
    text: 'Can the quality of research metadata be measured and improved automatically, and does better metadata measurably increase how often data are found and reused?',
    short: 'measurable metadata quality for data reuse',
    approach: 'Define metadata quality indicators, intervene on a live catalog, and measure downstream discovery and reuse with access logs and citation traces.',
    stakes: 'Funders now require data sharing, but shared data that cannot be found or understood delivers little of the intended value.',
  },
  {
    id: 'response-quality', themeIds: ['survey', 'responsible-ai', 'health'], evidenceId: 'usc-developmental-data',
    text: 'How can automated screening detect fraudulent or low-quality survey responses without disproportionately excluding legitimate respondents?',
    short: 'fair screening of online survey responses',
    approach: 'Treat screening rules as classifiers with measurable false-positive rates, audit them against adjudicated cases, and test whether errors concentrate in particular groups.',
    stakes: 'Online recruitment makes fraud screening unavoidable, and overly strict rules can quietly remove the respondents a study most needs to reach.',
  },
  {
    id: 'pooling-equivalence', themeIds: ['causal', 'health', 'survey'], evidenceId: 'usc-developmental-data',
    text: 'When are two research cohorts similar enough to pool, and what equivalence evidence should be required before combining them?',
    short: 'equivalence evidence for pooling cohorts',
    approach: 'Develop a workflow that combines equivalence testing, distributional comparisons, and missingness diagnostics into a pre-registered pooling decision.',
    stakes: 'Pooling decisions are often made informally, yet they determine whether combined analyses estimate anything meaningful.',
  },
  {
    id: 'uncertainty-propagation', themeIds: ['responsible-ai', 'health', 'causal'], evidenceId: 'usc-developmental-ml',
    text: 'How can uncertainty from measurement error and missing data be carried through machine learning predictions in clinical research, so that downstream decisions reflect it?',
    short: 'propagating measurement uncertainty into predictions',
    approach: 'Combine multiple imputation and measurement-error models with predictive models, and evaluate whether the resulting intervals are calibrated.',
    stakes: 'Predictions that ignore how their inputs were measured look more certain than they are.',
  },
  {
    id: 'auditable-pipelines', themeIds: ['data-systems', 'health', 'responsible-ai'], evidenceId: 'usc-metadata-governance',
    text: 'How can research data systems record provenance and instrument versions so that analyses of clinical-research data remain auditable and reproducible as studies evolve?',
    short: 'provenance-aware research data systems',
    approach: 'Design and evaluate provenance capture in a live research workflow, measuring whether analysts can reproduce and explain past results after instruments change.',
    stakes: 'Reproducibility failures often begin upstream of the analysis, in undocumented changes to how data were collected and processed.',
  },
];

// Openings framed around real work. They are drafts for Namit to rewrite in his own voice.
export const hookBank = [
  {
    id: 'harmonization', themeIds: ['data-systems', 'health', 'survey'], evidenceId: 'usc-developmental-data',
    text: 'Before a developmental study can test a hypothesis, someone has to decide which fields from different studies, instruments, and visit schedules actually measure the same thing. At the University of South Carolina, that decision is a large part of my work, and it quietly shapes every result that follows. I want to study it as a research problem rather than treat it as cleanup.',
  },
  {
    id: 'llm-imputation', themeIds: ['survey', 'responsible-ai'], evidenceId: 'nonresponse-simulation',
    text: 'If a language model fills in the survey answers people chose to skip, whose views end up in the estimate? That question sits at the center of a working paper in which I compare in-context learning with chained equations for item nonresponse, and it is the kind of question I want to spend a doctorate on.',
  },
  {
    id: 'two-instruments', themeIds: ['social', 'survey', 'responsible-ai'], evidenceId: 'aapor-sentiment',
    text: 'Sentiment measured from social media and sentiment produced by a language model can use the same words and still be different instruments. Comparing the two for an AAPOR presentation pushed me toward a broader question: when can a computational measure stand in for asking people directly?',
  },
  {
    id: 'map-gaps', themeIds: ['health', 'causal', 'survey'], evidenceId: 'michigan-geospatial',
    text: 'Tract-level data can look complete until you map where it is missing. In a University of Michigan geospatial epidemiology project, I had to account for how missingness and temporal coverage varied between rural and urban tracts, which meant the gaps were part of the story rather than noise around it.',
  },
  {
    id: 'headline-metric', themeIds: ['responsible-ai', 'health', 'causal'], evidenceId: 'usc-developmental-ml',
    text: 'A model that performs well on average can still fail the groups a study most needs to understand. When I compared CNN-LSTM and transformer models on multimodal developmental data, I evaluated them with ablations, subgroup checks, and bootstrap intervals rather than a single headline metric.',
  },
  {
    id: 'burden', themeIds: ['survey', 'social', 'responsible-ai'], evidenceId: 'psid-question-selection',
    text: 'Every question added to a survey costs respondents time, and every question removed costs researchers information. Working on question selection for the Panel Study of Income Dynamics Generic Crisis Module, I explored how NLP methods can make that trade-off explicit.',
  },
];

const storyExcluded = new Set(['Education', 'Award', 'Service', 'Teaching']);
const defaultWhyPhd = 'My current role has shown me where the hard problems are, but solving them takes the methodological depth and sustained focus of doctoral research. I want to move from building the systems that catch these problems to developing the methods that address them.';
const reflectionFor = (profile, evidenceId) => profile.narratives?.reflections?.find(item => item.evidenceId === evidenceId)?.text;
const defaultCareerGoal ='After the PhD, I want to lead research that makes the data behind health and social science more trustworthy to analyze and easier to reuse, whether at a research university or at an institute that builds shared data infrastructure.';

function sortWorks(works) {
  const seen = new Set();
  return works.filter(work => work?.title && !seen.has(work.title.toLowerCase()) && seen.add(work.title.toLowerCase()))
    .sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
}

export function topicPhrase(faculty) {
  if (!faculty) return '';
  if (faculty.keywords?.length >= 2) return list(faculty.keywords.slice(0, 3).map(lowerFirst));
  const first = firstSentence(faculty.research ?? '').replace(/[.!?]+$/, '');
  let phrase = first.replace(/^(?:(?:her|his|their|my)\s+(?:research|work|lab|group)\s+(?:focuses on|centers on|is on|examines|studies|develops|addresses|explores|lies in|spans|is in)|(?:he|she|they)\s+(?:studies|develops|works on|focuses on|uses|builds|examines|investigates))\s+/i, '');
  const parts = phrase.split(/\s+/);
  if (parts.length > 16) {
    const comma = phrase.indexOf(',');
    phrase = comma > 20 ? phrase.slice(0, comma) : parts.slice(0, 16).join(' ');
  }
  return lowerFirst(phrase);
}

function evidencePhrase(item) {
  if (!item) return 'my work';
  if (item.phrase) return item.phrase;
  return `my work on ${lowerFirst(item.title)}`;
}

function evidenceLine(item, depth) {
  const raw = item.applicationLine || item.summary || '';
  const base = /^[A-Z][a-z]+ed\b/.test(raw) ? `I ${lowerFirst(raw)}` : raw;
  if (depth === 'Concise') return sentence(firstSentence(base));
  if (depth === 'Technical' && item.details) {
    const baseWords = new Set(base.toLowerCase().split(/\W+/));
    const extra = item.details.split(/(?<=[.!?])\s+/).find(part => {
      // Details can be written in the third person; only first-person or neutral sentences may enter a statement.
      if (/\b(?:Namit|he|his|him|the PI)\b/i.test(part)) return false;
      const tokens = part.toLowerCase().split(/\W+/).filter(token => token.length > 4);
      return tokens.length && tokens.filter(token => !baseWords.has(token)).length / tokens.length > 0.5;
    });
    if (extra) return `${sentence(base)} ${sentence(/^[A-Z][a-z]+ed\b/.test(extra) ? `I ${lowerFirst(extra)}` : extra)}`;
  }
  return sentence(base);
}

function masterFit(profile, evidence) {
  const strength = themeStrength(profile.themes, evidence);
  const ranked = Object.entries(strength).sort((a, b) => b[1] - a[1]);
  return {
    score: null, ratings: null, source: 'profile', family: 'Data Science', affinity: strength, matched: {},
    focusThemes: ranked.slice(0, 3).map(([id]) => id), methods: [], complementary: [], domainTerms: [],
  };
}

function pickPositioning(fit, settings) {
  if (settings.positioning && positionings[settings.positioning]) return { id: settings.positioning, ...positionings[settings.positioning] };
  const bonus = familyPositioning[fit.family] ?? {};
  const [id] = Object.entries(positionings).map(([key, value]) => [key,
    value.themes.reduce((sum, theme, index) => sum + (fit.affinity[theme] ?? 0) * (index ? 0.8 : 1.2), 0) + (bonus[key] ?? 0),
  ]).sort((a, b) => b[1] - a[1])[0];
  return { id, ...positionings[id] };
}

function scoreThemes(themeIds, fit) {
  if (!themeIds?.length) return 0;
  return themeIds.reduce((sum, id) => sum + (fit.affinity[id] ?? 0) * (id === fit.focusThemes[0] ? 1.3 : 1), 0) / Math.sqrt(themeIds.length);
}

function withThemes(items, source, prefix) {
  return (items ?? []).filter(item => (item?.text ?? item?.question)?.trim()).map((item, index) => {
    const text = (item.text ?? item.question).trim();
    const inferred = themeAffinity(text).affinity;
    const themeIds = item.themeIds?.length ? item.themeIds
      : Object.entries(inferred).filter(([, value]) => value >= 0.3).map(([id]) => id);
    return { ...item, id: `${prefix}-${index}`, text, themeIds, source };
  });
}

export function hookOptions(profile, insights) {
  return [
    ...withThemes(profile.narratives?.hooks, 'From your drafts', 'draft-hook'),
    ...withThemes(insights?.hooks, 'From private lab notes', 'lab-hook'),
    ...hookBank.map(hook => ({ ...hook, source: 'Suggested from your record' })),
  ];
}

export function questionOptions(profile, insights, evidenceIds) {
  return [
    ...withThemes(profile.narratives?.researchQuestions, 'From your drafts', 'draft-question'),
    ...withThemes(insights?.researchQuestions, 'From private lab notes', 'lab-question'),
    ...questionBank.filter(question => evidenceIds.has(question.evidenceId)).map(question => ({ ...question, source: 'Suggested from your record' })),
  ];
}

function chooseFrom(options, fit, chosenId, bonus = () => 0) {
  if (chosenId && chosenId !== 'auto') {
    const chosen = options.find(option => option.id === chosenId);
    if (chosen) return [chosen, ...options.filter(option => option !== chosen)];
  }
  return [...options].sort((a, b) => (scoreThemes(b.themeIds, fit) + bonus(b)) - (scoreThemes(a.themeIds, fit) + bonus(a)));
}

function bestWork(works, evidence, fit) {
  if (!works.length) return null;
  const vocabulary = new Set(evidence.slice(0, 5).flatMap(item => `${item.title} ${item.summary}`.toLowerCase().split(/\W+/)).filter(word => word.length > 4));
  return [...works].map(work => {
    const overlap = work.title.toLowerCase().split(/\W+/).filter(word => vocabulary.has(word)).length;
    const affinity = themeAffinity(work.title).affinity;
    const themed = fit.focusThemes.reduce((sum, id) => sum + (affinity[id] ?? 0), 0);
    return { work, value: overlap + themed * 2 + ((Number(work.year) || 2000) - 2020) * 0.15 };
  }).sort((a, b) => b.value - a.value)[0].work;
}

const hookEvidence0 = hooks => hooks[0]?.evidenceId;
const lensThemes = {
  social: ['social', 'survey', 'responsible-ai'], people: ['survey', 'social', 'causal'], clinical: ['health', 'data-systems', 'responsible-ai'],
  public: ['health', 'causal', 'survey'], ds: ['causal', 'responsible-ai', 'survey'],
};

function daysUntil(date, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return null;
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((Date.parse(`${date}T00:00:00Z`) - start) / 86_400_000);
}

/** The bridge between tracker and studio: everything a document needs to know about one target. */
export function buildBrief({ profile, target, settings = {}, context = {} }) {
  const omit = new Set(settings.omit ?? []);
  const pool = (context.evidence ?? target?.evidence ?? profile.evidence).filter(item => !omit.has(item.id));
  const fit = target?.fit ?? masterFit(profile, pool);
  const works = sortWorks([...(target?.faculty?.recentWorks ?? []), ...(target?.works ?? [])]);
  const text = target ? targetText(target.faculty, target.program, works) : '';
  const evidence = rankEvidence(pool, fit, text, settings.priority);
  // The work that matches this target best, from the dated work record, leads the stories
  // unless the applicant has set their own priority.
  const pairs = target ? bestPairings(matchWork(target), 3) : [];
  const ranked = evidence.filter(item => !storyExcluded.has(item.kind));
  const pairIds = pairs.flatMap(pair => [pair.item.id, pair.parent.id]);
  const stories = settings.priority?.length ? ranked
    : [...new Set([...pairIds.map(id => ranked.find(item => item.id === id)).filter(Boolean), ...ranked])];
  const evidenceIds = new Set(evidence.map(item => item.id));
  const hooks = chooseFrom(hookOptions(profile, context.insights).filter(hook => !hook.evidenceId || evidenceIds.has(hook.evidenceId)),
    fit, settings.hook, hook => (hook.source === 'From your drafts' ? 0.4 : 0) + (evidence.slice(0, 3).some(item => item.id === hook.evidenceId) ? 0.5 : 0));
  const hookEvidence = hookEvidence0(hooks);
  // Idea-forge seeds ranked for this PI (Draft Mode passes them in) lead the question list.
  const forged = (context.ideas ?? []).map((idea, index) => ({
    id: `idea-${idea.id}`, text: idea.question, short: lowerFirst(idea.title), approach: idea.firstStudy, stakes: idea.novelty,
    themeIds: lensThemes[idea.lens] ?? [], evidenceId: idea.evidenceIds?.find(id => evidenceIds.has(id)), source: 'Idea forge', rank: index,
  }));
  const questions = chooseFrom([...forged, ...questionOptions(profile, context.insights, evidenceIds)], fit, settings.questionId,
    question => (question.source === 'Idea forge' ? 3 - question.rank * 0.4 : 0) + (question.source === 'From your drafts' ? 0.3 : 0)
      + (evidence.slice(0, 3).some(item => item.id === question.evidenceId) ? 0.4 : 0)
      + (hookEvidence && question.evidenceId === hookEvidence && (!settings.questionId || settings.questionId === 'auto') ? 1.5 : 0));
  const faculty = target?.faculty ?? null;
  const last = faculty ? surname(faculty.name) : '';
  const topic = topicPhrase(faculty);
  const work = context.paper ?? bestWork(works, evidence, fit);
  const positioning = pickPositioning(fit, settings);
  const used = new Set();
  const bridges = (faculty?.bridges ?? []).map(bridge => ({
    evidence: evidence.find(item => item.id === bridge.evidenceId), facultyWork: bridge.facultyWork, angle: bridge.angle, source: 'Reviewed',
  })).filter(bridge => bridge.evidence);
  if (!bridges.length) {
    const usedQuestions = new Set([questions[0]?.id]);
    for (const theme of fit.focusThemes.slice(0, 3)) {
      const item = stories.find(entry => (entry.themeIds ?? []).includes(theme) && !used.has(entry.id)
        && questions.some(entry2 => (entry2.evidenceId === entry.id || (!entry2.evidenceId && entry2.themeIds.includes(theme))) && !usedQuestions.has(entry2.id)));
      if (!item) continue;
      const question = questions.find(entry => entry.evidenceId === item.id && !usedQuestions.has(entry.id))
        ?? questions.find(entry => !entry.evidenceId && entry.themeIds.includes(theme) && !usedQuestions.has(entry.id));
      if (!question) continue;
      used.add(item.id);
      usedQuestions.add(question.id);
      bridges.push({ evidence: item, facultyWork: work ? `“${work.title}” (${work.year})` : topic || themePhrases[theme], angle: question.text, question, theme, source: 'Estimated' });
    }
  }
  const peers = (context.peers ?? []).filter(row => row.faculty && row.id !== target?.id).slice(0, 2);
  const today = context.today ?? new Date();
  const days = target ? daysUntil(target.program.deadline, today) : null;

  const risks = [];
  if (target?.paused) risks.push({ level: 'high', text: `Admissions to this program are paused for ${target.program.cycle || 'this cycle'}. Keep this target for a later cycle.` });
  else if (target?.deadlineClosed) risks.push({ level: 'high', text: `The ${target.program.cycle || 'listed'} deadline has passed. Keep this target for a later cycle or confirm a late route with the program.` });
  else if (target?.late) risks.push({ level: 'high', text: `The main deadline (${target.program.deadline}) has passed. The program still considers late applications${target.program.lateNotes ? `: ${target.program.lateNotes}` : ''} Ask the program first, then submit as soon as you can.` });
  else if (days !== null && days <= 14) risks.push({ level: 'high', text: `Deadline in ${days} ${days === 1 ? 'day' : 'days'} (${target.program.deadline}). Finish the SOP and CV for this route first.` });
  if (faculty?.movedTo) risks.push({ level: 'high', text: `${faculty.name} works at ${faculty.movedTo} now. Do not name them as an adviser in this application. Choose other advisers in the program.` });
  else if (target?.recruiting === 'closed') risks.push({ level: 'high', text: `${faculty.name} is not taking new students here this cycle, according to the source in the tracker. Name other advisers in the program or deprioritize this target.` });
  if (faculty && ['unknown', 'review'].includes(target.recruiting)) risks.push({ level: 'medium', text: 'No current recruiting statement was verified. Send the outreach email before applying, and name a second adviser in the SOP.' });
  if (target && !['notAccepted', 'notRequired', 'optional'].includes(target.gre)) risks.push({ level: 'high', text: 'The GRE policy is not verified as optional for this cycle. Confirm it on the official page before investing time.' });
  if (target && fit.ratings && fit.ratings.methods < 2.5) risks.push({ level: 'medium', text: `Methods overlap looks thin in the public text${fit.complementary.length ? ` (it emphasizes ${list(fit.complementary.slice(0, 3))})` : ''}. Present those methods as training you want, and point to coursework in probability, statistics, and machine learning.` });
  if (fit.family === 'Computer Science') risks.push({ level: 'info', text: 'CS committees read for research potential in computing. Lead with the multimodal modeling and language-model imputation work, and keep data-management detail brief.' });
  if (fit.family === 'Statistics' || fit.family === 'Biostatistics') risks.push({ level: 'info', text: 'Statistics committees check mathematical preparation. Make your calculus, linear algebra, and probability background easy to find in the CV.' });
  if (target && fit.source === 'estimated' && fit.coverage === 'limited') risks.push({ level: 'info', text: 'The fit score is estimated from a short public description. Read two recent papers before sending outreach.' });

  const talkingPoints = [
    work && `Ask about “${work.title}” (${work.year}): what would a first-year student contribute to the next step?`,
    ...bridges.slice(0, 2).map(bridge => `Connect ${evidencePhrase(bridge.evidence)} to ${bridge.facultyWork.replace(/^(?:Her|His|Their|The|A|An)\b/, word => word.toLowerCase())}.`),
    questions[0] && `Pitch the question: ${questions[0].text}`,
    faculty?.seeking && `They say they look for: ${faculty.seeking}`,
  ].filter(Boolean);

  const checklist = target ? [
    target.gre === 'optional' ? 'GRE optional: send scores only if they strengthen the file' : target.gre === 'notAccepted' ? 'GRE not considered: do not send scores'
      : target.gre === 'notRequired' ? 'GRE not required: no scores needed' : 'Confirm on the official page that no GRE is needed',
    target.program.deadline ? `Submit by ${target.program.deadline}${days !== null && days >= 0 ? ` (${days} days left)` : ''}` : 'Confirm the deadline with the program',
    target.program.applicationNotes ? `Follow program instructions: ${target.program.applicationNotes}` : 'Check the program’s SOP length and prompts',
    faculty ? `Send outreach to ${faculty.name}, then follow up after 10 days if there is no reply` : 'Identify two faculty to name in the SOP',
    'Share the tailored CV and research one-pager with recommenders',
  ] : ['Choose a faculty member or program in the tracker to tailor every document'];

  const matrix = bridges.map(bridge => ({
    criterion: themeLabel(profile, bridge.theme ?? bridge.evidence?.themeIds?.find(id => fit.focusThemes.includes(id)) ?? fit.focusThemes[0]),
    candidate: bridge.evidence?.title, target: bridge.facultyWork, connection: bridge.angle,
  }));

  return {
    target, faculty, last, topic, work, works, fit, evidence, stories, pairs, hooks, hook: hooks[0], questions, bridges, peers,
    positioning, risks, talkingPoints, checklist, matrix, days, expectations: context.expectations ?? null,
    family: fit.family, introduction: profile.introduction || profile.headline, cycle: context.cycle || 'Fall 2027',
  };
}

function fitToLimit(paragraphs, limit) {
  const parts = paragraphs.filter(part => part?.text?.trim());
  if (!limit) return parts.map(part => part.text.trim()).join('\n\n');
  const total = () => parts.reduce((sum, part) => sum + wordCount(part.text), 0);
  for (let level = 5; level > 1 && total() > limit; level--) {
    for (let index = parts.length - 1; index >= 0 && total() > limit; index--) if (parts[index].keep >= level) parts.splice(index, 1);
  }
  return parts.map(part => part.text.trim()).join('\n\n');
}

function bridgeSentence(bridge, last, technical = false, index = 0) {
  const lead = upperFirst(evidencePhrase(bridge.evidence));
  if (bridge.question) {
    const text = index ? `${lead} points toward a second direction: ${bridge.question.short}.`
      : `${lead} could grow into a project on ${bridge.question.short} in Professor ${last}’s group.`;
    return [text, technical && bridge.question.approach].filter(Boolean).join(' ');
  }
  // Reviewed links are written as a question or as a project that starts with its verb.
  const angle = bridge.angle.trim().replace(/[.?]+$/, '');
  if (/^(?:can|how|which|when|what|why|does|do|is|are|whether|where)\b/i.test(angle)) {
    return index ? `${lead} raises a second one: ${angle}?` : `${lead} raises a question I would like to take up in Professor ${last}’s group: ${angle}?`;
  }
  if (index) return `${lead} suggests a second project: I would ${lowerFirst(angle)}.`;
  return `${lead} points to the project I would most like to start in Professor ${last}’s group. I would ${lowerFirst(angle)}.`;
}

// A stable choice per professor, so two drafts for different people do not share one frame.
const pickFor = (key, options) => options[[...String(key ?? '')].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7) % options.length];

function workSentence(brief) {
  const { faculty, last, topic, work } = brief;
  const paper = work ? `“${work.title}” (${work.year})` : '';
  return pickFor(faculty.id ?? faculty.name, [
    `Professor ${last}’s work on ${topic}${paper ? `, including ${paper},` : ''} is where these questions lead.`,
    `These questions sit close to Professor ${last}’s work on ${topic}${paper ? `, for example ${paper}` : ''}.`,
    `Professor ${last} works on ${topic}${paper ? `, and ${paper} is the paper I would most like to talk about` : ''}.`,
  ]);
}

function fitParagraph(brief, settings, short = false) {
  const { target, faculty, last, topic, work, bridges, peers } = brief;
  if (!target) return 'I am looking for a doctoral program where I can turn these questions into a sustained research agenda, with an adviser whose work addresses measurement, evaluation, and data quality in health or social research.';
  if (!faculty) {
    const named = peers.slice(0, 2).map(row => `Professor ${row.faculty.name} (${topicPhrase(row.faculty)})`);
    return [`I am applying to ${programPhrase(target)} because its training and faculty match the direction I want to take.`,
      named.length ? `In particular, I hope to learn from ${list(named)}.` : '[Name one or two faculty members whose recent work fits your questions.]'].join(' ');
  }
  const parts = [`I am applying to ${programPhrase(target)} to work with Professor ${faculty.name}.`,
    workSentence(brief)];
  if (bridges[0]) parts.push(bridgeSentence(bridges[0], last, settings.depth === 'Technical'));
  if (bridges[1] && !short && settings.depth !== 'Concise') parts.push(bridgeSentence(bridges[1], last, false, 1));
  if (peers.length && !short && settings.peers !== false) {
    parts.push(`I would also value learning from ${list(peers.map(row => `Professor ${row.faculty.name}`))}, whose work on ${topicPhrase(peers[0].faculty)} complements this direction.`);
  }
  return parts.join(' ');
}

function trainingParagraph(brief) {
  const { target, fit, last } = brief;
  const where = target ? `Doctoral training at ${schoolName(target.school.name)}` : 'Doctoral training';
  const parts = [`${where} would give me what my current role cannot: ${familyTraining[fit.family] ?? familyTraining['Data Science']}.`];
  if (fit.complementary?.length) {
    parts.push(`I especially want depth in ${list(fit.complementary.slice(0, 2))}, which ${last ? `Professor ${last}’s group uses` : 'the program teaches'} and which my preparation covers only partly.`);
  }
  return parts.join(' ');
}

function closingParagraph(brief, profile) {
  const goal = profile.narratives?.careerGoals?.[0]?.text ?? defaultCareerGoal;
  const group = brief.faculty ? `Professor ${brief.last}’s group` : brief.target ? 'the program' : 'a doctoral program';
  const top = brief.pairs?.find(pair => pair.item.offer);
  if (top) {
    const learn = conceptLearn(top.shared[0]);
    return [sentence(goal), learn && `I need to learn ${sentence(learn)}`, `What I can offer ${group} from the first year is ${sentence(top.item.offer)}`].filter(Boolean).join(' ');
  }
  const offers = brief.fit.focusThemes.slice(0, 2).map(id => contributions[id]).filter(Boolean);
  return `${sentence(goal)} To ${group}, I would bring ${list(offers)}.`;
}

function sop(brief, settings, profile, limit) {
  const depthCount = settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 4 : 3;
  const usesHook = !settings.motivation.trim() && brief.hook?.evidenceId;
  const chosen = brief.stories.filter(item => item.id !== usesHook).slice(0, depthCount);
  const training = brief.evidence.find(item => item.kind === 'Education');
  const question = settings.question.trim() ? sentence(settings.question) : brief.questions[0]?.text;
  const reflect = settings.tone === 'Reflective';
  const scholarly = settings.tone === 'Scholarly';
  return fitToLimit([
    { text: settings.motivation.trim() ? sentence(settings.motivation) : brief.hook?.text, keep: 1 },
    {
      text: [brief.positioning.sentence, question && `The question I most want to pursue is this: ${question}`,
        settings.depth !== 'Concise' && brief.questions[1] && !settings.question.trim() && `A second question follows from it: ${brief.questions[1].text}`].filter(Boolean).join(' '),
      keep: 1,
    },
    { text: [chosen[0] && evidenceLine(chosen[0], settings.depth === 'Concise' ? 'Concise' : 'Technical'), reflect && connectors[chosen[0]?.themeIds?.[0]],
      chosen[0] && (reflectionFor(profile, chosen[0].id)
        ?? '[Add one sentence on a specific result, obstacle, or decision in this project and what it changed in how you work.]')].filter(Boolean).join(' '), keep: 1 },
    { text: [...chosen.slice(1).map(item => evidenceLine(item, settings.depth)), (reflect || scholarly) && chosen[1] && connectors[chosen[1].themeIds?.[0]]].filter(Boolean).join(' '), keep: 2 },
    { text: training && evidenceLine(training, 'Balanced'), keep: 3 },
    scholarly && { text: 'Across these projects, I have learned to state assumptions before interpreting results, to compare a transparent baseline with any more flexible method, and to report what an analysis cannot support as clearly as what it can.', keep: 4 },
    { text: sentence(profile.narratives?.whyPhd?.[0]?.text ?? defaultWhyPhd), keep: 2 },
    { text: fitParagraph(brief, settings), keep: 1 },
    { text: trainingParagraph(brief), keep: 2 },
    brief.target && { text: `[Name one program-specific resource at ${schoolName(brief.target.school.name)} you would use: a center, course, dataset, or seminar, and why.]`, keep: 3 },
    { text: closingParagraph(brief, profile), keep: 1 },
  ], limit);
}

function personal(brief, settings, profile, limit) {
  const { target } = brief;
  const authored = profile.narratives?.trajectory?.[0]?.text;
  const trajectory = authored
    ?? 'My path has moved from civil engineering at BITS Pilani, through survey and data science at the University of Maryland, to developmental research at the University of South Carolina.';
  const formative = profile.narratives?.formative?.[0]?.text;
  const community = profile.narratives?.community?.[0]?.text;
  const service = brief.evidence.find(item => ['Teaching', 'Service'].includes(item.kind));
  const tool = brief.evidence.find(item => item.id === 'usc-metadata-governance' || (item.themeIds ?? []).includes('data-systems'));
  return fitToLimit([
    settings.motivation.trim() && { text: sentence(settings.motivation), keep: 1 },
    { text: authored ? sentence(trajectory) : `${sentence(trajectory)} [Add one sentence, in your words, about what pulled you from each step to the next.]`, keep: 1 },
    { text: formative ?? '[Add a formative experience in your own words and explain why it mattered. A strong angle for you: the moment research data stopped being abstract, because you saw how a measurement or data decision affected the people being studied.]', keep: 1 },
    { text: [tool && `I also care about making research easier for the people doing it. ${evidenceLine(tool, 'Balanced')}`, service && evidenceLine(service, 'Balanced')].filter(Boolean).join(' '), keep: 2 },
    { text: settings.tone === 'Reflective'
      ? `That experience is part of why I want a research community where I can develop my interests in ${themePhrases[brief.fit.focusThemes[0]] ?? 'data science'} and learn how others approach the same problems.`
      : community ?? 'I hope to bring the perspective of someone who has built data systems for working researchers, and who knows that collaborators need methods they can understand, check, and reuse.', keep: 2 },
    { text: settings.question.trim() && `The question I would carry into doctoral study is this: ${sentence(settings.question)}`, keep: 3 },
    { text: target ? `[Add one specific way you would contribute to the community at ${schoolName(target.school.name)}: mentoring, an open tool, a reading group, or outreach.]` : '[Add one specific example of how you would contribute to a doctoral community.]', keep: 1 },
  ], limit);
}

function researchStatement(brief, settings, profile, limit) {
  const questions = settings.question.trim()
    ? [{ text: sentence(settings.question), short: 'my proposed question', approach: '', stakes: '' }, ...brief.questions.slice(0, 1)]
    : brief.questions.slice(0, settings.depth === 'Concise' ? 1 : 2);
  const lead = questions[0];
  return fitToLimit([
    { text: `Research statement: ${upperFirst(lead?.short ?? themePhrases[brief.fit.focusThemes[0]] ?? 'applied data science')}`, keep: 1 },
    { text: brief.positioning.sentence, keep: 1 },
    ...questions.map((question, index) => ({
      text: [`${index + 1}. ${question.text}`, question.stakes && `Why it matters: ${question.stakes}`, question.approach && `Approach: ${question.approach}`].filter(Boolean).join('\n'),
      keep: index ? 3 : 1,
    })),
    { text: `Preparation. ${brief.stories.slice(0, settings.depth === 'Technical' ? 4 : 3).map(item => evidenceLine(item, settings.depth)).join(' ')}`, keep: 2 },
    { text: `Fit. ${fitParagraph(brief, settings, true)}`, keep: 2 },
    { text: 'Feasibility and limits. Each direction can start with public or already-collected data, so early work does not depend on new data collection. Access, population, and design will determine which claims the analysis can support, and I would state those limits explicitly rather than let a flexible model obscure them.', keep: 3 },
    { text: settings.motivation.trim() && sentence(settings.motivation), keep: 4 },
  ], limit);
}

function essay(brief, settings, profile, limit) {
  const prompt = settings.prompt.trim();
  const promptText = prompt.toLowerCase();
  const pick = /divers|inclus|communit|equit|belong/.test(promptText) ? brief.evidence.find(item => ['Teaching', 'Service'].includes(item.kind))
    : /lead|team|collaborat/.test(promptText) ? brief.evidence.find(item => (item.themeIds ?? []).includes('data-systems'))
      : brief.evidence[0];
  return fitToLimit([
    { text: prompt ? `[Application prompt: ${prompt}]` : '[Paste the exact supplemental prompt.]', keep: 1 },
    { text: settings.motivation.trim() ? sentence(settings.motivation) : '[Answer the prompt directly in your own words in the first two sentences.]', keep: 1 },
    { text: pick && evidenceLine(pick, settings.depth), keep: 2 },
    { text: settings.question.trim() && sentence(settings.question), keep: 3 },
    { text: brief.target ? `[Connect the example to ${schoolName(brief.target.school.name)} and to a concrete result or lesson you can substantiate.]` : '[Connect the example back to the prompt and add a concrete result or lesson you can substantiate.]', keep: 1 },
  ], limit);
}

function subjectLine(brief) {
  const topics = brief.fit.focusThemes.slice(0, 2).map(id => themePhrases[id]).filter(Boolean);
  return `Prospective PhD student for ${brief.cycle}: ${list(topics) || 'applied data science'}`;
}

const signature = profile => [
  'Best regards,', profile.name,
  [profile.links?.portfolio, profile.links?.orcid, profile.links?.github].filter(Boolean).join(' · '),
].filter(Boolean).join('\n');

// Long titles read better cut at the colon in a sentence: the reader knows the paper.
const shortTitle = title => title.length > 70 && /[:?]/.test(title.slice(20)) ? title.slice(0, 20) + title.slice(20).split(/[:?]/)[0].trim() : title;

function outreach(brief, settings, profile, limit) {
  const { target, faculty, last, topic, work } = brief;
  const expectations = brief.expectations;
  // A PI who asks applicants not to email about admissions gets no email.
  if (faculty && expectations?.contact?.policy === 'discouraged') {
    return `[Do not send. Their page says: “${expectations.contact.discouraged[0]?.text ?? 'Please do not email about admissions.'}” Put this thinking into your statement of purpose instead.]`;
  }
  const greeting = faculty ? `Dear Professor ${last},` : 'Dear Graduate Admissions Team,';
  const destination = target ? programPhrase(target) : 'doctoral programs';
  const question = settings.question.trim() || brief.questions[0]?.text;
  const reason = faculty
    ? work ? `your ${work.year} paper “${shortTitle(work.title)}” is close to a question from my own work` : `your work on ${topic} is close to the questions in my own work`
    : 'faculty in the program work on the questions I want to study';
  const committee = expectations?.rules?.some(rule => rule.id === 'committeeDecides');
  const recruits = expectations?.recruiting?.state === 'current' && !expectations.recruiting.limited;
  const ask = !faculty ? `Could you tell me whether faculty in the program are considering new students for ${brief.cycle} in this area? I have attached my CV and a one-page research summary.`
    : committee || recruits
      ? `${recruits ? `I saw that your group is recruiting for ${brief.cycle}, and I plan to apply. ` : ''}Would this direction be worth developing further with your group, or is there a part of it you would approach differently?`
      : `Are you considering new PhD students for ${brief.cycle}? If so, I would be grateful for a brief conversation about whether this direction could fit your group. I have attached my CV and a one-page research summary.`;
  // One thread: who I am, one or two pieces of work, the question they lead to, a small ask.
  // When the email runs long, the second story goes before the question does.
  const parts = count => [
    { text: `Subject: ${work && expectations ? `A question about “${work.title.split(/[:?]/)[0].trim()}” from a ${brief.cycle} applicant` : subjectLine(brief)}`, keep: 1 },
    { text: greeting, keep: 1 },
    { text: `${sentence(brief.introduction)} I am applying to ${destination} for ${brief.cycle}, and I am writing because ${reason}.`, keep: 1 },
    { text: brief.stories.slice(0, count).map(item => evidenceLine(item, 'Concise')).join(' '), keep: 1 },
    { text: question && `The question I would most like to pursue is this: ${question}`, keep: 2 },
    { text: ask, keep: 1 },
    { text: signature(profile), keep: 1 },
  ];
  return fitToLimit(parts(limit && wordCount(fitToLimit(parts(2), 0)) > limit ? 1 : 2), limit);
}

function followup(brief, settings, profile, limit) {
  const { faculty, last, topic, target } = brief;
  const greeting = faculty ? `Dear Professor ${last},` : 'Dear Graduate Admissions Team,';
  const program = target ? programPhrase(target) : 'the program';
  const short = brief.questions[0]?.short ?? themePhrases[brief.fit.focusThemes[0]];
  const variant = settings.followup || 'no-reply';
  const body = variant === 'after-meeting' ? [
    { text: `Subject: Thank you for the conversation about ${brief.cycle}`, keep: 1 },
    { text: greeting, keep: 1 },
    { text: `Thank you for taking the time to speak with me [on date]. I especially appreciated [one specific point from the conversation], and it sharpened how I think about ${short}.`, keep: 1 },
    { text: `As we discussed, I will submit my application to ${program}${target?.program.deadline ? ` before the ${target.program.deadline} deadline` : ''}. [Add any promised follow-up: a paper, code, or a short research note.]`, keep: 1 },
    { text: 'Thank you again for your time and advice.', keep: 1 },
  ] : variant === 'after-submission' ? [
    { text: `Subject: Application submitted: ${program.replace(/^the /, '')}`, keep: 1 },
    { text: greeting, keep: 1 },
    { text: `I wanted to let you know that I have submitted my application to ${program} for ${brief.cycle} [and listed you as a faculty member I hope to work with].`, keep: 1 },
    { text: faculty ? `My statement describes a direction that builds on your work on ${topic}, especially ${short}. I would be glad to share more detail if helpful.` : `My statement focuses on ${short}.`, keep: 1 },
    { text: 'Thank you for considering my application.', keep: 1 },
  ] : [
    { text: `Subject: Re: ${subjectLine(brief)}`, keep: 1 },
    { text: greeting, keep: 1 },
    { text: `I am following up on my email from [date] about the possibility of joining your group for ${brief.cycle}. I know this is a busy time of year, so I will keep this short.`, keep: 1 },
    { text: `Since I wrote, [add one concrete update: a submitted application, a new result, or a paper]. I remain very interested in ${short}${faculty ? ` and in how it connects with your work on ${topic}` : ''}.`, keep: 1 },
    { text: faculty ? 'If you are considering new students this cycle, I would be glad to talk briefly at your convenience. Either way, thank you for your time.' : 'Thank you for any guidance you can share.', keep: 1 },
  ];
  return fitToLimit([...body, { text: signature(profile), keep: 1 }], limit);
}

function onePager(brief, settings, profile) {
  const { target, faculty, work } = brief;
  const question = brief.questions[0];
  const skills = (profile.skills ?? []).map(skill => skill.name);
  const matched = [...new Set([...(brief.fit.methods ?? []), ...(brief.fit.matched ? Object.values(brief.fit.matched).flat() : [])]
    .map(term => String(term).toLowerCase().replace(/\*/g, '').trim()).filter(term => term.length > 2))];
  const hit = name => matched.some(term => name.toLowerCase().includes(term) || term.includes(name.toLowerCase()));
  const orderedSkills = [...skills].sort((a, b) => Number(hit(b)) - Number(hit(a)));
  return [
    `RESEARCH SNAPSHOT · ${profile.name}`,
    target ? `Prepared for ${faculty ? `Professor ${faculty.name}, ` : ''}${target.program.name}, ${target.school.name} · ${brief.cycle}` : `Master version · ${brief.cycle}`,
    `QUESTION\n${settings.question.trim() ? sentence(settings.question) : question?.text ?? ''}`,
    question?.stakes && `WHY IT MATTERS\n${question.stakes}`,
    `WHAT I BRING\n${brief.stories.slice(0, 3).map(item => `• ${evidenceLine(item, 'Concise')}`).join('\n')}`,
    question?.approach && `A FIRST PROJECT I WOULD PROPOSE\n${question.approach}${faculty ? `\nConnection to your work: ${work ? `“${work.title}” (${work.year})` : brief.topic}.` : ''}`,
    orderedSkills.length ? `METHODS AND TOOLS\n${orderedSkills.slice(0, 12).join(' · ')}` : '',
    `LINKS\n${[profile.links?.portfolio, profile.links?.orcid, profile.links?.github].filter(Boolean).join('\n')}`,
  ].filter(Boolean).join('\n\n');
}

function bulletRelevance(bullet, fit, text) {
  const themes = bullet.themeIds?.length ? bullet.themeIds
    : Object.entries(themeAffinity(bullet.text).affinity).filter(([, value]) => value >= 0.3).map(([id]) => id);
  const words = new Set(text.toLowerCase().split(/\W+/).filter(word => word.length > 4));
  const shared = bullet.text.toLowerCase().split(/\W+/).filter(word => words.has(word)).length;
  return themes.reduce((sum, id) => sum + (fit.affinity[id] ?? 0), 0) * 2 + Math.min(shared, 5) * 0.4;
}

function cvDocument(brief, settings, profile) {
  const cv = profile.cv;
  const fit = brief.fit;
  const text = brief.target ? targetText(brief.target.faculty, brief.target.program, brief.works) : '';
  const interests = [...new Set([brief.positioning.label, ...fit.focusThemes.slice(0, 3).map(id => themeLabel(profile, id))])];
  const header = [profile.name, [settings.contact, profile.links?.portfolio, profile.links?.orcid, profile.links?.github].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
  const keep = settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 99 : 3;
  if (!cv) {
    const groups = new Map();
    for (const item of brief.evidence) groups.set(item.kind, [...(groups.get(item.kind) ?? []), item]);
    const order = settings.sections === 'Research first'
      ? ['Research', 'Publication', 'Working paper', 'Conference presentation', 'Experience', 'Project', 'Education', 'Teaching', 'Award']
      : ['Education', 'Research', 'Experience', 'Publication', 'Working paper', 'Conference presentation', 'Project', 'Teaching', 'Award'];
    const kinds = [...order.filter(kind => groups.has(kind)), ...[...groups.keys()].filter(kind => !order.includes(kind))];
    return [header, `RESEARCH INTERESTS\n${interests.join(' · ')}`,
      ...kinds.map(kind => `${kind.toUpperCase()}\n${groups.get(kind).map(item => `• ${item.title}${item.year ? ` (${item.year})` : ''}\n  ${sentence(item.details || item.summary)}`).join('\n')}`)].join('\n\n');
  }
  const rankBullets = bullets => bullets.map((bullet, index) => ({ ...(typeof bullet === 'string' ? { text: bullet } : bullet), index }))
    .map(bullet => ({ ...bullet, value: bulletRelevance(bullet, fit, text) }))
    .sort((a, b) => b.value - a.value || a.index - b.index).slice(0, keep).sort((a, b) => a.index - b.index);
  const sections = {
    education: cv.education?.length && `EDUCATION\n${cv.education.map(entry => [`${entry.degree}, ${entry.institution}${entry.dates ? ` · ${entry.dates}` : ''}`,
      ...(entry.details ?? []).map(detail => `  ${detail}`)].join('\n')).join('\n')}`,
    experience: cv.positions?.length && `RESEARCH AND PROFESSIONAL EXPERIENCE\n${cv.positions.map(position => [`${position.title}, ${position.org}${position.dates ? ` · ${position.dates}` : ''}`,
      ...rankBullets(position.bullets ?? []).map(bullet => `• ${bullet.text}`)].join('\n')).join('\n\n')}`,
    publications: cv.publications?.length && `PUBLICATIONS AND WORKING PAPERS\n${cv.publications.map(entry => `• ${entry.citation}${entry.status && !entry.citation.toLowerCase().includes(entry.status.toLowerCase()) ? ` [${entry.status}]` : ''}`).join('\n')}`,
    presentations: cv.presentations?.length && `PRESENTATIONS\n${cv.presentations.map(entry => `• ${entry.citation ?? entry}`).join('\n')}`,
    projects: cv.projects?.length && `SELECTED PROJECTS\n${rankBullets(cv.projects.map(project => ({ text: `${project.title}: ${project.summary}`, themeIds: project.themeIds })))
      .map(bullet => `• ${bullet.text}`).join('\n')}`,
    teaching: cv.teaching?.length && `TEACHING\n${cv.teaching.map(entry => `• ${entry.text ?? entry}`).join('\n')}`,
    awards: cv.awards?.length && `AWARDS AND HONORS\n${cv.awards.map(entry => `• ${entry.text ?? entry}`).join('\n')}`,
    service: cv.service?.length && `SERVICE AND LEADERSHIP\n${cv.service.map(entry => `• ${entry.text ?? entry}`).join('\n')}`,
    skills: cv.skills && `SKILLS\n${Object.entries(cv.skills).map(([category, items]) => {
      const lower = text.toLowerCase();
      const ordered = [...items].sort((a, b) => Number(lower.includes(b.toLowerCase())) - Number(lower.includes(a.toLowerCase())));
      return `${category}: ${ordered.join(', ')}`;
    }).join('\n')}`,
  };
  const order = settings.sections === 'Research first'
    ? ['experience', 'publications', 'presentations', 'education', 'projects', 'teaching', 'awards', 'service', 'skills']
    : ['education', 'experience', 'publications', 'presentations', 'projects', 'teaching', 'awards', 'service', 'skills'];
  return [header, `RESEARCH INTERESTS\n${interests.join(' · ')}`, ...order.map(key => sections[key])].filter(Boolean).join('\n\n');
}

const writers = { cv: cvDocument, sop, personal, research: researchStatement, essay, outreach, followup, onepager: onePager };

export const settingDefaults = {
  tone: 'Direct', depth: 'Balanced', prompt: '', question: '', motivation: '', priority: '', omit: [], sections: 'Education first',
  hook: 'auto', questionId: 'auto', positioning: '', followup: 'no-reply', peers: true, contact: '',
};

/** Generate one document for a target. Context may add peers, private insights, merged evidence and a reference date. */
export function tailorDocument({ profile, target, type, settings = {}, limit = 0, context = {} }) {
  const merged = { ...settingDefaults, ...settings };
  const brief = context.brief ?? buildBrief({ profile, target, settings: merged, context });
  const writer = writers[type] ?? sop;
  return writer(brief, merged, profile, limit);
}

export function draftContext(profile, target, settings, type, context = {}) {
  const brief = buildBrief({ profile, target, settings: { ...settingDefaults, ...settings }, context });
  const maximum = settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 5 : 3;
  return type === 'cv' ? brief.evidence : brief.evidence.slice(0, maximum);
}

export function compileDraft(profile, target, type, settings, limit, context = {}) {
  return tailorDocument({ profile, target, type, settings, limit, context });
}
