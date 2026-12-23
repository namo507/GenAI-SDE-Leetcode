import { migrateStage, pipelineStages } from './coach.mjs';
import { recruitingFor } from './expectations.mjs';
import { computeFit, themeStrength } from './fit.mjs';
import { familyFor } from './lexicon.mjs';
import { settingDefaults } from './tailor.mjs';

export { buildBrief, compileDraft, draftContext, hookOptions, positionings, questionOptions, tailorDocument, topicPhrase } from './tailor.mjs';
export { fitLabels, fitWeights } from './fit.mjs';

export const eligibleGRE = new Set(['notAccepted', 'notRequired', 'optional']);
export const greLabels = {
  notAccepted: 'GRE not considered', notRequired: 'GRE not required', optional: 'GRE optional',
  required: 'GRE required', unknown: 'GRE unverified', review: 'GRE needs review',
};
export const recruitingLabels = {
  confirmed: 'Recruiting confirmed', general: 'General invitation', closed: 'Recruiting closed',
  unknown: 'Recruitment unverified', review: 'Recruiting needs review',
};
export const stages = pipelineStages;
export { migrateStage };
export const docTypes = [
  { id: 'cv', label: 'Academic CV', short: 'CV', limit: 0 },
  { id: 'sop', label: 'Statement of purpose', short: 'SOP', limit: 1000 },
  { id: 'personal', label: 'Personal statement', short: 'Personal', limit: 650 },
  { id: 'research', label: 'Research statement', short: 'Research', limit: 1000 },
  { id: 'essay', label: 'Supplemental essay', short: 'Essay', limit: 500 },
  { id: 'outreach', label: 'Faculty outreach email', short: 'Outreach', limit: 230 },
  { id: 'followup', label: 'Follow-up email', short: 'Follow-up', limit: 170 },
  { id: 'onepager', label: 'Research one-pager', short: 'One-pager', limit: 0 },
];
export const defaults = settingDefaults;
export const starterState = {
  saved: {}, drafts: {}, localEvidence: [], customTargets: [], dismissedLeads: [], prefs: {},
  targetId: '', selectedId: '', preferredCycle: 'Fall 2027',
  // Coaching data (reading ledger, idea notes, Why-PhD answers, voice sample) stays in this browser.
  coach: {}, why: {}, voice: '',
};

export function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function easternToday(now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = type => parts.find(value => value.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** What a refresh found, unless the catalog has been brought in line with the page since. */
const findingFor = (finding, value) => (finding?.status === 'review' && finding.value !== undefined && finding.value === value ? null : finding ?? null);

/**
 * Join faculty, custom targets, and programs into tracker rows with eligibility, recruiting, and fit.
 * `live` carries scraped observations (recent works by faculty id) that refine fit without changing verified facts.
 */
export function matchesFor(data, state, checks = {}, now = new Date(), live = {}) {
  const universities = new Map(data.ranking.universities.map(u => [u.id, u]));
  const programs = new Map(data.programs.map(p => [p.id, p]));
  const evidencePool = [...data.profile.evidence, ...(data.privateEvidence ?? []), ...(state.localEvidence ?? [])];
  const strength = themeStrength(data.profile.themes, evidencePool);
  const people = [...data.faculty, ...(state.customTargets ?? []).map(person => ({ ...person, custom: true }))];
  const matches = people.flatMap(faculty => {
    const program = programs.get(faculty.programId);
    const school = program && universities.get(program.universityId);
    if (!school) return [];
    return [{ id: faculty.id, faculty, program, school }];
  });
  const today = easternToday(now);
  for (const program of data.programs) {
    const school = universities.get(program.universityId);
    if (school) matches.push({ id: program.id, faculty: null, program, school });
  }

  const rows = matches.map(match => {
    const { id, faculty, program } = match;
    const works = faculty ? live.works?.[faculty.id] ?? [] : [];
    const fit = computeFit({ themes: data.profile.themes, evidence: evidencePool, faculty, program, works, strength });
    const themeIds = faculty?.themeIds?.length ? faculty.themeIds : faculty ? fit.focusThemes : [];
    const overlap = themeIds.map(themeId => data.profile.themes.find(theme => theme.id === themeId)).filter(Boolean);
    const evidence = evidencePool.map(item => ({
      ...item, overlap: (item.themeIds ?? []).filter(themeId => overlap.some(theme => theme.id === themeId)).length,
    })).sort((a, b) => b.overlap - a.overlap);
    const greCheck = checks[`program:${program.id}`];
    const recruitingCheck = faculty && checks[`faculty:${faculty.id}`];
    const keyedCycle = /^Fall \d{4}/i.exec(program.cycle ?? '')?.[0];
    const cycleMismatch = keyedCycle && keyedCycle.toLowerCase() !== state.preferredCycle.toLowerCase();
    const greScan = findingFor(live.observations?.[`program:${program.id}`], program.gre);
    const deadlineScan = findingFor(live.observations?.[`deadline:${program.id}`], program.paused ? 'paused' : program.closed ? 'closed' : program.lateNotes && program.deadline < today ? 'late' : program.deadline);
    const gre = [greCheck, greScan].some(check => check?.status === 'review') ? 'review' : cycleMismatch ? 'unknown' : program.gre;
    // A program that takes no applications this cycle, or says its application has closed, is as closed as one whose
    // deadline has passed.
    const paused = !cycleMismatch && (Boolean(program.paused) || deadlineScan?.value === 'paused');
    const applicationsClosed = !cycleMismatch && (Boolean(program.closed) || deadlineScan?.value === 'closed');
    const recruitmentCycle = faculty?.recruitingEvidence?.match(/(?:Fall|Spring) 20\d\d/i)?.[0];
    const passed = !cycleMismatch && /^\d{4}-\d{2}-\d{2}$/.test(program.deadline ?? '') && program.deadline < today;
    // Past its date, but the program says it still considers late applications: neither open nor closed.
    const late = passed && !paused && !applicationsClosed && (Boolean(program.lateNotes) || deadlineScan?.value === 'late');
    const deadlineClosed = paused || applicationsClosed || (passed && !late);
    let recruiting = recruitingCheck?.status === 'review' ? 'review'
      : recruitmentCycle && recruitmentCycle.toLowerCase() !== state.preferredCycle.toLowerCase() ? 'unknown'
      : faculty?.recruiting ?? 'unknown';
    // A refresh that read the PI's own pages outranks the catalog: an explicit opening for the chosen intake confirms,
    // a stated closure closes (or sends a catalog-confirmed opening to review), an undated invitation or an opening they
    // only hope for counts as general.
    const record = faculty ? (faculty.custom ? live.custom?.[faculty.id] : live.pi?.[faculty.id]) : null;
    // Someone who works elsewhere now is not an adviser here, whatever their pages say about openings.
    const moved = faculty?.movedTo ? 'closed' : record?.elsewhere ? 'review' : '';
    const opening = record?.checkedAt && !moved ? recruitingFor(record.recruiting?.statements ?? [], state.preferredCycle) : null;
    let recruitingSource = faculty ? 'catalog' : '';
    if (moved) recruiting = moved;
    else if (opening?.state === 'current' && !opening.limited) { recruiting = 'confirmed'; recruitingSource = 'live'; }
    else if (opening && ['closed', 'closedUndated'].includes(opening.state)) {
      recruiting = faculty.recruiting === 'confirmed' && recruiting !== 'unknown' ? 'review' : 'closed';
      recruitingSource = 'live';
    } else if (opening && ['current', 'undated', 'general'].includes(opening.state) && recruiting === 'unknown') { recruiting = 'general'; recruitingSource = 'live'; }
    return {
      ...match, overlap, evidence, gre, recruiting, recruitingSource, opening, live: record, greCheck, recruitingCheck, deadlineClosed, late, paused, fit, works,
      family: familyFor(program), score: fit.score, saved: state.saved?.[id], custom: Boolean(faculty?.custom),
      greScan, deadlineScan, recruitingScan: (faculty && live.observations?.[`faculty:${faculty.id}`]) ?? null,
    };
  });

  // A program row inherits part of the strength of its best adviser match.
  const bestByProgram = new Map();
  for (const row of rows) {
    if (row.faculty) bestByProgram.set(row.program.id, Math.max(bestByProgram.get(row.program.id) ?? 0, row.fit.score));
  }
  return rows.map(row => {
    if (row.faculty || !bestByProgram.has(row.program.id)) return row;
    const score = Math.max(row.fit.score, Math.round(bestByProgram.get(row.program.id) * 0.85));
    return { ...row, score, fit: { ...row.fit, score } };
  });
}

export function targetName(target) {
  return target?.faculty?.name ?? target?.program?.name ?? 'Master profile';
}

export function peersFor(rows, target) {
  if (!target) return [];
  return rows.filter(row => row.faculty && row.program.id === target.program.id && row.id !== target.id)
    .sort((a, b) => b.score - a.score);
}

export function countPending(draft, limit) {
  return Math.max(0, countWords(draft) - limit);
}

function removeEnd(text) {
  return text.trim().replace(/[.!?]+$/, '');
}

export function shorten(text, maxLength = 146) {
  return text?.length > maxLength ? `${removeEnd(text.slice(0, maxLength).replace(/\s+\S*$/, ''))}…` : text;
}

export function daysLeft(deadline, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline ?? '')) return null;
  const today = easternToday(now);
  return Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}
