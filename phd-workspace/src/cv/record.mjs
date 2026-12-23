// CV entries: degrees, citations and skills come from profile.json; every role, paper and
// project comes from the dated work record (data/work.json). Keys also connect the CV to
// reviewed faculty bridges in faculty.json.
import { categories, monthKey, workDate, workItems } from '../work.mjs';

export const sectionNames = {
  education: 'Education', publications: 'Publications', working: 'Working papers',
  presentations: 'Conference presentations', research: 'Research experience',
  projects: 'Selected research projects', teaching: 'Teaching',
  awards: 'Fellowships and honors', skills: 'Methods and tools',
  experience: 'Additional professional experience', service: 'Leadership and service',
  writing: 'Public writing', certifications: 'Certificates',
};
export const categoryNames = categories;
// Sections whose entries carry dates and read newest first.
export const datedSections = new Set(['education', 'publications', 'working', 'presentations', 'research', 'projects',
  'teaching', 'experience', 'service', 'writing', 'certifications']);

// Theme links for course projects that have no Evidence Library record.
const projectThemes = {
  'western-ghats': ['social', 'health'], 'forest-cover': ['responsible-ai', 'causal'], plagiarism: ['data-systems', 'responsible-ai'],
  solar: ['causal'], 'voice-classification': ['responsible-ai'], 'adult-income': ['social', 'causal'], 'seismic-design': ['data-systems'],
  'cnn-report': ['responsible-ai'], 'doe-report': ['causal'], 'taj-mahal-eia': ['health', 'social'], certificates: ['data-systems'],
};
// The applicant's public citation for the AAPOR talk. The editor asks for a check against the program.
const aaporCitation = 'Chakravarty, S., & Shrivastava, N. (2025, May). Analyzing public perceptions and sentiment of electric vehicles in the era of sustainable transformation. 80th Annual AAPOR Conference, St. Louis, MO.';

export function cvRecord(profile) {
  const { cv } = profile;
  const evidence = new Map(profile.evidence.map(item => [item.id, item]));
  const entries = [];
  function add(section, id, fields) {
    const source = evidence.get(id);
    entries.push({ section, id, title: '', subtitle: '', date: '', details: [], bullets: [],
      themeIds: source?.themeIds ?? projectThemes[id] ?? [], href: source?.sourceUrl, ...fields });
  }
  cv.education.forEach((degree, i) => {
    add('education', i ? 'bits-engineering' : 'umd-survey-ms', {
      title: i ? degree.institution : 'University of Maryland, College Park',
      subtitle: degree.degree, date: degree.dates,
      start: i ? '2020-11' : '2024-08', end: i ? '2024-07' : '2026-05',
      details: i ? degree.details : ['Joint Program in Survey Methodology'],
      courses: i ? ['Probability and Statistics', 'Applied Statistical Methods', 'Mathematics I–III', 'Data Mining', 'Machine Learning']
        : degree.details[1].replace(/^Coursework: /, '').split('; '),
    });
  });

  const citations = {
    'springer-supply-chain': [cv.publications.find(item => !item.status).citation],
    'nonresponse-simulation': [cv.publications.find(item => item.status === 'Working paper').citation],
    'aapor-sentiment': [aaporCitation],
  };
  const detailLinks = { 'aapor-sentiment': 'https://namo507.github.io/publications/' };
  for (const item of workItems) {
    if (item.entry || !item.section) continue;
    const bullets = item.bullets ?? [];
    const source = evidence.get(item.id);
    const cited = citations[item.id];
    add(item.section, item.id, {
      title: item.title, subtitle: cited ? '' : item.subtitle ?? '', date: cited ? '' : workDate(item),
      start: item.start, end: item.end, details: cited ?? item.details ?? [],
      detailHref: cited ? detailLinks[item.id] ?? source?.sourceUrl : undefined,
      bullets: bullets.map(bullet => bullet.text),
      // Bridge keys exist only for work in the Evidence Library.
      bulletIds: source ? bullets.map(bullet => bullet.as ?? item.id) : undefined,
      bulletThemes: bullets.map(bullet => evidence.get(bullet.as ?? item.id)?.themeIds ?? source?.themeIds ?? projectThemes[item.id] ?? []),
      bulletMeta: bullets.map(bullet => ({ id: bullet.id, on: bullet.on ?? [], check: bullet.check, as: bullet.as ?? item.id })),
      category: item.category, categoryLabel: categories[item.category], concepts: item.concepts ?? [],
      hiddenByDefault: Boolean(item.hidden), strength: item.strength ?? 1, advice: item.advice,
      monthUnknown: Boolean(item.monthUnknown), team: Boolean(item.team), credit: item.credit ?? '',
      current: item.end === 'present',
    });
  }
  add('awards', 'deans-fellowship', { details: cv.awards, start: '2025-08', end: '2026-05' });
  for (const [i, [category, values]] of Object.entries(cv.skills).entries()) {
    add('skills', 'skills-' + i, { title: category, skills: values, themeIds: [['survey', 'causal'], ['responsible-ai', 'social'], ['data-systems', 'health']][i] });
  }
  return entries;
}

// Sort key for reverse-chronological order: by end date, then start date.
export function entryRecency(entry) {
  return [monthKey(entry.end), monthKey(entry.start)];
}
