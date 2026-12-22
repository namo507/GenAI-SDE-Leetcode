// The vocabulary that connects one piece of the applicant's work to one professor's research.
// Themes (six, in profile.json) say what the applicant cares about. Concepts are finer: they
// are the things a faculty page or a paper is actually about, so a match can be explained in
// words instead of a score.
//
// weight: how much a shared concept means. Everyone in these departments writes "machine
// learning", so it says little; "item nonresponse" or "measurement invariance" says a lot.
// learn: what the applicant would honestly still need to be taught. Drafts pair "what I bring"
// with "what I would need", which is what advisers read for.
//
// Terms use lexicon.termPattern: case-insensitive, whole words, a trailing * matches any
// ending, and a space also matches a hyphen or nothing ("mixed effects" finds "mixed-effects").
// A hyphen in a term is literal, and nothing else is a wildcard.

export const concepts = [
  {
    id: 'missing-data', label: 'Missing data and imputation', weight: 1.6,
    phrase: 'handling the values a study never managed to collect',
    terms: ['missing data', 'missingness', 'imputation', 'multiple imputation', 'item nonresponse', 'nonresponse', 'non response', 'incomplete data', 'chained equations'],
    learn: 'the theory behind proper imputation, beyond applying it correctly',
  },
  {
    id: 'survey-sampling', label: 'Sample design', weight: 1.5,
    phrase: 'who gets selected into a study and with what probability',
    terms: ['survey sampling', 'sampling design', 'sample design', 'probability sample*', 'survey weight*', 'stratified sampling', 'cluster sampling', 'design effect*', 'coverage error', 'sampling frame*', 'complex sample*', 'nonprobability', 'non probability', 'area probability', 'multistage'],
    learn: 'adaptive and responsive designs, which I have read about but never fielded',
  },
  {
    id: 'small-area', label: 'Small area estimation', weight: 1.5,
    phrase: 'estimating something for places too small for the sample to measure directly',
    terms: ['small area*', 'model based estimat*', 'area level model*', 'fay herriot', 'synthetic estimat*', 'borrowing strength'],
    learn: 'the hierarchical estimators themselves, since my spatial work stopped at stratified models',
  },
  {
    id: 'data-integration', label: 'Combining data sources', weight: 1.4,
    phrase: 'joining surveys with records, sensors or web data without hiding the seams',
    terms: ['data integration', 'data fusion', 'record linkage', 'linkage', 'administrative data', 'administrative record*', 'organic data', 'found data', 'auxiliary data', 'harmoniz*', 'harmonis*', 'blended data', 'combining data', 'multiple data sources'],
    learn: 'formal transfer and calibration estimators for nonprobability sources',
  },
  {
    id: 'survey-measurement', label: 'Survey measurement and questionnaires', weight: 1.4,
    phrase: 'whether a question measures what it claims to',
    terms: ['measurement error', 'total survey error', 'questionnaire*', 'question wording', 'instrument design', 'respondent burden', 'response quality', 'survey measurement', 'cognitive interview*', 'mode effect*', 'interviewer effect*', 'survey methodology', 'survey design'],
    learn: 'cognitive testing and the psychology behind why a question fails',
  },
  {
    id: 'psychometrics', label: 'Psychometrics and latent variables', weight: 1.3,
    phrase: 'measuring something you cannot observe directly, like a trait or an attitude',
    terms: ['psychometric*', 'item response', 'irt', 'factor analysis', 'latent variable*', 'latent class*', 'measurement invariance', 'structural equation*', 'scale development', 'construct validity'],
    learn: 'item response theory properly, which my coursework only touched',
  },
  {
    id: 'llm-measurement', label: 'Language models as measurement instruments', weight: 1.6,
    phrase: 'using a model to score or label data, and asking what its errors do to the estimate',
    terms: ['llm annotation', 'llms as annotators', 'annotator*', 'automated coding', 'synthetic respondent*', 'silicon sample*', 'simulated respondent*', 'model based measure*', 'zero shot', 'few shot', 'in context learning', 'machine annotation', 'predicted variable*', 'prediction powered'],
    learn: 'the statistical theory for inference from predicted variables',
  },
  {
    id: 'llm-evaluation', label: 'Evaluating language models', weight: 1.2,
    phrase: 'testing whether a model is right, and where it stops being right',
    terms: ['model evaluation', 'llm evaluation', 'real world evaluation', 'benchmark*', 'llm*', 'large language model*', 'language model*', 'foundation model*', 'prompting', 'prompt engineering', 'prompt sensitivity', 'hallucination*', 'generative ai', 'gpt', 'instruction tuning'],
    learn: 'how to design evaluations that say something about a population, not just a test set',
  },
  {
    id: 'nlp', label: 'Text as data', weight: 1.1,
    phrase: 'turning writing into something you can count',
    terms: ['natural language processing', 'nlp', 'text as data', 'text analysis', 'text mining', 'text classification', 'topic model*', 'embedding*', 'sentiment', 'stance', 'computational linguistics', 'word2vec', 'transformer*', 'bert', 'distilbert'],
    learn: 'modern representation learning beyond the applied end I have worked at',
  },
  {
    id: 'social-media', label: 'Social media and web data', weight: 1.2,
    phrase: 'studying people through what they post rather than what they answer',
    terms: ['social media', 'reddit', 'subreddit*', 'twitter', 'online platform*', 'online communit*', 'digital trace*', 'web data', 'user generated', 'online behavior', 'online behaviour', 'platform data'],
    learn: 'the platform and sampling literature on what these traces represent',
  },
  {
    id: 'public-opinion', label: 'Public opinion', weight: 1.3,
    phrase: 'what populations think, and how we claim to know it',
    terms: ['public opinion', 'polling', 'political', 'attitudes', 'polariz*', 'polaris*', 'misinformation', 'election*', 'voting', 'civic', 'opinion research'],
    learn: 'political behavior theory, which I come to from the measurement side',
  },
  {
    id: 'clinical-nlp', label: 'Clinical text and records', weight: 1.4,
    phrase: 'pulling usable data out of what clinicians write down',
    terms: ['electronic health record*', 'ehr', 'ehrs', 'clinical note*', 'clinical text', 'clinical nlp', 'medical record*', 'icd', 'phenotyp*', 'clinical documentation', 'biomedical nlp', 'biomedical natural language', 'patient record*'],
    learn: 'clinical vocabularies and phenotyping, which I have not worked with',
  },
  {
    id: 'clinical-prediction', label: 'Clinical risk prediction', weight: 1.3,
    phrase: 'models that try to say who is at risk and when',
    terms: ['risk prediction', 'risk stratification', 'risk model*', 'prognost*', 'clinical prediction', 'early detection', 'screening', 'diagnosis', 'diagnostic accuracy', 'auroc', 'auprc', 'decision curve'],
    learn: 'prediction model validation standards such as TRIPOD, in depth',
  },
  {
    id: 'fairness', label: 'Fairness and subgroup performance', weight: 1.3,
    phrase: 'whether a model works for the people it is least likely to have seen',
    terms: ['fairness', 'algorithmic bias', 'algorithmic fairness', 'equit*', 'disparit*', 'disparate impact', 'subgroup*', 'underserved', 'marginalized', 'marginalised', 'bias audit*'],
    learn: 'the normative side of fairness, which I have so far treated as a measurement question',
  },
  {
    id: 'privacy', label: 'Privacy and confidentiality', weight: 1.5,
    phrase: 'releasing data without releasing people',
    terms: ['privacy', 'confidential*', 'disclosure', 'disclosure risk', 'differential privacy', 'synthetic data', 'de identif*', 'anonymiz*', 'anonymis*', 'statistical disclosure control', 'data protection', 're identification'],
    learn: 'formal privacy proofs rather than the applied use of the methods',
  },
  {
    id: 'causal', label: 'Causal inference', weight: 1.3,
    phrase: 'telling what caused something from what merely came with it',
    terms: ['causal*', 'causal inference', 'treatment effect*', 'counterfactual*', 'potential outcome*', 'propensity score*', 'instrumental variable*', 'difference in difference*', 'regression discontinuity', 'mediation', 'confound*'],
    learn: 'semiparametric and causal machine learning methods, at the level of doing them',
  },
  {
    id: 'multilevel', label: 'Multilevel and hierarchical models', weight: 1.2,
    phrase: 'separating what belongs to a person from what belongs to their group',
    terms: ['multilevel', 'multi level', 'hierarchical model*', 'mixed effects', 'random effects', 'cross classified', 'nested data', 'clustered data', 'variance component*', 'icc', 'intraclass correlation*'],
    learn: 'Bayesian hierarchical modeling, which I have only read about',
  },
  {
    id: 'longitudinal', label: 'Longitudinal and panel data', weight: 1.3,
    phrase: 'following the same people over time and keeping the measures comparable',
    terms: ['longitudinal', 'panel stud*', 'panel data', 'panel survey*', 'repeated measures', 'growth curve*', 'trajector*', 'attrition', 'cohort stud*', 'birth cohort*', 'survival analysis', 'event history', 'continuous time markov'],
    learn: 'survival and event-history methods, which my work has not needed yet',
  },
  {
    id: 'wearables', label: 'Sensors and wearables', weight: 1.4,
    phrase: 'measuring bodies and behavior with devices instead of questions',
    terms: ['wearable*', 'sensor*', 'accelerometer*', 'actigraph*', 'physiolog*', 'ecg', 'electrocardiogra*', 'heart rate', 'heart rate variability', 'biosignal*', 'passive sensing', 'mobile sensing', 'ecological momentary', 'mobile health', 'mhealth'],
    learn: 'signal processing at a deeper level than the pipelines I have built',
  },
  {
    id: 'child-development', label: 'Child and infant development', weight: 1.5,
    phrase: 'how children change early, and what we can measure about it',
    terms: ['child development', 'infant*', 'toddler*', 'pediatric*', 'paediatric*', 'developmental', 'autism', 'neurodevelopment*', 'early childhood', 'parent child', 'caregiver*', 'social development'],
    learn: 'developmental theory, which my collaborators supply and I do not yet have',
  },
  {
    id: 'mental-health', label: 'Mental health', weight: 1.3,
    phrase: 'measuring states that people report rather than show',
    terms: ['mental health', 'psychiatr*', 'depression', 'anxiety', 'wellbeing', 'well being', 'suicid*', 'psychopatholog*', 'behavioral health', 'behavioural health', 'substance use', 'emotion regulation'],
    learn: 'clinical assessment, which I have only seen through instruments and data',
  },
  {
    id: 'human-ai', label: 'How people work with models', weight: 1.2,
    phrase: 'what happens when a person has to use, trust or check a model',
    terms: ['human ai', 'human in the loop', 'human centered', 'human centred', 'trust in ai', 'reliance', 'overreliance', 'over reliance', 'decision support', 'ai assistance', 'ai assisted', 'clinician ai'],
    learn: 'experimental methods for studying people using tools, not just the tools',
  },
  {
    id: 'hci', label: 'Human-computer interaction', weight: 1.2,
    phrase: 'designing and studying the things people have to click',
    terms: ['human computer interaction', 'hci', 'cscw', 'user stud*', 'usability', 'user experience', 'user interface*', 'interaction design', 'interactive system*', 'participatory design', 'qualitative', 'ethnograph*', 'accessibility'],
    learn: 'qualitative and design research methods, which I have never been trained in',
  },
  {
    id: 'data-quality', label: 'Data quality', weight: 1.3,
    phrase: 'checking data before anyone draws a conclusion from it',
    terms: ['data quality', 'quality assurance', 'quality control', 'quality check*', 'data validation', 'schema validation', 'data cleaning', 'data audit*', 'audit log*', 'fraud detection', 'completeness', 'consistency check*', 'data error*'],
    learn: 'error frameworks for data that was never designed, beyond total survey error',
  },
  {
    id: 'metadata', label: 'Metadata and documentation', weight: 1.4,
    phrase: 'the record of how data came to be, kept as data',
    terms: ['metadata', 'provenance', 'documentation', 'codebook*', 'data dictionar*', 'ddi', 'data catalog*', 'catalog*', 'curation', 'findability', 'fair data', 'fair principles', 'ontolog*', 'knowledge graph*', 'schema*'],
    learn: 'the metadata standards behind DDI and similar schemas',
  },
  {
    id: 'data-systems', label: 'Research data systems', weight: 1.1,
    phrase: 'the plumbing that research runs on',
    terms: ['data pipeline*', 'data infrastructure', 'research infrastructure', 'research software', 'scientific software', 'cyberinfrastructure', 'workflow*', 'data management', 'data engineering', 'data platform*', 'database*', 'information system*', 'redcap', 'etl'],
    learn: 'how to study infrastructure as a research object, not only build it',
  },
  {
    id: 'reproducibility', label: 'Reproducibility and open science', weight: 1.3,
    phrase: 'whether someone else can get your result again',
    terms: ['reproducib*', 'replicat*', 'open science', 'open data', 'open source', 'preregistration', 'pre registration', 'transparen*', 'research integrity', 'version control', 'code sharing', 'data sharing'],
    learn: 'meta-science methods for measuring whether any of it works',
  },
  {
    id: 'visualization', label: 'Visualization and dashboards', weight: 1.0,
    phrase: 'showing a result so that the person reading it can question it',
    terms: ['visualization', 'visualisation', 'visual analytics', 'information visualization', 'uncertainty visualization', 'dashboard*', 'charts', 'graphical display*', 'data display', 'communication of uncertainty', 'infographic*'],
    learn: 'perceptual research on what people actually read off a chart',
  },
  {
    id: 'forecasting', label: 'Forecasting', weight: 1.1,
    phrase: 'saying what a series will do next and being honest about the range',
    terms: ['forecast*', 'time series', 'arima', 'sarima', 'prophet', 'nowcast*', 'temporal model*', 'seasonal*'],
    learn: 'state-space and hierarchical forecasting, which I have not used',
  },
  {
    id: 'uncertainty', label: 'Uncertainty quantification', weight: 1.4,
    phrase: 'reporting how wrong a number could be, not just the number',
    terms: ['uncertainty', 'uncertainty quantification', 'confidence interval*', 'credible interval*', 'interval coverage', 'coverage probabilit*', 'conformal', 'prediction interval*', 'bootstrap*', 'calibration', 'variance estimation', 'standard error*'],
    learn: 'conformal prediction theory, past the one application I have run',
  },
  {
    id: 'bayesian', label: 'Bayesian methods', weight: 1.2,
    phrase: 'carrying what you already believed into the estimate, explicitly',
    terms: ['bayesian', 'posterior', 'prior distribution*', 'mcmc', 'markov chain monte carlo', 'hierarchical bayes', 'gibbs sampl*', 'variational inference', 'probabilistic programming'],
    learn: 'Bayesian computation, which is the clearest gap in my training',
  },
  {
    id: 'interpretability', label: 'Interpretability', weight: 1.1,
    phrase: 'being able to say why a model produced an answer',
    terms: ['interpretab*', 'explainab*', 'explainable ai', 'xai', 'feature importance', 'shap', 'lime', 'saliency', 'prototype based', 'transparent model*', 'post hoc explanation*', 'model explanation*'],
    learn: 'what counts as a faithful explanation, which my undergraduate reading left open',
  },
  {
    id: 'robustness', label: 'Robustness and distribution shift', weight: 1.2,
    phrase: 'whether something still works when the data changes',
    terms: ['robustness', 'distribution shift', 'dataset shift', 'domain shift', 'generalization', 'generalisation', 'out of distribution', 'domain adaptation', 'drift', 'transportability', 'external validity', 'transfer learning'],
    learn: 'the theory of transportability between populations',
  },
  {
    id: 'active-learning', label: 'Active learning and annotation cost', weight: 1.2,
    phrase: 'choosing what to label when labeling is the expensive part',
    terms: ['active learning', 'annotation', 'annotation cost*', 'human annotation', 'data labeling', 'labeling cost*', 'label efficien*', 'labeling efficien*', 'crowdsourc*', 'weak supervision', 'query strateg*', 'uncertainty sampling'],
    learn: 'how annotation design connects to measurement error, which my coursework did not cover',
  },
  {
    id: 'computer-vision', label: 'Computer vision', weight: 1.0,
    phrase: 'getting a computer to read images',
    terms: ['computer vision', 'imaging', 'image classification', 'image analysis', 'image segmentation', 'medical image*', 'medical imaging', 'cnn', 'cnns', 'convolutional', 'object detection', 'visual recognition', 'resnet', 'vision language', 'vision model*'],
    learn: 'modern vision architectures, since my image work dates from 2023',
  },
  {
    id: 'spatial', label: 'Spatial and geographic analysis', weight: 1.3,
    phrase: 'where something happens, and whether place explains it',
    terms: ['spatial', 'geospatial', 'geographic', 'census tract*', 'neighborhood*', 'neighbourhood*', 'gis', 'spatial autocorrelation', 'moran', 'rural urban', 'urbanicity', 'place based', 'area level'],
    learn: 'spatial statistics as a field, beyond the diagnostics I have run',
  },
  {
    id: 'health-disparities', label: 'Health disparities', weight: 1.4,
    phrase: 'who gets worse outcomes, and whether the data can even see them',
    terms: ['disparit*', 'health equit*', 'health inequalit*', 'inequalit*', 'social determinant*', 'structural determinant*', 'structural racism', 'access to care', 'underserved', 'rural health', 'minority health', 'vulnerable population*', 'safety net', 'digital divide', 'broadband access'],
    learn: 'the theory of structural determinants, which I have read only as a user of the data',
  },
  {
    id: 'epidemiology', label: 'Epidemiology', weight: 1.3,
    phrase: 'counting disease in populations',
    terms: ['epidemiolog*', 'incidence', 'prevalence', 'outbreak*', 'surveillance', 'public health', 'covid*', 'pandemic', 'infectious', 'population health', 'mortality', 'morbidity'],
    learn: 'epidemiologic study design as its own discipline',
  },
  {
    id: 'environment', label: 'Environment and exposure', weight: 1.2,
    phrase: 'measuring what people breathe, drink and live next to',
    terms: ['environmental', 'air pollution', 'air quality', 'exposure assessment', 'environmental exposure*', 'particulate*', 'climate', 'emission*', 'pollutant*', 'sustainab*', 'phenolog*', 'remote sensing', 'weather', 'land use', 'land cover', 'forest cover', 'deforestation', 'conservation'],
    learn: 'exposure assessment models, which I used once as an undergraduate',
  },
  {
    id: 'transport', label: 'Transport and mobility', weight: 1.1,
    phrase: 'how people get around, and who cannot',
    terms: ['transportation', 'transit', 'public transport*', 'human mobility', 'mobility data', 'mobility pattern*', 'urban mobility', 'travel behavior', 'travel behaviour', 'commut*', 'ridership', 'road traffic', 'traffic safety', 'accessibility to services', 'vehicle*', 'bus route*'],
    learn: 'travel demand modeling, which I have only met through survey design',
  },
  {
    id: 'networks', label: 'Networks', weight: 1.1,
    phrase: 'who is connected to whom, and what that does',
    terms: ['network analysis', 'network science', 'network data', 'social network*', 'graph neural network*', 'contagion', 'centrality', 'community detection', 'peer effect*', 'information diffusion'],
    learn: 'network statistics, which I have not studied',
  },
  {
    id: 'labor', label: 'Work, labor and organizations', weight: 1.1,
    phrase: 'measuring people at work',
    terms: ['labor', 'labour', 'employment', 'workforce', 'organizational', 'organisational', 'human resource*', 'people analytics', 'turnover', 'wage*', 'supply chain*', 'operations management', 'future of work', 'gig economy'],
    learn: 'labor economics, which my supply-chain work only brushed',
  },
  {
    id: 'decision-models', label: 'Decision and preference models', weight: 1.1,
    phrase: 'turning what people prefer into something rankable',
    terms: ['decision analysis', 'decision model*', 'multi criteria', 'ahp', 'analytic hierarchy', 'preference elicitation', 'stated preference*', 'discrete choice', 'conjoint', 'elicitation', 'expert judgment*', 'expert elicitation', 'operations research'],
    learn: 'choice modeling with real behavioral data, not expert panels',
  },
  {
    id: 'experiments', label: 'Experiments and trials', weight: 1.2,
    phrase: 'deliberately changing one thing to see what moves',
    terms: ['randomized', 'randomised', 'randomized trial*', 'clinical trial*', 'rct', 'rcts', 'factorial', 'a/b test*', 'survey experiment*', 'field experiment*', 'experimental design', 'design of experiments', 'anova', 'intervention stud*', 'behavioral intervention*', 'intervention design'],
    learn: 'adaptive and sequential trial designs',
  },
  {
    id: 'education', label: 'Education and learning', weight: 1.1,
    phrase: 'how people learn, and how we measure whether they did',
    terms: ['education*', 'learning analytics', 'learning outcome*', 'curriculum', 'classroom*', 'pedagog*', 'instructional', 'literacy', 'educational assessment', 'teaching and learning', 'stem education'],
    learn: 'learning science, beyond my teaching assistance',
  },
  {
    id: 'multilingual', label: 'Language access and multilingual data', weight: 1.3,
    phrase: 'whether a study works in the languages its people actually speak',
    terms: ['multilingual', 'translation', 'cross cultural', 'cross national', 'language access', 'low resource language*', 'localization', 'localisation', 'bilingual', 'immigrant*', 'hard to reach', 'non english', 'limited english'],
    learn: 'translation and adaptation methodology for instruments',
  },
  {
    id: 'multimodal', label: 'Multimodal data', weight: 1.3,
    phrase: 'putting video, signal, text and survey answers on the same timeline',
    terms: ['multimodal', 'multi modal', 'modalities', 'fusion of modalities', 'audio', 'speech', 'video analysis', 'video data', 'behavioral coding', 'behavioural coding', 'synchronization', 'synchronisation', 'time aligned'],
    learn: 'representation learning across modalities',
  },
  {
    id: 'ai-governance', label: 'AI governance and policy', weight: 1.2,
    phrase: 'the rules about what models may be used for',
    terms: ['ai governance', 'governance', 'ai policy', 'ai regulation', 'technology policy', 'tech policy', 'policy analysis', 'regulatory compliance', 'accountab*', 'algorithmic audit*', 'auditing algorithm*', 'ethics', 'ai ethics', 'oversight', 'responsible ai'],
    learn: 'policy analysis as a method, which I have never done formally',
  },
];

export const conceptById = new Map(concepts.map(concept => [concept.id, concept]));
export const conceptLabel = id => conceptById.get(id)?.label ?? id;
export const conceptPhrase = id => conceptById.get(id)?.phrase ?? conceptLabel(id);
export const conceptLearn = id => conceptById.get(id)?.learn ?? '';
// The label as it reads mid-sentence: "missing data and imputation", but "Bayesian methods" and "AI governance".
export function conceptTopic(id) {
  const label = conceptLabel(id);
  return /^(AI|Bayesian)\b/.test(label) ? label : label[0].toLowerCase() + label.slice(1);
}
export const conceptIds = concepts.map(concept => concept.id);

// Concepts a department usually cares about when no individual professor is named.
export const familyConcepts = {
  'Survey Methodology': ['survey-sampling', 'survey-measurement', 'missing-data', 'data-integration', 'public-opinion', 'llm-measurement'],
  Statistics: ['causal', 'uncertainty', 'missing-data', 'multilevel', 'bayesian', 'survey-sampling'],
  Biostatistics: ['longitudinal', 'causal', 'missing-data', 'clinical-prediction', 'uncertainty', 'multilevel'],
  'Public Health & Epidemiology': ['epidemiology', 'health-disparities', 'spatial', 'survey-sampling', 'environment', 'causal'],
  'Data Science': ['llm-evaluation', 'data-quality', 'uncertainty', 'causal', 'data-systems', 'robustness'],
  'Computational Social Science': ['social-media', 'public-opinion', 'nlp', 'llm-measurement', 'survey-measurement', 'networks'],
  'Information Science': ['metadata', 'data-systems', 'reproducibility', 'privacy', 'hci', 'human-ai'],
  'Information Systems': ['data-systems', 'ai-governance', 'labor', 'human-ai', 'privacy', 'decision-models'],
  'Computer Science': ['llm-evaluation', 'nlp', 'fairness', 'robustness', 'privacy', 'human-ai'],
  'Health & Biomedical Informatics': ['clinical-nlp', 'clinical-prediction', 'metadata', 'longitudinal', 'privacy', 'data-systems'],
  'Human-Computer Interaction': ['hci', 'human-ai', 'visualization', 'wearables', 'mental-health', 'fairness'],
  'Quantitative Psychology & Education': ['psychometrics', 'longitudinal', 'multilevel', 'child-development', 'education', 'missing-data'],
  'Engineering & Operations': ['decision-models', 'forecasting', 'data-systems', 'labor', 'environment', 'experiments'],
};
