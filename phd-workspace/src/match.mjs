// Matches the applicant's work to one target (a professor or a program) through shared
// concepts, and finds the professor's paper that each piece of work speaks to. Every match
// carries the words it rests on, so the tracker, the CV builder and the drafts can explain it.
import { conceptById, conceptLabel, concepts, conceptTopic, familyConcepts } from './concepts.mjs';
import { findTerms } from './lexicon.mjs';
import { byRecency, parentOf, workById, workItems } from './work.mjs';

const saturate = raw => 1 - Math.exp(-raw / 2.5);
const conceptHits = text => {
  const hits = new Map();
  if (!text) return hits;
  for (const concept of concepts) {
    const found = findTerms(text, concept.terms);
    if (found.size) hits.set(concept.id, [...found.keys()]);
  }
  return hits;
};

// The professor's or program's own words, with how much each should count.
function targetSources(row, settings = {}) {
  const { faculty, program, works = [] } = row;
  const sources = [];
  const push = (text, weight, kind, paper) => { if (text?.trim()) sources.push({ text, weight, kind, paper }); };
  if (faculty) {
    for (const keyword of faculty.keywords ?? []) push(keyword, 3, 'keyword');
    push(faculty.research, 2, 'research');
    push(faculty.seeking, 1.5, 'seeking');
    (faculty.recentWorks ?? []).forEach((work, i) => push(work.title, 1.5 / (1 + i * 0.15), 'paper', work));
  }
  works.slice(0, 10).forEach((work, i) => {
    push(work.title, 1 / (1 + i * 0.1), 'paper', work);
    push(work.abstract?.slice(0, 1600), 0.5 / (1 + i * 0.1), 'abstract', work);
  });
  if (!faculty) {
    push([program.name, program.field, program.department].filter(Boolean).join('. '), 1.5, 'program');
    push(settings.note, 1, 'program');
  }
  push(settings.keywords, 3, 'yours');
  push(settings.prompt, 2, 'yours');
  return sources;
}

// What the target works on, as concept weights between 0 and 1.
export function targetProfile(row, settings = {}) {
  const raw = new Map();
  const evidence = new Map();
  const papers = [];
  const seen = new Set();
  for (const source of targetSources(row, settings)) {
    const hits = conceptHits(source.text);
    for (const [id, terms] of hits) {
      raw.set(id, (raw.get(id) ?? 0) + source.weight * Math.min(1.6, 0.8 + 0.2 * terms.length));
      if (!evidence.has(id)) evidence.set(id, []);
      evidence.get(id).push({ kind: source.kind, terms });
    }
    if (source.paper && !seen.has(source.paper.title)) {
      seen.add(source.paper.title);
      papers.push(source.paper);
    }
  }
  // A department's usual interests count a little for a PI and a lot for a committee.
  const family = familyConcepts[row.family] ?? familyConcepts['Data Science'];
  family.forEach((id, i) => raw.set(id, (raw.get(id) ?? 0) + (row.faculty ? 0.35 : 1.6) * (1 - i * 0.08)));
  const weights = new Map([...raw].map(([id, value]) => [id, saturate(value)]));
  const top = [...weights].sort((a, b) => b[1] * conceptById.get(b[0]).weight - a[1] * conceptById.get(a[0]).weight)
    .slice(0, 8).map(([id, weight]) => ({ id, label: conceptLabel(id), weight, evidence: evidence.get(id) ?? [] }));
  return { weights, top, papers, evidence, name: row.faculty?.name ?? null };
}

const value = (target, id) => (target.weights.get(id) ?? 0) * (conceptById.get(id)?.weight ?? 1);

// Diminishing sum over shared concepts: the second shared idea counts less than the first.
export function conceptScore(target, ids = []) {
  return [...new Set(ids)].map(id => value(target, id)).filter(v => v > 0.04)
    .sort((a, b) => b - a).reduce((sum, v, i) => sum + v * 0.6 ** i, 0);
}

function paperFor(item, target, used) {
  const wanted = new Set(item.concepts ?? []);
  let best = null;
  for (const paper of target.papers) {
    const inTitle = [...conceptHits(paper.title).keys()].filter(id => wanted.has(id));
    const inAbstract = [...conceptHits(paper.abstract?.slice(0, 1600)).keys()].filter(id => wanted.has(id) && !inTitle.includes(id));
    const score = inTitle.reduce((s, id) => s + value(target, id) + 0.4, 0) + inAbstract.reduce((s, id) => s + value(target, id) * 0.4, 0)
      + (paper.year ? Math.max(0, paper.year - 2020) * 0.03 : 0) - (used.has(paper.title) ? 0.5 : 0);
    if (score > 0.3 && (!best || score > best.score)) {
      best = { ...paper, score, level: inTitle.length ? 'title' : 'abstract', concepts: [...inTitle, ...inAbstract] };
    }
  }
  return best;
}

function reasonFor(item, shared, paper, bridge, name, target) {
  const who = name ? 'Professor ' + name.split(' ').at(-1) : 'the program';
  const first = shared[0] && conceptById.get(shared[0]);
  if (bridge?.angle) {
    const angle = bridge.angle.trim().replace(/\.$/, '');
    const theirs = bridge.facultyWork ? `${who}'s "${bridge.facultyWork}"` : `${who}'s research`;
    // Reviewed links are written either as a question or as a project, starting with its verb.
    if (/^(can|how|which|when|what|why|does|do|is|are|whether|where)\b/i.test(angle)) return `A question that sits between this work and ${theirs}: ${angle.replace(/\?*$/, '?')}`;
    return `A project that joins this work to ${theirs} would ${angle[0].toLowerCase() + angle.slice(1)}.`;
  }
  if (!first) return '';
  // Papers found by word overlap are leads to read, not claims, so the reason names only the
  // shared topic, and says "some of" when the topic is a small part of their work.
  const strong = value(target, first.id) >= 0.3;
  const subject = name ? (strong ? `${who} works on` : `Some of ${who}'s work touches`)
    : (strong ? 'Faculty in this program work on' : 'Some faculty in this program work on');
  return `${subject} ${conceptTopic(first.id)}, and this work is about ${first.phrase}.`;
}

// Every piece of work scored against the target, best first, each with its strongest paper.
export function matchWork(row, settings = {}) {
  const target = targetProfile(row, settings);
  const bridges = new Map((row.faculty?.bridges ?? []).map(bridge => [bridge.evidenceId, bridge]));
  const used = new Set();
  const scored = workItems.filter(item => item.concepts?.length).map(item => {
    const parent = parentOf(item);
    const shared = [...new Set(item.concepts)].filter(id => value(target, id) > 0.04)
      .sort((a, b) => value(target, b) - value(target, a));
    const bridge = bridges.get(item.id);
    const recent = parent.end === 'present' || (parent.end ?? '') >= '2025' ? 0.15 : 0;
    const score = conceptScore(target, item.concepts) + (bridge ? 1.5 : 0) + (item.strength ?? 1) * 0.1 + recent
      - (item.hidden ? 0.4 : 0);
    return { item, parent, shared, bridge, score };
  }).sort((a, b) => b.score - a.score);
  // Each match leads with a shared topic that a stronger match has not already used, so the
  // reasons read as different points rather than one sentence repeated down the page.
  const usedTopics = new Set();
  for (const match of scored) {
    const fresh = match.shared.find(id => !usedTopics.has(id)) ?? match.shared[0];
    if (fresh) {
      usedTopics.add(fresh);
      match.shared = [fresh, ...match.shared.filter(id => id !== fresh)];
    }
    match.paper = match.bridge
      ? { title: match.bridge.facultyWork, level: 'reviewed', concepts: match.shared.slice(0, 2), ...target.papers.find(p => p.title === match.bridge.facultyWork) }
      : paperFor(match.item, target, used);
    if (match.paper?.title) used.add(match.paper.title);
    match.reason = reasonFor(match.item, match.shared, match.paper, match.bridge, target.name, target);
    match.conceptScore = conceptScore(target, match.item.concepts);
  }
  const byId = new Map(scored.map(match => [match.item.id, match]));
  return { target, items: scored, byId };
}

// The strongest few pairings for drafts and the tracker, one per role at most, newest work
// breaking ties, so a draft does not lean on three parts of the same job.
export function bestPairings(result, count = 3) {
  const picked = [];
  const roles = new Set();
  for (const match of result.items) {
    if (match.score < 0.35 || match.item.hidden || !match.item.plain) continue;
    const role = match.parent.id;
    if (roles.has(role)) continue;
    roles.add(role);
    picked.push(match);
    if (picked.length === count) break;
  }
  return picked.sort((a, b) => b.score - a.score || byRecency(a.parent, b.parent));
}

export const workLabel = id => workById.get(id)?.title || id;
