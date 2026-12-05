// Vocabulary that connects faculty and program text to the candidate's research themes.
// Terms ending in * match any suffix (impute* → imputation, imputing). Multi-word terms weigh more.

export const themeLexicon = {
  survey: [
    'survey*', 'questionnaire*', 'nonresponse', 'non-response', 'item nonresponse', 'missing data', 'missingness',
    'imputation', 'multiple imputation', 'measurement error', 'total survey error', 'sampling', 'sample design',
    'survey weight*', 'weighting', 'respondent*', 'response quality', 'data quality', 'panel stud*', 'panel data',
    'census', 'psychometric*', 'measurement invariance', 'item response', 'instrument design', 'questionnaire design',
    'polling', 'official statistics', 'administrative data', 'record linkage', 'measurement',
  ],
  causal: [
    'causal*', 'causal inference', 'treatment effect*', 'counterfactual*', 'experimental design', 'randomized',
    'quasi-experiment*', 'observational stud*', 'propensity score*', 'instrumental variable*',
    'difference-in-difference*', 'econometric*', 'bayesian', 'hierarchical model*', 'multilevel', 'mixed-effects',
    'spatial statistic*', 'spatial epidemiolog*', 'geospatial', 'statistical inference', 'uncertainty quantification',
    'equivalence test*', 'effect size*', 'longitudinal data', 'time series', 'statistical method*', 'biostatistic*',
  ],
  health: [
    'health', 'public health', 'clinical', 'biomedical', 'medicine', 'medical', 'patient*', 'electronic health record*',
    'ehr', 'epidemiolog*', 'mental health', 'psychiatr*', 'autism', 'developmental', 'child development', 'children',
    'infant*', 'pediatric*', 'neurodevelopment*', 'wearable*', 'biosignal*', 'physiolog*', 'digital health', 'mhealth',
    'health informatics', 'biomedical informatics', 'clinical informatics', 'precision medicine', 'health disparit*',
    'population health', 'behavioral health', 'caregiver*', 'screening', 'healthcare', 'disease*',
  ],
  'responsible-ai': [
    'fairness', 'fair machine learning', 'algorithmic bias', 'trustworthy', 'responsible ai', 'robust*',
    'distribution shift', 'generaliz*', 'model evaluation', 'evaluation', 'benchmark*', 'interpretab*', 'explainab*',
    'uncertainty', 'calibration', 'privacy', 'differential privacy', 'synthetic data', 'large language model*', 'llm*',
    'language model*', 'foundation model*', 'ai evaluation', 'human-ai', 'accountab*', 'audit*', 'ai safety',
    'subgroup*', 'transparen*', 'reliab*',
  ],
  social: [
    'social science*', 'computational social science', 'social data', 'social media', 'public opinion', 'political',
    'polariz*', 'misinformation', 'text as data', 'natural language processing', 'nlp', 'sentiment', 'social network*',
    'sociolog*', 'demograph*', 'inequalit*', 'public policy', 'civic', 'communication', 'online behavior',
    'human behavior', 'crowdsourc*', 'societ*', 'social computing', 'computational linguistics',
  ],
  'data-systems': [
    'data management', 'metadata', 'harmoniz*', 'data integration', 'interoperab*', 'reproducib*', 'open science',
    'data pipeline*', 'pipeline*', 'workflow*', 'provenance', 'data curation', 'data infrastructure', 'research software',
    'data stewardship', 'fair data', 'database*', 'information system*', 'knowledge graph*', 'ontolog*',
    'data governance', 'data sharing', 'scientific data', 'research data', 'visual analytics', 'visualization',
    'dashboard*', 'human-computer interaction', 'hci', 'cscw', 'human-centered', 'data systems', 'data science tools',
  ],
};

// Methods the candidate can point to in his record, used for the methods-alignment dimension.
export const candidateMethods = [
  'machine learning', 'deep learning', 'transformer*', 'neural network*', 'natural language processing', 'nlp',
  'language model*', 'llm*', 'in-context learning', 'imputation', 'missing data', 'multilevel', 'hierarchical model*',
  'survey methodology', 'sampling', 'sample design', 'longitudinal', 'clustering', 'cluster analysis', 'factor analysis',
  'geospatial', 'spatial', 'simulation*', 'bootstrap', 'evaluation', 'visualization', 'privacy', 'synthetic data',
  'differential privacy', 'measurement', 'reproducib*', 'data integration', 'harmoniz*', 'metadata', 'sentiment',
  'text analysis', 'statistical learning', 'experimental design', 'causal inference', 'equivalence test*',
];

// Neighboring methods that would extend his training rather than repeat it.
export const complementaryMethods = [
  'causal machine learning', 'bayesian', 'statistical theory', 'learning theory', 'optimization', 'high-dimensional',
  'semiparametric', 'graphical model*', 'reinforcement learning', 'mechanism design', 'human-centered design',
  'qualitative', 'mixed methods', 'ethnograph*', 'federated learning', 'computer vision', 'speech', 'genomic*',
  'functional data', 'survival analysis', 'network analysis', 'econometric*', 'psychometric*', 'item response',
];

export const domainTerms = [
  'developmental', 'child*', 'infant*', 'autism', 'family', 'families', 'caregiver*', 'clinical', 'health',
  'public health', 'social', 'survey*', 'census', 'education*', 'community', 'communities', 'population*',
  'behavio*', 'mental health', 'policy', 'equity', 'inequalit*', 'rural',
];

export const families = [
  'Survey Methodology', 'Data Science', 'Statistics', 'Biostatistics', 'Computational Social Science',
  'Information Science', 'Health & Biomedical Informatics', 'Public Health & Epidemiology', 'Computer Science',
  'Human-Computer Interaction', 'Quantitative Psychology & Education', 'Information Systems', 'Engineering & Operations',
];

// How well each kind of doctoral environment suits the stated profile (0-5).
export const familyEnvironment = {
  'Survey Methodology': 5, 'Data Science': 4.5, 'Computational Social Science': 4.5, Statistics: 4, Biostatistics: 4,
  'Information Science': 4, 'Health & Biomedical Informatics': 4, 'Public Health & Epidemiology': 3.5,
  'Computer Science': 3.5, 'Human-Computer Interaction': 3.5, 'Quantitative Psychology & Education': 3.5,
  'Information Systems': 3, 'Engineering & Operations': 2.5,
};

// What each environment adds to his training, for the "complementary training" sentences.
export const familyTraining = {
  'Survey Methodology': 'formal training in data collection methodology, total survey error, and inference from complex samples',
  'Data Science': 'the statistical and computational depth to build new methods rather than only apply existing ones',
  'Computational Social Science': 'social theory paired with computational methods for measuring human behavior at scale',
  Statistics: 'grounding in statistical theory, so that the methods I propose come with guarantees as well as results',
  Biostatistics: 'rigorous biostatistical methods for longitudinal, clustered, and clinical data',
  'Information Science': 'sociotechnical research methods for studying how people actually create and use data',
  'Health & Biomedical Informatics': 'training in clinical informatics, health data standards, and methods for real-world clinical data',
  'Public Health & Epidemiology': 'epidemiologic design and population health methods',
  'Computer Science': 'research training in machine learning, from theory to systems, well beyond applied work',
  'Human-Computer Interaction': 'human-centered design and evaluation methods for the tools researchers depend on',
  'Quantitative Psychology & Education': 'psychometrics, latent variable modeling, and developmental methodology',
  'Information Systems': 'information systems research on how organizations govern and use data',
  'Engineering & Operations': 'systems modeling and decision science',
};

export function familyFor(program) {
  if (program?.family && families.includes(program.family)) return program.family;
  const text = `${program?.field ?? ''} ${program?.department ?? ''} ${program?.name ?? ''}`.toLowerCase();
  const rules = [
    [/survey/, 'Survey Methodology'],
    [/biostat/, 'Biostatistics'],
    [/biomedical informatics|health informatics|clinical informatics|bioinformatics|biomedical data|health data science|informatics.*health/, 'Health & Biomedical Informatics'],
    [/epidemiolog|public health|population health|community health/, 'Public Health & Epidemiology'],
    [/human-computer|hci|human-centered|human centered|interactive computing|human computer/, 'Human-Computer Interaction'],
    [/social data|computational social|societal|sociolog|social science|policy/, 'Computational Social Science'],
    [/information systems|information management|mis\b|operations and information|technology and operations/, 'Information Systems'],
    [/information|ischool|informatics|library/, 'Information Science'],
    [/psycholog|education|learning sciences|psychometric|human development/, 'Quantitative Psychology & Education'],
    [/statistic/, 'Statistics'],
    [/data science|data sciences|computational and data|cmse|computational modeling/, 'Data Science'],
    [/computer|eecs|cse|computing|machine learning|cis\b/, 'Computer Science'],
    [/engineering|operations|systems/, 'Engineering & Operations'],
  ];
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'Data Science';
}

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(term) {
  const stem = term.endsWith('*');
  const body = escape(stem ? term.slice(0, -1) : term).replace(/\\-|\s+/g, '[\\s-]?');
  return new RegExp(`\\b${body}${stem ? '[a-z]*' : '\\b'}`, 'gi');
}

const compiled = new Map();
export function termPattern(term) {
  if (!compiled.has(term)) compiled.set(term, compile(term));
  const pattern = compiled.get(term);
  pattern.lastIndex = 0;
  return pattern;
}

export function findTerms(text, terms) {
  const found = new Map();
  if (!text) return found;
  for (const term of terms) {
    const matches = text.match(termPattern(term));
    if (matches?.length) found.set(term, matches.length);
  }
  return found;
}

const stopwords = new Set(('a about above after again against all also am an and any are as at be because been before being below between both '
  + 'but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into '
  + 'is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such '
  + 'than that the their theirs them then there these they this those through to too under until up very was we were what when where which '
  + 'while who whom why will with would you your yours research work works working study studies using use used new including include '
  + 'professor phd student students lab group university department school interests interest areas area focus focuses approach '
  + 'approaches develop developing development based towards toward across within well one two three data science sciences '
  + 'model models method methods analysis information system systems learning machine scientist scientists project projects').split(' '));

export function contentWords(text) {
  return new Set((text ?? '').toLowerCase().normalize('NFKC').replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/)
    .map(word => word.replace(/^-+|-+$/g, ''))
    .filter(word => word.length > 3 && !stopwords.has(word))
    .map(word => word.replace(/(?:ies)$/, 'y').replace(/(?:es|s)$/, '')));
}
