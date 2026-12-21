// Short entries drawn from CV_NS and the workspace Evidence Library. Keys also
// connect the CV to reviewed faculty bridges in faculty.json.
export const sectionNames = {
  education: 'Education', publications: 'Publications', working: 'Working papers',
  presentations: 'Conference presentations', research: 'Research experience',
  projects: 'Selected research projects', teaching: 'Teaching',
  awards: 'Fellowships and honors', skills: 'Methods and tools',
  experience: 'Additional professional experience', service: 'Leadership and service',
};

const projectIds = [
  'psid-question-selection', 'detroit-sampling', 'cttransit-rfp', 'reddit-stance-classification',
  'football-multilevel', 'gmu-cherry-blossom', 'epl-forecasting', 'office-doc-redactor',
  'bits-air-pollution-thesis', 'bits-lexnet', 'bits-road-distress-cnn',
];

// Extra measurements in the reference are kept with the methods and populations they describe.
const projectDetails = {
  'football-multilevel': 'Fit cross-classified multilevel models to 7,023 player-season observations from 2,159 players to separate player, club and league variation.',
  'bits-air-pollution-thesis': 'Collected 26 ambient air samples over 766 hours in Pilani. Compared machine learning forecasts with a Gaussian plume model under four emission-reduction scenarios.',
  'bits-road-distress-cnn': 'Trained multilabel ResNet classifiers on 42,520 road images across five distress categories. Obtained an F1 score of 88.19% on an 80/20 split.',
  'bits-lexnet': 'Developed a lightweight CNN with prototype explanations for traffic classification across 1.5 million network flows and 200 application classes.',
};

const additionalProjects = [
  ['western-ghats', 'Western Ghats conservation policy (course project, 2023)', ['social', 'health'],
    'Compared zoning and governance proposals in the Gadgil and Kasturirangan reports across six states and 44 districts.'],
  ['forest-cover', 'Active learning for forest cover classification (course project, 2022)', ['responsible-ai', 'causal'],
    'Compared five active learning strategies on 581,012 observations. Entropy sampling achieved 85% accuracy across seven cover types.'],
  ['plagiarism', 'Text and image plagiarism detection (course project, 2022)', ['data-systems', 'responsible-ai'],
    'Combined Winnowing fingerprints for text and code with average hashing for images. Implemented template filtering to reduce false positives.'],
  ['solar', 'Solar energy forecasting (course project, 2022)', ['causal'],
    'Compared time series models for solar radiation. A seasonal ARIMA model achieved 5.93% mean absolute percentage error on 781 weekly observations.'],
  ['acoustics', 'Voice classification using acoustic features (independent project, 2022)', ['responsible-ai'],
    'Compared five classifiers on 3,168 voice samples with 20 acoustic features. A random forest achieved 98.3% test accuracy.'],
];

export function cvRecord(profile) {
  const { cv } = profile;
  const evidence = new Map(profile.evidence.map(item => [item.id, item]));
  const entries = [];
  function add(section, id, fields) {
    const source = evidence.get(id);
    entries.push({ section, id, title: '', subtitle: '', date: '', details: [], bullets: [],
      themeIds: source?.themeIds ?? [], href: source?.sourceUrl, ...fields });
  }
  cv.education.forEach((degree, i) => {
    add('education', i ? 'bits-engineering' : 'umd-survey-ms', {
      title: i ? degree.institution : 'University of Maryland, College Park',
      subtitle: degree.degree, date: degree.dates,
      details: i ? degree.details : ['Joint Program in Survey Methodology'],
      courses: i ? ['Probability and Statistics', 'Applied Statistical Methods', 'Mathematics I–III', 'Data Mining', 'Machine Learning']
        : degree.details[1].replace(/^Coursework: /, '').split('; '),
    });
  });

  add('publications', 'springer-supply-chain', {
    details: [cv.publications.find(item => !item.status).citation],
    detailHref: evidence.get('springer-supply-chain').sourceUrl,
    bullets: ['Used fuzzy AHP and interpretive structural modeling to rank five technologies and six green supply chain practices with input from 200+ automotive experts.'],
  });
  add('working', 'nonresponse-simulation', {
    details: [cv.publications.find(item => item.status === 'Working paper').citation],
    detailHref: evidence.get('nonresponse-simulation').sourceUrl,
    bullets: ['Compared chained-equation imputation with TabPFN in 24 Monte Carlo conditions with up to 30% missingness. Omitting Rubin’s rules reduced confidence interval validity.'],
  });
  // The title differs in the reference and the tracker. Use the applicant's public
  // citation, flag it for review in the editor and keep internal notes out of exports.
  add('presentations', 'aapor-sentiment', {
    details: ['Chakravarty, S., & Shrivastava, N. (2025, May). Analyzing public perceptions and sentiment of electric vehicles in the era of sustainable transformation. 80th Annual AAPOR Conference, St. Louis, MO.'],
    detailHref: 'https://namo507.github.io/publications/',
    bullets: ['Compared DistilBERT sentiment scores for Reddit comments and New York Times coverage with responses from 10 language models. Model responses were more positive than both sources.'],
  });

  const roles = ['usc-developmental-data', 'umd-ckan', 'michigan-geospatial', 'jpsm-course-support', 'legistify-ml', 'accenture-security', 'ircs-web'];
  cv.positions.forEach((position, i) => {
    const id = roles[i];
    const bullets = position.bullets.map(item => item.text);
    const bulletIds = [];
    if (id === 'usc-developmental-data') {
      bullets[0] = 'Build Python and R pipelines to integrate REDCap, ECG, temperature, behavior and clinical data for an NIH-funded longitudinal infant study. Validate schemas and audit de-identified datasets.';
      bullets[1] = 'Analyze longitudinal biomarkers across 260 participants using multiple imputation, mixed-effects models, latent growth curves and continuous-time Markov chains.';
      bullets[2] = 'Evaluate PyTorch and scikit-learn risk models using stratified cross-validation, AUROC, AUPRC, bootstrap intervals and subgroup sensitivity analyses.';
      bulletIds.push(id, 'usc-developmental-ml', 'usc-developmental-ml', 'usc-metadata-governance', 'usc-cohort-analytics-platform');
    }
    if (id === 'umd-ckan') {
      bullets[1] = 'Tested 592 links across 420 repository pages with Python and Playwright. Automated availability checks for 12 routes with GitHub Actions.';
    }
    if (id === 'michigan-geospatial') {
      bullets[1] = 'Fit stratified models to COVID-19 incidence across 2,788 census tracts. Associations with broadband access varied by urbanicity.';
    }
    if (id === 'jpsm-course-support') {
      bullets.unshift('Assisted Dr. Jörg Drechsler in teaching SURV 735, Data Privacy and Confidentiality, to 23 students in spring 2025.');
      bulletIds.push('privacy-instruction', id, id);
    }
    add(i < 3 ? 'research' : i === 3 ? 'teaching' : 'experience', id, {
      title: position.org.split(' (Early Social')[0], date: position.dates,
      subtitle: position.title + (i === 0 ? ' · Early Social Development Lab' : ''), bullets, bulletIds,
      bulletThemes: [...(id === 'jpsm-course-support' ? [evidence.get('privacy-instruction').themeIds] : []),
        ...position.bullets.map(bullet => bullet.themeIds)],
    });
  });

  for (const [i, project] of cv.projects.entries()) {
    const id = projectIds[i];
    add('projects', id, { title: project.title, bullets: [projectDetails[id] ?? project.summary], themeIds: project.themeIds });
  }
  for (const [id, title, themeIds, summary] of additionalProjects) add('projects', id, { title, themeIds, bullets: [summary] });
  add('awards', 'deans-fellowship', { details: cv.awards });
  for (const [i, detail] of cv.service.entries()) {
    add('service', ['nss-service', 'bits-peer-mentor', 'terrapin-leadership'][i], { details: [detail] });
  }
  for (const [i, [category, values]] of Object.entries(cv.skills).entries()) {
    add('skills', 'skills-' + i, { title: category, skills: values, themeIds: [['survey', 'causal'], ['responsible-ai', 'social'], ['data-systems', 'health']][i] });
  }
  return entries;
}
