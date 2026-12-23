import { candidateMethods, complementaryMethods, contentWords, findTerms, themeLexicon, termPattern } from '../lexicon.mjs';
import { themeAffinity } from '../fit.mjs';
import { metricTokens } from './folio-text.mjs';
import { layout } from './folio-pdf.mjs';
import { categoryNames, cvRecord, datedSections, entryRecency, sectionNames } from './record.mjs';
import { categoryOrder } from '../work.mjs';
import { conceptScore, matchWork } from '../match.mjs';

// These are editorial starting points, separate from sourced program rules.
const fields = {
  'Survey Methodology': ['survey', 'causal', 'sampling', 'imputation', 'measurement', 'survey design'],
  'Statistics': ['causal', 'survey', 'simulation', 'imputation', 'multilevel', 'probability'],
  'Biostatistics': ['causal', 'health', 'longitudinal', 'mixed-effects', 'imputation', 'bootstrap'],
  'Public Health & Epidemiology': ['health', 'survey', 'incidence', 'census', 'spatial', 'sampling'],
  'Data Science': ['responsible-ai', 'causal', 'machine learning', 'evaluation', 'models', 'data integration'],
  'Computational Social Science': ['social', 'survey', 'public opinion', 'text', 'NLP', 'measurement'],
  'Information Science': ['social', 'data-systems', 'metadata', 'privacy', 'human', 'repository'],
  'Information Systems': ['data-systems', 'social', 'data integration', 'metadata', 'technology', 'workflows'],
  'Computer Science': ['responsible-ai', 'data-systems', 'machine learning', 'evaluation', 'Python', 'NLP'],
  'Health & Biomedical Informatics': ['health', 'data-systems', 'clinical', 'REDCap', 'longitudinal', 'biomarkers'],
  'Human-Computer Interaction': ['social', 'responsible-ai', 'human', 'design', 'accessibility', 'evaluation'],
  'Quantitative Psychology & Education': ['causal', 'health', 'measurement', 'longitudinal', 'latent', 'multilevel'],
  'Engineering & Operations': ['data-systems', 'causal', 'supply chain', 'forecasting', 'models', 'engineering'],
};
const interests = {
  survey: 'Survey measurement and missing data', causal: 'Statistical modeling and uncertainty',
  health: 'Longitudinal health and developmental data', 'responsible-ai': 'Evaluation of language models',
  social: 'Computational social science', 'data-systems': 'Reproducible research data systems',
};
// Match methodological evidence across equivalent terms. These signals affect
// ordering only. Coverage in Review still requires the words to occur in the CV.
const researchTopics = [
  [/\b(nlp|language models?|llms?|text mining|natural language|text analysis|sentiment)\b/i,
    ['psid-question-selection', 'reddit-stance-classification', 'aapor-sentiment', 'nonresponse-simulation']],
  [/\b(missing|imputation|nonresponse|surveys?|sampling|questionnaire|polling)\b/i,
    ['nonresponse-simulation', 'detroit-sampling', 'psid-question-selection', 'cttransit-rfp', 'michigan-geospatial']],
  [/\b(coding|annotation|social media|opinion|misinformation|social science)\b/i,
    ['reddit-stance-classification', 'aapor-sentiment', 'psid-question-selection']],
  [/\b(patient|clinical|population health|epidemiology|biomedical|ehr|health|infant)\b/i,
    ['usc-developmental-data', 'usc-developmental-ml', 'michigan-geospatial', 'bits-air-pollution-thesis']],
  [/\b(images?|vision|computer vision|imaging|cnn)\b/i,
    ['bits-road-distress-cnn', 'legistify-ml', 'bits-lexnet']],
  [/\b(statistics|biostatistics|estimation|inference|uncertainty|multilevel|longitudinal|psychology)\b/i,
    ['football-multilevel', 'gmu-cherry-blossom', 'nonresponse-simulation', 'usc-developmental-ml']],
  [/\b(privacy|confidentiality|security|governance)\b/i,
    ['privacy-instruction', 'office-doc-redactor', 'usc-metadata-governance']],
];

// A portal note can narrow Auto. Ignore essay limits and ambiguous instructions.
export function promptPageLimit(prompt = '') {
  const numbers = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  const normalized = prompt.toLowerCase()
    .replace(/\b(one|two|three|four|five|six|seven)\b/g, word => String(numbers.indexOf(word) + 1))
    .replace(/\bcv\b|curriculum vitae|\br[ée]sum[ée](?!\w)/g, 'cv')
    .replace(/\s+/g, ' ');
  const after = /\bcv\b *(?:[(:–-] *)?(?:(?:is |of |must be )?(?:no more than|no longer than|up to|at most|limited to|max(?:imum)?(?: of)?|page limit(?: of)?|must not exceed) *:? *)?(?:[1-7] *[-–] *)?([1-7])[- ]pages?\b(?! *(?:minimum|or more))/g;
  const before = /\b([1-7])[- ]pages? (?:for (?:your |the )?)?cv\b(?! *(?:minimum|or more))/g;
  const limits = new Set();
  for (const pattern of [after, before]) {
    for (const match of normalized.matchAll(pattern)) {
      if (!/(?:at least|minimum(?: of)?) $/.test(normalized.slice(0, match.index))) limits.add(Number(match[1]));
    }
  }
  return limits.size === 1 ? [...limits][0] : null;
}
const priorities = {
  education: 110, publications: 103, research: 84, working: 77, presentations: 77,
  teaching: 63, projects: 57, awards: 73, skills: 49, experience: 35, service: 20,
};
const vocabulary = [...new Set([...candidateMethods, ...complementaryMethods, ...Object.values(themeLexicon).flat(),
  'Python', 'R', 'SQL', 'REDCap', 'PyTorch', 'Qualtrics', 'MICE', 'time series', 'forecasting', 'GIS', 'survival analysis'])];
const byScore = (a, b) => b.score - a.score;
const lines = text => text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const includesTerm = (text, term) => termPattern(term).test(text);
const matching = (text, terms) => terms.filter(term => includesTerm(text, term));
const unique = terms => [...new Map(terms.filter(Boolean).map(term => [term.toLowerCase(), term])).values()];
const tokens = text => [...findTerms(text, vocabulary).keys()].map(term => text.match(termPattern(term))[0]);
const entryText = entry => [entry.title, entry.subtitle, ...entry.details, ...entry.bullets.map(b => b.text)].join(' ');

// A CV that is not aimed at anyone yet: every role and the strongest projects, to tailor from.
export function masterTarget() {
  return {
    id: 'master', master: true, faculty: null, works: [], evidence: [], overlap: [], gre: 'notRequired', family: 'Data Science',
    program: { id: 'master', universityId: '', name: 'Master CV', field: 'Survey and data science', department: '', url: '' },
    school: { name: 'All programs' }, fit: { affinity: {}, score: 0 },
  };
}

export function cvRules(row, guidance = {}) {
  if (row.master) {
    return { completeWork: true, rackham: false, ownWriting: false, suggested: 4, url: '',
      note: 'Your master CV keeps all of your work in one place. Tailored versions for a program or a professor start from it.' };
  }
  const { id, universityId } = row.program;
  const school = guidance[id] ?? {};
  const completeWork = ['uf', 'ucsb', 'princeton'].includes(universityId) || ['cmu-info-systems', 'osu-biostat', 'msu-information-media'].includes(id);
  return {
    ...school, completeWork, rackham: universityId === 'umich',
    ownWriting: ['harvard-cs', 'msu-information-media', 'stanford-epi', 'northwestern-cs'].includes(id) || ['umich', 'vanderbilt'].includes(universityId),
    suggested: Math.min(school.maxPages ?? 99, school.recommendedPages ?? ((completeWork && id !== 'cmu-info-systems') || id === 'psu-informatics' ? 3 : 2)),
  };
}

function focusFor(row, settings, rules) {
  const { faculty, program, family, works } = row;
  const [first, second, ...methods] = fields[program.id === 'cmu-info-systems' ? 'Information Systems' : family];
  const prompt = settings.prompt ?? '';
  const focus = (settings.keywords ?? '').split(/[,;\n]/).map(s => s.trim().slice(0, 60)).filter(Boolean).slice(0, 12);
  const extra = [prompt, ...focus].join(' ');
  const pi = [faculty?.research, faculty?.seeking, ...(faculty?.keywords ?? []),
    ...(faculty?.recentWorks ?? []).map(w => w.title)].filter(Boolean).join(' ');
  const recent = works.slice(0, 4).map(w => w.title).join(' ');
  const primary = [extra, pi, program.name, program.field].join(' ');
  const related = new Set(researchTopics.filter(([pattern]) => pattern.test(primary)).flatMap(([, ids]) => ids));
  const terms = unique([...focus, ...tokens(extra), ...(faculty?.keywords ?? []), ...tokens(pi),
    ...tokens(program.field), ...tokens(rules.note || ''), ...(faculty ? [] : methods)]).slice(0, 16);
  const affinities = themeAffinity(extra).affinity;
  const weights = Object.fromEntries(Object.keys(interests).map(id => [id,
    (id === first ? 1.4 : id === second ? 1 : 0) * (faculty ? 0.45 : 1)
    + (faculty ? row.fit.affinity[id] * 2 : 0)
    + (faculty?.themeIds?.[0] === id ? 1.6 : faculty?.themeIds?.[1] === id ? 0.8 : 0)
    + (affinities[id] ?? 0) * 3 + (id === settings.theme ? 9 : 0)]));
  const themes = Object.keys(weights).sort((a, b) => weights[b] - weights[a]);
  const bridges = new Set(faculty?.bridges?.map(item => item.evidenceId) ?? []);
  const words = contentWords(pi + ' ' + program.field);
  const secondary = contentWords(recent + ' ' + (rules.note ?? ''));
  const extraWords = contentWords(extra);
  const score = (text, ids = [], id) => {
    const hits = matching(text, terms);
    const shared = [...contentWords(text)];
    return (bridges.has(id) ? 25 : 0) + (related.has(id) ? 7 : 0)
      + Math.min(12, shared.filter(w => words.has(w)).length * 2)
      + Math.min(3, shared.filter(w => secondary.has(w)).length)
      + Math.min(20, shared.filter(w => extraWords.has(w)).length * 6)
      + Math.min(10, hits.length * 2) + matching(text, focus).length * 12
      + ids.reduce((sum, t) => sum + (weights[t] ?? 0), 0) * 2 / Math.sqrt(ids.length || 1)
      + (metricTokens(text).length ? 1 : 0);
  };
  // Shared concepts with the professor's own words and papers (see match.mjs).
  const match = matchWork(row, { keywords: settings.keywords, prompt, note: rules.note });
  const entryBoost = id => Math.min(18, (match.byId.get(id)?.conceptScore ?? 0) * 9);
  const bulletBoost = (on = []) => Math.min(10, conceptScore(match.target, on) * 5);
  return { score, themes, terms, bridges, match, entryBoost, bulletBoost, focus };
}

export function prepareCV({ profile, row, settings = {}, rules, localEvidence = [], reference, base = {} }) {
  const { score, themes, terms, bridges, match, entryBoost, bulletBoost, focus } = focusFor(row, settings, rules);
  const portalLimit = promptPageLimit(settings.prompt);
  const autoPages = Math.min(rules.suggested, portalLimit || Infinity);
  const pages = Math.min(settings.pages || autoPages, rules.maxPages ?? Infinity);
  const full = pages >= 4;
  const favored = new Set(rules.emphasis ?? []);
  const short = pages === 1;
  const rankStrings = items => items.map(text => ({ text, score: score(text) })).sort(byScore).map(v => v.text);
  const original = rules.ownWriting || settings.useOriginal;
  const entries = cvRecord(profile).map(source => {
    const { id, section, themeIds } = source;
    const selected = { ...source, ...base.entries?.[id] };
    const raw = reference?.bullets?.[id];
    const useRaw = original && Array.isArray(raw);
    const options = (useRaw ? raw : source.bullets).map((text, i) => {
      let key = source.bulletIds?.[i] ?? id;
      const meta = useRaw ? {} : source.bulletMeta?.[i] ?? {};
      if (useRaw) {
        key = id;
        if (id === 'jpsm-course-support' && /SURV\s?735/.test(text)) key = 'privacy-instruction';
        if (id === 'usc-developmental-data' && /risk stratification|biomarker/i.test(text)) key = 'usc-developmental-ml';
      }
      return { text, id: meta.id ?? id + '-' + i, check: meta.check, on: meta.on ?? [], key,
        score: score(text, useRaw ? themeIds : source.bulletThemes?.[i] ?? themeIds, key) + bulletBoost(meta.on) };
    });
    // Bullets flagged for checking are offered in the builder but never chosen automatically.
    const bullets = options.filter(b => !b.check).sort(byScore);
    if (source.courses && !short) {
      const n = full ? 9 : section === 'education' && id === 'umd-survey-ms' ? 4 : 3;
      const courses = rankStrings(source.courses).slice(0, n);
      selected.details = [...selected.details, 'Selected coursework – ' + courses.join(', ')];
    }
    if (row.program.id === 'umn-cs' && id === 'skills-2') selected.title = 'Programming languages and research tools';
    if (source.skills) selected.details = [rankStrings(source.skills).slice(0, full ? 20 : 6).join(', ')];
    let count = 1;
    if (full) count = bullets.length;
    else if (!short && !useRaw && section === 'research') count = pages > 2 || id === 'usc-developmental-data' ? 3 : 2;
    else if (!short && !useRaw && section === 'teaching') count = 2;
    else if (!useRaw && section === 'projects' && pages >= 3 && source.strength >= 2) count = 2;
    const chosen = settings.picks?.[id];
    // Choose by relevance, then print in the order the bullets were written (method before result).
    const autoPicks = short && ['working', 'publications', 'presentations'].includes(section) ? []
      : bullets.slice(0, count).sort((a, b) => options.indexOf(a) - options.indexOf(b));
    // A list chosen in the builder replaces the automatic choice, in the chosen order.
    const picks = !useRaw && Array.isArray(chosen) ? chosen.map(key => options.find(b => b.id === key)).filter(Boolean) : autoPicks;
    selected.bullets = picks.map(b => b.text);
    selected.options = options.map(b => ({ ...b, picked: picks.includes(b), auto: autoPicks.includes(b) }));
    selected.chosen = Array.isArray(chosen);
    const hit = bridges.has(id) || picks.some(b => bridges.has(b.key));
    const recentProject = section === 'projects' && (source.end ?? '') >= '2025';
    const requested = focus.length > 0 && focus.some(term => termPattern(term).test(entryText({ ...source, bullets: options })));
    const relevance = Math.max(score([source.title, ...selected.details].join(' '), themeIds, id), bullets[0]?.score ?? 0)
      + (recentProject ? 6 : 0) + entryBoost(id) + (section === 'projects' ? ((source.strength ?? 1) - 1) * 4 : 0);
    const matchInfo = match.byId.get(id);
    const allRoles = rules.completeWork && (['experience', 'teaching', 'research'].includes(section)
      || (row.program.universityId === 'ucsb' && section === 'service'));
    const priority = priorities[section] + (favored.has(section) ? 13 : 0)
      + (allRoles ? 60 : 0) + (section === 'projects' ? relevance : Math.min(relevance, 24));
    // Old or weak work stays out unless the user asks for it by name or ticks it.
    const optional = source.hiddenByDefault && !requested;
    return { ...selected, score: priority, relevance, hit, allRoles, useRaw, requested, optional,
      matched: matchInfo?.shared ?? [], paper: matchInfo?.paper, reason: matchInfo?.reason ?? '' };
  });
  // Restricted routes use verbatim reference bullets or factual labels only.
  if (rules.ownWriting) {
    for (const item of entries) {
      if (!item.useRaw) item.bullets = [];
    }
  }
  const kinds = { Research: 'research', Publication: 'publications', Experience: 'experience', Education: 'education',
    Award: 'awards', Service: 'service', Teaching: 'teaching' };
  for (const item of localEvidence) entries.push({
    section: Object.hasOwn(kinds, item.kind) ? kinds[item.kind] : 'projects',
    id: 'library-' + item.id, title: item.title, subtitle: item.kind, date: String(item.year ?? ''),
    details: [], bullets: [item.summary], score: 0, optional: true, themeIds: item.themeIds,
  });
  for (const extra of settings.extra ?? []) entries.push({ ...extra, title: '', date: '', subtitle: '', details: [], bullets: [], score: 90 });
  const grouped = Object.entries(sectionNames).map(([id, title]) => {
    const group = entries.filter(item => item.section === id);
    if (['projects', 'skills'].includes(id)) group.sort(byScore);
    if (id === 'projects') {
      // Avoid spending two slots on football studies when space is scarce.
      const sports = group.filter(item => ['football-multilevel', 'epl-forecasting'].includes(item.id));
      if (sports.length === 2 && !full) sports[1].score -= 7;
      group.sort(byScore);
      group.filter(item => !item.optional).forEach((item, index) => {
        item.score -= Math.min(32, index * 6);
        if (index >= (full ? 20 : short ? 1 : pages === 2 ? 3 : 5) && !item.hit) item.optional = true;
      });
    }
    if (favored.has(id) && group.length) group[0].score = Math.max(group[0].score, 85);
    if (id === 'service' && !full && row.program.universityId !== 'ucsb') group.slice(favored.has(id) ? 2 : 1).forEach(item => { item.optional = true; });
    if (id === 'skills' && short) group.slice(1).forEach(item => { item.optional = true; });
    // Which entries make the cut is decided by score above; the page shows them newest first.
    if (datedSections.has(id) && !(id === 'projects' && settings.sort === 'match')) sortByDate(group);
    const boost = favored.has(id) ? 7 : 0;
    const piPriority = group.some(item => item.hit) ? 19 : 0;
    const outputPriority = ['working', 'presentations'].includes(id) && group[0]?.relevance >= 14 ? 9 : 0;
    return { id, title, entries: group, score: id === 'education' ? 150 : priorities[id] + boost + Math.max(piPriority, outputPriority) };
  });
  const ordered = grouped.sort(byScore);
  if (settings.order) ordered.sort((a, b) => settings.order.indexOf(a.id) - settings.order.indexOf(b.id));
  const summary = row.program.id === 'cmu-hci' ? profile.summary : themes.slice(0, 2).map(id => interests[id]).join(' · ');
  return { sections: ordered, terms, themes, pages, autoPages, portalLimit, summary: rules.ownWriting || short ? '' : summary,
    match, groups: settings.groups ?? 'auto' };
}

// Newest first by end date, then start date. Undated entries keep their place at the end.
function sortByDate(group) {
  const indexed = group.map((item, index) => ({ item, index, key: entryRecency(item) }));
  indexed.sort((a, b) => (b.key[0] - a.key[0]) || (b.key[1] - a.key[1]) || (a.index - b.index));
  group.splice(0, group.length, ...indexed.map(x => x.item));
}

// Projects read better under category headings once there are several of them. The best
// matched category comes first; inside each, the section's own order (newest first) holds.
export function groupProjects(entries, mode = 'auto') {
  if (mode === 'off' || (mode === 'auto' && entries.length < 5)) return entries;
  const cat = entry => entry.category ?? 'other';
  const best = new Map();
  for (const entry of entries) best.set(cat(entry), Math.max(best.get(cat(entry)) ?? -Infinity, entry.score ?? 0));
  const rank = c => (categoryOrder.includes(c) ? categoryOrder.indexOf(c) : categoryOrder.length);
  const sorted = entries.map((entry, index) => ({ entry, index }))
    .sort((a, b) => (best.get(cat(b.entry)) - best.get(cat(a.entry))) || (rank(cat(a.entry)) - rank(cat(b.entry))) || (a.index - b.index))
    .map(x => x.entry);
  return sorted.map((entry, i) => (i === 0 || cat(sorted[i - 1]) !== cat(entry)
    ? { ...entry, groupStart: categoryNames[cat(entry)] ?? 'Other projects' } : entry));
}

export function editFields(entry) {
  return { title: entry.title, date: entry.date, subtitle: entry.subtitle, details: entry.details.join('\n'), bullets: entry.bullets.join('\n') };
}

export function composeCV({ plan, settings = {}, profile, row, rules, contact = '' }) {
  const { terms, pages } = plan;
  const contacts = (settings.contact ?? contact).split('|').map(s => s.trim()).filter(Boolean);
  const links = settings.links ?? Object.values(profile.links).join('\n');
  contacts.push(...lines(links).map(url => url.replace(/^https?:\/\//, '').replace(/\/$/, '')));
  const contactLinks = Object.fromEntries(contacts.map(text => [text, text.includes('@') ? 'mailto:' + text
    : /^https?:\/\//.test(text) ? text : /^[\w.-]+\.\w+(?:\/|$)/.test(text) ? 'https://' + text : '']));
  const headline = rules.rackham ? ['Curriculum Vitae', row.program.name, settings.umid && 'UMID ' + settings.umid].filter(Boolean).join(' · ') : '';
  const header = { name: settings.name ?? profile.name, headline, contact: contacts, contactLinks, summary: settings.summary ?? plan.summary,
    summaryLabel: row.program.id === 'cmu-hci' ? 'Research summary' : 'Research interests' };
  const sections = plan.sections.map(section => {
    const entries = section.entries.map(entry => {
      const edit = settings.edits?.[entry.id];
      const fields = edit ?? editFields(entry);
      const details = lines(fields.details);
      const bullets = lines(fields.bullets).map(text => {
        const metrics = metricTokens(text);
        return { text, metrics, emphasis: settings.emphasis === false ? [] : [...matching(text, terms).slice(0, 2), ...metrics.slice(0, 1)] };
      });
      const visible = settings.visible?.[entry.id];
      const pinned = visible === true || Boolean(edit);
      const hasText = fields.title.trim() || fields.subtitle.trim() || details.length || bullets.length;
      return { ...entry, ...fields, details, bullets, detailHref: edit ? undefined : entry.detailHref,
        hidden: !hasText || visible === false || (entry.optional && !pinned), pinned };
    });
    const order = settings.entryOrder?.[section.id];
    if (order) entries.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    return { ...section, entries };
  });
  const candidates = sections.flatMap(section => section.entries).filter(entry => !entry.hidden && !entry.pinned).sort(byScore);
  const documentFor = count => {
    const included = new Set(candidates.slice(0, count));
    return { ...header, sections: sections.map(section => {
      const shown = section.entries.filter(entry => !entry.hidden && (entry.pinned || included.has(entry)));
      return { ...section, entries: section.id === 'projects' ? groupProjects(shown, plan.groups) : shown };
    }).filter(section => section.entries.length) };
  };
  // Monotone search trims whole optional entries. User edits stay pinned even on overflow.
  let low = 0, high = candidates.length, error;
  try {
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (layout(documentFor(mid), pages).fits) low = mid;
      else high = mid - 1;
    }
  } catch (e) { error = e.message; low = high = candidates.length; }
  const document = documentFor(low);
  let preview;
  try { preview = layout(document, pages); } catch (e) { error = e.message; }
  const included = new Set(document.sections.flatMap(section => section.entries.map(entry => entry.id)));
  const selected = document.sections.flatMap(s => s.entries);
  const corpus = selected.map(entryText).join(' ');
  const found = matching(corpus, terms);
  const absent = terms.filter(term => !found.includes(term));
  const metrics = selected.flatMap(e => e.bullets).filter(b => b.metrics.length).length;
  const missing = (rules.emphasis ?? []).filter(id => !document.sections.some(s => s.id === id));
  return { document, preview, error, included, found, absent, metrics, missing, trimmed: candidates.slice(low).map(e => e.id) };
}
