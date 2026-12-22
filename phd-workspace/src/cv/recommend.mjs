// "Instant recommendation": what the CV should lead with, add, leave out and reword for one
// professor or program, compared with the CV being edited. Applying it changes only the
// settings the user can see and undo: which entries are shown and which bullets are used.
import { composeCV, prepareCV } from './tailoring.mjs';
import { conceptTopic } from '../concepts.mjs';

const label = entry => entry?.title || entry?.details?.[0]?.slice(0, 70) || entry?.id || '';
const picked = entry => (entry?.options ?? []).filter(option => option.picked).map(option => option.id);

export function recommendFor({ profile, row, rules, settings = {}, pages, current, library = [], reference, base = {}, contact = '', own = false }) {
  // The target's own automatic plan, at the given page length or its own default, without the
  // choices a recommendation makes (which entries and bullets). Content the applicant wrote stays:
  // edits, added entries, the introduction and section order take the same space either way.
  // Terms and prompts count only when the recommendation is for the CV being edited.
  const auto = { pages, groups: settings.groups, sort: settings.sort, extra: settings.extra, order: settings.order,
    ...(own ? { theme: settings.theme, keywords: settings.keywords, prompt: settings.prompt, useOriginal: settings.useOriginal } : {}) };
  const kept = Object.fromEntries(Object.entries(settings.visible ?? {})
    .filter(([id, value]) => value === true && (settings.edits?.[id] || id.startsWith('added-'))));
  const content = { edits: settings.edits, summary: own ? settings.summary : undefined, entryOrder: settings.entryOrder, emphasis: settings.emphasis,
    name: settings.name, contact: settings.contact, links: settings.links, umid: own ? settings.umid : undefined, visible: kept };
  const plan = prepareCV({ profile, row, rules, settings: auto, localEvidence: library, reference, base });
  const result = composeCV({ plan, settings: { ...auto, ...content }, profile, row, rules, contact });
  const entries = new Map(plan.sections.flatMap(section => section.entries).map(entry => [entry.id, entry]));
  const now = new Map(current.plan.sections.flatMap(section => section.entries).map(entry => [entry.id, entry]));
  const shown = current.result.included;
  const why = entry => entry?.reason || (entry?.matched?.length ? 'Shares ' + entry.matched.slice(0, 2).map(conceptTopic).join(' and ') + '.' : '');

  const add = [...result.included].filter(id => !shown.has(id) && entries.has(id))
    .map(id => ({ id, title: label(entries.get(id)), section: entries.get(id).section, reason: why(entries.get(id)), hidden: Boolean(entries.get(id).hiddenByDefault) }));
  const drop = [...shown].filter(id => !result.included.has(id) && !settings.edits?.[id] && now.has(id) && !id.startsWith('added-'))
    .map(id => ({ id, title: label(now.get(id)), section: now.get(id).section, reason: 'Less related to this target, and space is limited.' }));
  const swaps = [];
  for (const id of result.included) {
    if (!shown.has(id) || settings.edits?.[id]) continue;
    const to = picked(entries.get(id));
    const from = picked(now.get(id));
    if (to.length && to.join() !== from.join()) {
      const option = key => entries.get(id).options.find(item => item.id === key)?.text ?? '';
      swaps.push({ id, title: label(entries.get(id)), from, to, lead: option(to[0]), reason: why(entries.get(id)) });
    }
  }
  // What to lead with: the strongest match that made the cut.
  const ranked = plan.match.items.filter(match => result.included.has(match.parent.id) || result.included.has(match.item.id));
  const top = ranked[0];
  const where = top && top.parent !== top.item ? ' (' + (top.parent.name || top.parent.title) + ')' : '';
  const lead = top ? { id: top.parent.id, title: (top.item.name || top.item.title) + where, reason: top.reason, paper: top.paper } : null;
  // Older or weaker work that matches well but stays out unless the user asks for it.
  const consider = plan.match.items.filter(match => match.item.hidden && match.score >= 0.9 && !result.included.has(match.item.id))
    .slice(0, 3).map(match => ({ id: match.item.id, title: match.item.title, reason: match.reason }));
  return { row, plan, result, add, drop, swaps, lead, consider, topics: plan.match.target.top.slice(0, 6) };
}

// New settings for the CV being edited. Entries that automatic selection would already include
// are left to it; only hidden or explicitly excluded ones are pinned, and dropped pins are released.
export function applyRecommendation(settings = {}, recommendation, { keepPages = true } = {}) {
  const visible = { ...settings.visible };
  for (const item of recommendation.add) {
    if (item.hidden || visible[item.id] === false) visible[item.id] = true;
  }
  for (const item of recommendation.drop) {
    if (visible[item.id] === true) delete visible[item.id];
  }
  const picks = { ...settings.picks };
  for (const swap of recommendation.swaps) picks[swap.id] = swap.to;
  const next = { ...settings, visible, picks };
  if (!keepPages) delete next.pages;
  return next;
}
