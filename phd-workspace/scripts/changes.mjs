// What a refresh found that the one before it had not: for the tracker's notices and for data/live/CHANGES.md.
import { openingFor, recruitingFor } from '../src/expectations.mjs';
import { newPapers } from '../src/papers.mjs';

/** "Emma J. Pierson" and "Hal Daumé III" are listed without the initial or the suffix elsewhere. */
export const nameKey = name => name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').split(' ')
  .filter(part => part.length > 1 && !/^(?:jr|sr|ii|iii|iv|phd|md)$/.test(part)).join(' ');

/** One person can sit under two programs (a CS and an iSchool listing): people are counted, not records. */
export function eachPerson(faculty) {
  const seen = new Set();
  return faculty.filter(({ name }) => !seen.has(nameKey(name)) && seen.add(nameKey(name)));
}

const isClosed = state => state === 'closed' || state === 'closedUndated';

/** Compares the results of a refresh with those of the previous one. Both have the shape of data/live/live.json. */
export function changesSince(previous, live, faculty, cycle) {
  const changes = { openings: [], closures: [], statementChanges: [], strictAi: [], newLeads: [], newPapers: [] };
  for (const person of eachPerson(faculty.filter(({ id }) => live.pi[id]?.checkedAt === live.generatedAt))) {
    const { id, name } = person;
    const earlier = previous.pi?.[id];
    const before = recruitingFor(earlier?.recruiting?.statements ?? [], cycle);
    const { state, statement } = openingFor(person, live.pi[id], cycle);
    if (state === 'current' && before.state !== 'current') changes.openings.push({ id, name, text: statement.text, url: statement.url });
    else if (isClosed(state) && !isClosed(before.state)) changes.closures.push({ id, name, text: statement.text, url: statement.url });
    else if (statement?.text && before.statement?.text && statement.text !== before.statement.text) {
      changes.statementChanges.push({ id, name, before: before.statement.text, after: statement.text, url: statement.url });
    }
    if (live.pi[id].ai?.level === 'strict' && earlier?.ai?.level !== 'strict') changes.strictAi.push({ id, name });
  }
  // Papers that came from another author record were never this person's, so a corrected list is not news.
  const sameRecord = ({ id }) => !previous.authors?.[id] || previous.authors[id] === live.authors[id];
  for (const { id, name } of eachPerson(faculty.filter(person => previous.works?.[person.id]?.length && sameRecord(person)))) {
    for (const { title, year, url } of newPapers(live.works[id], previous.works[id], previous.worksCheckedAt?.[id])) changes.newPapers.push({ id, name, title, year, url });
  }
  const listed = new Set((previous.leads ?? []).map(lead => lead.url));
  changes.newLeads = live.leads.filter(lead => !listed.has(lead.url)).map(({ name, programId, score, url }) => ({ name, programId, score, url }));
  return changes;
}

const MAX_PAPERS = 40;

/** The same in a form to read, saved as data/live/CHANGES.md. */
export function changesReport(live, { label, scope, worksMaxAgeDays, programName }) {
  const { run, changes } = live;
  const list = (items, line) => (items.length ? items.map(item => `- ${line(item)}`) : ['- None']);
  const quoted = item => `${item.name}: “${item.text}” (${item.url})`;
  const more = changes.newPapers.length - MAX_PAPERS;
  return [
    `# ${label} ${live.generatedAt.slice(0, 16).replace('T', ' ')} UTC${run.cancelled ? ' (cancelled early)' : ''}`, '',
    `Scope: ${scope} · intake ${run.cycle}.`,
    `Pages read: ${run.pagesRead}. Unreachable: ${run.failures}. Skipped by robots.txt: ${run.skippedByRobots}. Links followed: ${run.linksFollowed}.`,
    `Admissions pages checked: ${run.programsChecked}. PI records refreshed: ${run.piProfiles}. Directories scanned: ${run.directoriesChecked}. Profiles read: ${run.profilesRead}. Paper lists fetched from OpenAlex: ${run.worksRefreshed}; already current (checked within ${worksMaxAgeDays} day${worksMaxAgeDays === 1 ? '' : 's'}): ${run.worksCurrent}.`,
    `PIs with an explicit ${run.cycle} opening (on their own pages or a program’s recruiting roster): ${run.openingsForCycle}.`, '',
    '## New openings for this intake', ...list(changes.openings, quoted), '',
    '## Closures', ...list(changes.closures, quoted), '',
    '## Changed recruiting wording', ...list(changes.statementChanges, item => `${item.name}: now “${item.after}” (${item.url})`), '',
    '## Needs review', ...list(Object.values(live.observations).filter(item => item.status === 'review'), item => `${item.label}: ${item.message} (${item.url})`), '',
    '## New faculty leads', ...list(changes.newLeads, lead => `${lead.name} (${programName(lead.programId)}, fit ${lead.score}): ${lead.url}`), '',
    '## New papers', ...list(changes.newPapers.slice(0, MAX_PAPERS), item => `${item.name}: ${item.title} (${item.year})`), ...(more > 0 ? [`- … and ${more} more in the tracker`] : []), '',
  ];
}
