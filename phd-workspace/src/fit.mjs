import {
  candidateMethods, complementaryMethods, contentWords, domainTerms, familyEnvironment, familyFor, findTerms, themeLexicon,
} from './lexicon.mjs';

// Rubric from the application brief: weights sum to 100 and each dimension is rated 0-5.
export const fitWeights = { question: 30, methods: 25, domain: 15, preparation: 15, training: 10, environment: 5 };
export const fitLabels = {
  question: 'Research question', methods: 'Methods & measurement', domain: 'Domain & data',
  preparation: 'Your evidence', training: 'New training', environment: 'Program environment',
};
const kindWeight = {
  Experience: 1, Research: 1, Publication: 1, 'Conference presentation': 0.9, 'Working paper': 0.9, 'Research output': 0.9,
  Project: 0.7, Education: 0.5, Teaching: 0.5, Award: 0.3, Service: 0.3,
};
const saturate = (value, scale) => 1 - Math.exp(-value / scale);
const round1 = value => Math.round(Math.min(5, Math.max(0, value)) * 10) / 10;

export function themeStrength(themes, evidence) {
  const totals = Object.fromEntries(themes.map(theme => [theme.id, 0]));
  for (const item of evidence) {
    for (const id of item.themeIds ?? []) if (id in totals) totals[id] += kindWeight[item.kind] ?? 0.6;
  }
  const max = Math.max(1, ...Object.values(totals));
  return Object.fromEntries(Object.entries(totals).map(([id, value]) => [id, value / max]));
}

export function targetText(faculty, program, works = []) {
  if (!faculty) {
    return [program?.name, program?.field, program?.department, program?.applicationNotes].filter(Boolean).join('. ');
  }
  return [
    faculty.research, faculty.title, (faculty.keywords ?? []).join('. '), faculty.seeking,
    ...(faculty.recentWorks ?? []).map(work => work.title), ...works.map(work => work.title),
  ].filter(Boolean).join('. ');
}

export function themeAffinity(text) {
  const affinity = {};
  const matched = {};
  for (const [id, terms] of Object.entries(themeLexicon)) {
    const found = findTerms(text, terms);
    let weight = 0;
    for (const [term, count] of found) weight += (term.includes(' ') ? 1.5 : 1) * Math.min(count, 3);
    affinity[id] = saturate(weight, 3);
    matched[id] = [...found.keys()].map(term => term.replace(/\*$/, ''));
  }
  return { affinity, matched };
}

function curatedRatings(faculty) {
  const ratings = faculty?.fitBreakdown;
  if (!ratings || typeof ratings !== 'object') return null;
  const keys = Object.keys(fitWeights);
  if (!keys.every(key => Number.isFinite(ratings[key]) && ratings[key] >= 0 && ratings[key] <= 5)) return null;
  return Object.fromEntries(keys.map(key => [key, round1(ratings[key])]));
}

export function scoreRatings(ratings) {
  return Math.round(Object.entries(fitWeights).reduce((sum, [key, weight]) => sum + weight * (ratings[key] ?? 0) / 5, 0));
}

const cache = new Map();

/**
 * Score how well a faculty member (or a program without a named adviser) fits the candidate.
 * Curated ratings from reviewed research win; otherwise the rubric is estimated from public text.
 */
export function computeFit({ themes, evidence, faculty, program, works = [], strength }) {
  const text = targetText(faculty, program, works);
  const key = `${faculty?.id ?? program?.id}|${text.length}|${evidence.length}|${works.length}`;
  if (cache.has(key)) return cache.get(key);
  const family = familyFor(program);
  const { affinity, matched } = themeAffinity(text);
  for (const id of faculty?.themeIds ?? []) affinity[id] = Math.max(affinity[id] ?? 0, 0.6);
  const strengths = strength ?? themeStrength(themes, evidence);
  const ranked = Object.entries(affinity).sort((a, b) => b[1] - a[1]);
  const focusThemes = ranked.filter(([, value]) => value >= 0.35).slice(0, 4).map(([id]) => id);
  if (focusThemes.length < 2) focusThemes.push(...ranked.slice(0, 2).map(([id]) => id).filter(id => !focusThemes.includes(id)));

  const methodHits = findTerms(text, candidateMethods);
  const domainHits = findTerms(text, domainTerms);
  const complement = findTerms(text, complementaryMethods);
  // Preparation: how strongly his three most relevant records speak to this target's themes.
  const itemScores = evidence.map(item => (kindWeight[item.kind] ?? 0.6)
    * (item.themeIds ?? []).reduce((sum, id) => sum + (affinity[id] ?? 0), 0)).sort((a, b) => b - a);
  const prepared = itemScores.slice(0, 3).reduce((sum, value) => sum + value, 0);
  // Question: the strongest shared theme plus how much of his overall agenda the target covers.
  const totalStrength = Object.values(strengths).reduce((sum, value) => sum + value, 0) || 1;
  const coverage = Object.entries(affinity).reduce((sum, [id, value]) => sum + value * (strengths[id] ?? 0), 0) / totalStrength;
  const strongest = Math.max(0, ...Object.entries(affinity).map(([id, value]) => value * (strengths[id] ?? 0)));
  const estimated = {
    question: 5 * Math.min(1, (0.6 * strongest + 0.4 * coverage) / 0.75),
    methods: 5 * saturate(methodHits.size, 3),
    domain: 5 * saturate([...domainHits.values()].reduce((sum, count) => sum + Math.min(count, 2), 0), 3),
    preparation: 5 * saturate(prepared, 4),
    training: Math.min(5, 2.5 + complement.size * 0.75),
    environment: familyEnvironment[family] ?? 3,
  };
  const curated = curatedRatings(faculty);
  const ratings = curated ?? Object.fromEntries(Object.entries(estimated).map(([name, value]) => [name, round1(value)]));
  let score = scoreRatings(ratings);
  // A program without a named adviser is a route, not a research match; keep it below strong faculty matches.
  if (!faculty) score = Math.round(score * 0.8);
  const result = {
    score, ratings, source: curated ? 'reviewed' : 'estimated', family, focusThemes, affinity, matched,
    methods: [...methodHits.keys()].map(term => term.replace(/\*$/, '')),
    complementary: [...complement.keys()].map(term => term.replace(/\*$/, '')),
    domainTerms: [...domainHits.keys()].map(term => term.replace(/\*$/, '')),
    coverage: text.length > 280 ? 'detailed' : text.length > 120 ? 'partial' : 'limited',
  };
  if (cache.size > 2000) cache.clear();
  cache.set(key, result);
  return result;
}

/** Rank candidate evidence for one target: theme affinity, shared vocabulary, and a chosen emphasis. */
export function rankEvidence(evidence, fit, text, priority = '') {
  const words = contentWords(text);
  return evidence.map((item, order) => {
    const themeScore = (item.themeIds ?? []).reduce((sum, id) => sum + (fit?.affinity?.[id] ?? 0), 0);
    const shared = [...contentWords(`${item.title} ${item.summary} ${item.details ?? ''}`)].filter(word => words.has(word));
    const relevance = (themeScore * 2 + Math.min(shared.length, 6) * 0.5 + ((item.themeIds ?? []).includes(priority) ? 3 : 0))
      * (0.55 + 0.45 * (kindWeight[item.kind] ?? 0.6));
    return { ...item, relevance: Math.round(relevance * 100) / 100, sharedTerms: shared.slice(0, 6), order };
  }).sort((a, b) => b.relevance - a.relevance || a.order - b.order);
}
