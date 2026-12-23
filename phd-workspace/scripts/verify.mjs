import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildBrief, compileDraft, countPending, countWords, defaults, docTypes, draftContext, eligibleGRE,
  matchesFor, peersFor, starterState, targetName,
} from '../src/model.mjs';
import {
  academicTitle, bodySections, inspectDirectory, inspectOpening, isSectionPath, looksLikePersonName, monitorStatus, runSweep,
} from '../src/watch.mjs';
import { inspectGreRule } from '../src/admissions.mjs';
import { computeFit, fitWeights } from '../src/fit.mjs';
import {
  aboutPerson, cycleYears, extractPage, findPersonalLinks, homeHostsFor, isAggregator, personalHost, recruitingFor, recruitingStatement, rosterStatement,
} from '../src/expectations.mjs';
import { anchorsFor, auditDraft, depthMeter, factIntegrity, genericOpener, interchangeability } from '../src/audit.mjs';
import {
  complianceChecklist, expectationsFor, forgeIdeas, ideaSeeds, ledgerStatus, markForRewrite, migrateStage, modeFor, whyPhdStatus,
} from '../src/coach.mjs';

function loadData(name) {
  return JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
}

const data = Object.fromEntries(['ranking', 'programs', 'faculty', 'profile'].map(name => [name, loadData(name)]));
const { ranking, programs, faculty, profile } = data;
const policies = loadData('policies');
const programsById = new Map(programs.map(program => [program.id, program]));
const snapshotTime = new Date('2026-12-03T17:00:00Z');

function assertTextFields(entry, fields, label) {
  for (const field of fields) {
    assert.ok(typeof entry[field] === 'string' && entry[field].trim(), `${label} must have ${field}`);
  }
}

function assertIds(entries, label) {
  assert.ok(Array.isArray(entries) && entries.length, `${label} must be populated`);
  const ids = entries.map(entry => entry.id);
  for (const id of ids) assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${label} id ${id}`);
  assert.equal(new Set(ids).size, ids.length, `${label} IDs must be unique`);
  return new Set(ids);
}

function assertIsoDate(value, label) {
  assert.match(value, /^\d{4}-\d{2}-\d{2}$/, `${label} must be an ISO date`);
  assert.equal(new Date(value).toISOString().slice(0, 10), value, `${label} must be a real calendar date`);
}

function assertHttps(value, label) {
  assert.ok(URL.canParse(value), `${label} must be a URL`);
  const url = new URL(value);
  assert.equal(url.protocol, 'https:', `${label} must use HTTPS`);
  assert.ok(url.hostname.includes('.') && !url.username && !url.password && !url.port, `${label} must be a normal public URL`);
}

function assertThemes(entry, themeIds) {
  assert.ok(Array.isArray(entry.themeIds) && entry.themeIds.length, `${entry.id} must have theme IDs`);
  assert.equal(new Set(entry.themeIds).size, entry.themeIds.length, `${entry.id} has duplicate themes`);
  for (const id of entry.themeIds) assert.ok(themeIds.has(id), `${entry.id} references unknown theme ${id}`);
}

test('catalog has a traceable 50-school ranking, valid record shape, and complete joins', () => {
  assertTextFields(ranking, ['name', 'edition', 'methodology', 'url', 'checkedAt'], 'Ranking');
  assertHttps(ranking.url, 'Ranking URL');
  assertIsoDate(ranking.checkedAt, 'Ranking checked date');
  const schoolIds = assertIds(ranking.universities, 'Universities');
  const programIds = assertIds(programs, 'Programs');
  assertIds(faculty, 'Faculty routes');
  const themeIds = assertIds(profile.themes, 'Research themes');
  assertIds(profile.evidence, 'Evidence');
  assert.deepEqual(ranking.universities.map(school => school.rank), Array.from({ length: 50 }, (_, index) => index + 1));
  for (const school of ranking.universities) assertTextFields(school, ['name'], school.id);
  assert.equal(new Set(programs.map(program => program.universityId)).size, 50, 'All ranked schools should have a program under watch');

  for (const program of programs) {
    assertTextFields(program, ['name', 'department', 'field', 'url', 'gre', 'greEvidence', 'checkedAt'], program.id);
    assert.ok(schoolIds.has(program.universityId), `${program.id} references a school outside the ranking`);
    assert.ok([...eligibleGRE, 'required', 'unknown'].includes(program.gre), `${program.id} has an unknown GRE state`);
    assertHttps(program.url, `${program.id} official program URL`);
    if (program.gre !== 'unknown') assertHttps(program.greEvidenceUrl, `${program.id} GRE source URL`);
    if (program.directoryUrl) assertHttps(program.directoryUrl, `${program.id} faculty-directory URL`);
    assertIsoDate(program.checkedAt, `${program.id} verification date`);
    if (program.deadline) {
      assertIsoDate(program.deadline, `${program.id} deadline`);
      assertHttps(program.deadlineUrl || program.url, `${program.id} deadline source URL`);
    }
    if (program.lateNotes) assert.ok(program.deadline, `${program.id} accepts late applications after which date?`);
    if (program.aiPolicyUrl) assertHttps(program.aiPolicyUrl, `${program.id} AI-policy URL`);
    for (const id of program.jointWith ?? []) assert.ok(schoolIds.has(id) && id !== program.universityId, `${program.id} is joint with an unknown school`);
  }
  for (const policy of policies) {
    assert.ok(schoolIds.has(policy.universityId), `${policy.universityId} has an AI policy but no school`);
    assertTextFields(policy, ['scope', 'url'], policy.universityId);
    assertHttps(policy.url, `${policy.universityId} AI-policy URL`);
    for (const id of policy.programIds ?? []) assert.equal(programsById.get(id)?.universityId, policy.universityId, `${id} is not a program of ${policy.universityId}`);
    if (!policy.reviewed) continue;
    assertIsoDate(policy.reviewed.checkedAt, `${policy.universityId} AI-policy date`);
    assert.ok(['prohibited', 'conditional', 'allowed'].includes(policy.reviewed.level), `${policy.universityId} AI-policy level`);
    assert.ok(policy.reviewed.snippets.length, `${policy.universityId} AI policy needs the page’s own words`);
    for (const item of policy.reviewed.snippets) {
      assertTextFields(item, ['text', 'rule'], `${policy.universityId} AI-policy quote`);
      assert.ok(['prohibited', 'required', 'conditional', 'allowed'].includes(item.rule), `${policy.universityId} quote has an unknown rule`);
    }
  }

  for (const person of faculty) {
    assertTextFields(person, ['name', 'title', 'research', 'recruitingEvidence', 'url', 'recruitingUrl', 'checkedAt'], person.id);
    assert.ok(programIds.has(person.programId), `${person.id} references an unknown admissions route`);
    assert.ok(!programIds.has(person.id), `${person.id} has an ID that collides with a program`);
    assert.ok(['confirmed', 'general', 'closed', 'unknown'].includes(person.recruiting), `${person.id} has an unknown recruiting state`);
    assertThemes(person, themeIds);
    assertHttps(person.url, `${person.id} faculty profile URL`);
    assertHttps(person.recruitingUrl, `${person.id} recruiting source URL`);
    assertIsoDate(person.checkedAt, `${person.id} verification date`);
    if (person.movedTo) assert.equal(person.recruiting, 'closed', `${person.id} works at ${person.movedTo} and advises nobody here`);
    assert.ok((person.authorIds ?? []).every(id => /^A\d+$/.test(id)), `${person.id} has a malformed OpenAlex author ID`);
    if (person.recruiting === 'confirmed') {
      const program = programsById.get(person.programId);
      assert.equal(program.cycle, 'Fall 2027', `${person.id} verified route intake`);
      assert.match(person.recruitingEvidence, /\bFall 2027\b/, `${person.id} verified recruiting intake`);
      assert.ok(eligibleGRE.has(program.gre), `${person.id} needs a verified no-GRE admissions route`);
      assert.ok(program.deadline, `${person.id} needs a dated application deadline`);
    }
  }

  assertTextFields(profile, ['name', 'headline', 'summary'], 'Profile');
  for (const theme of profile.themes) assertTextFields(theme, ['label', 'description'], theme.id);
  for (const evidence of profile.evidence) {
    assertTextFields(evidence, ['title', 'kind', 'summary', 'details', 'sourceUrl'], evidence.id);
    assertHttps(evidence.sourceUrl, `${evidence.id} supporting public URL`);
    assertThemes(evidence, themeIds);
    if (evidence.year != null) assert.ok(Number.isInteger(evidence.year) && evidence.year >= 1900 && evidence.year <= 2100, evidence.id);
  }
});

test('GRE policy, recruiting cycle, and local application deadline govern the shortlist', () => {
  assert.deepEqual([...eligibleGRE].sort(), ['notAccepted', 'notRequired', 'optional']);
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  const byId = new Map(rows.map(row => [row.id, row]));
  const active = rows.filter(row => eligibleGRE.has(row.gre) && !row.deadlineClosed && row.recruiting === 'confirmed');
  assert.ok(active.length > 0, 'The dated catalog should have a populated current shortlist');
  assert.ok(active.every(row => row.program.cycle === starterState.preferredCycle));
  assert.equal(byId.get('stanford-stats').gre, 'required');
  assert.equal(byId.get('yifan-peng').recruiting, 'confirmed');
  assert.equal(byId.get('lan-luo').deadlineClosed, true);
  assert.equal(byId.get('yifan-peng').deadlineClosed, false);
  assert.ok(!active.some(row => row.id === 'lan-luo'));

  const laterIntake = matchesFor(data, { ...starterState, preferredCycle: 'Fall 2028' }, {}, snapshotTime);
  const futurePeng = laterIntake.find(row => row.id === 'yifan-peng');
  assert.equal(futurePeng.gre, 'unknown');
  assert.equal(futurePeng.recruiting, 'unknown');

  const changedSeason = {
    ...data,
    faculty: faculty.map(person => person.id === 'yifan-peng'
      ? { ...person, recruitingEvidence: 'The group lists a Spring 2027 doctoral opening.' }
      : person),
  };
  assert.equal(matchesFor(changedSeason, starterState, {}, snapshotTime)
    .find(row => row.id === 'yifan-peng').recruiting, 'unknown');

  const onDeadlineInNewYork = new Date('2027-01-16T04:59:00Z');
  const afterDeadlineInNewYork = new Date('2027-01-16T05:00:00Z');
  assert.equal(matchesFor(data, starterState, {}, onDeadlineInNewYork).find(row => row.id === 'yifan-peng').deadlineClosed, false);
  assert.equal(matchesFor(data, starterState, {}, afterDeadlineInNewYork).find(row => row.id === 'yifan-peng').deadlineClosed, true);

  const checks = { 'program:cornell-systems': { status: 'review' }, 'faculty:yifan-peng': { status: 'review' } };
  const recheckedPeng = matchesFor(data, starterState, checks, snapshotTime).find(row => row.id === 'yifan-peng');
  assert.equal(recheckedPeng.gre, 'review');
  assert.equal(recheckedPeng.recruiting, 'review');
  assert.ok(!eligibleGRE.has(recheckedPeng.gre));
});

test('research overlap ranks evidence, preserves local records, and drives target selection', () => {
  const localEvidence = {
    id: 'verification-private-item', kind: 'Research', title: 'Local verification item',
    summary: 'Local-only evidence for this check.', details: 'Local-only evidence for this check.',
    themeIds: ['health', 'responsible-ai', 'data-systems'],
  };
  const rows = matchesFor(data, {
    ...starterState, localEvidence: [localEvidence], saved: { 'yifan-peng': { stage: 'Planning' } },
  }, {}, snapshotTime);
  const selected = rows.find(row => row.id === 'yifan-peng');
  const programOnly = rows.find(row => row.id === 'stanford-stats');
  assert.ok(selected && programOnly, 'Both advisor and program targets should be present');
  assert.equal(targetName(selected), 'Yifan Peng');
  assert.equal(targetName(programOnly), programOnly.program.name);
  assert.equal(targetName(null), 'Master profile');
  assert.equal(selected.saved.stage, 'Planning');
  assert.deepEqual(new Set(selected.overlap.map(theme => theme.id)), new Set(selected.faculty.themeIds));
  assert.ok(selected.score > programOnly.score);
  assert.equal(selected.evidence.find(item => item.id === localEvidence.id).overlap, 3);
  assert.ok(selected.evidence.every((item, index, evidence) => !index || item.overlap <= evidence[index - 1].overlap));
  assert.ok(!profile.evidence.some(item => item.id === localEvidence.id));
  assert.deepEqual(starterState.localEvidence, []);
});

test('each document offers distinct, editable target and evidence customization', () => {
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  const first = rows.find(row => row.id === 'yifan-peng');
  const second = rows.find(row => row.id === 'xuhai-xu');
  const drafts = Object.fromEntries(docTypes.map(type => [type.id, compileDraft(profile, first, type.id, defaults, type.limit)]));
  assert.equal(new Set(Object.values(drafts)).size, docTypes.length);
  for (const [type, draft] of Object.entries(drafts)) assert.ok(countWords(draft) > 20, `${type} draft should be populated`);
  assert.ok(drafts.cv.startsWith(profile.name));
  assert.ok(drafts.cv.includes('RESEARCH INTERESTS'));
  assert.match(drafts.sop, /Yifan Peng/);
  assert.match(drafts.research, /^Research statement:/);
  assert.match(drafts.outreach, /^Subject: .+\n\nDear Professor Peng,/);
  assert.match(drafts.personal, /Indian Red Cross Society/);
  assert.match(drafts.personal, /\[Add one specific way you would contribute/);
  assert.match(drafts.essay, /\[Paste the exact supplemental prompt/);
  const nextDraft = compileDraft(profile, second, 'sop', defaults, 1_000);
  assert.match(nextDraft, /Xuhai Xu/);
  assert.doesNotMatch(nextDraft, /Yifan Peng/);

  const firstEvidence = draftContext(profile, first, defaults, 'sop')[0];
  const custom = { ...defaults, priority: 'health', depth: 'Concise', omit: [firstEvidence.id] };
  const filtered = draftContext(profile, first, custom, 'sop');
  assert.equal(filtered.length, 2);
  assert.ok(filtered.every(item => item.id !== firstEvidence.id));
  const prompt = 'What experience shaped your current research questions?';
  const motivation = 'I want to make health evidence easier to evaluate.';
  const essay = compileDraft(profile, first, 'essay', { ...custom, prompt, motivation }, 500);
  assert.ok(essay.includes(prompt) && essay.includes(motivation));
  assert.notEqual(compileDraft(profile, first, 'cv', { ...defaults, sections: 'Research first' }, 0), drafts.cv);
  assert.equal(countWords('  three   ordinary words  '), 3);
  assert.equal(countPending('three ordinary words', 2), 1);
});

test('bundled profile contains sourced public data and default drafts omit private/workspace references', () => {
  const disallowed = /(?:\b(?:file|slack):\/\/|(?:[\w.-]+\.)?slack\.com\/|\/Users\/|\/Volumes\/|\bparticipant[_ -]?id\s*[:=])/i;
  assert.doesNotMatch(JSON.stringify(data), disallowed);
  assert.deepEqual(starterState.saved, {});
  assert.deepEqual(starterState.drafts, {});
  assert.deepEqual(starterState.localEvidence, []);

  const target = matchesFor(data, starterState, {}, snapshotTime).find(row => row.id === 'yifan-peng');
  for (const type of docTypes) {
    const draft = compileDraft(profile, target, type.id, defaults, type.limit);
    assert.doesNotMatch(draft, disallowed, type.id);
  }
});

test('official-source monitoring checks contradictory wording and makes new leads reviewable', async () => {
  const optional = { name: 'PhD in Data Science', gre: 'optional' };
  assert.equal(inspectGreRule(['The GRE General Test is optional.'], optional, 'Fall 2027').flag, '');
  assert.match(inspectGreRule(['The GRE General Test is required.'], optional, 'Fall 2027').flag, /required for this PhD\. The tracker says it is optional/);
  const opening = text => inspectOpening([{ ...recruitingStatement(text), url: 'https://lab.example.edu/join' }], { name: 'Rita Example', named: true, expected: 'confirmed', cycle: 'Fall 2027' });
  assert.equal(opening('We are recruiting PhD students for Fall 2027.').flag, '');
  assert.ok(opening('We are not recruiting PhD students for Fall 2027.').flag, 'a closure must reopen a confirmed opening');
  assert.ok(opening('We are recruiting PhD students for Fall 2028.').flag, 'another intake must reopen a confirmed opening');

  const greUrl = 'https://grad.example.edu/admissions';
  const directoryUrl = 'https://grad.example.edu/people';
  const catalog = {
    ranking: { universities: [{ id: 'example', name: 'Example University' }] },
    programs: [{
      id: 'example-ds', universityId: 'example', name: 'PhD in Data Science', department: 'Data Science',
      url: greUrl, greEvidenceUrl: greUrl, directoryUrl, gre: 'optional', checkedAt: '2026-12-03',
    }],
    faculty: [],
  };

  let snapshot;
  let verifyChanges = false;
  const namespace = {
    get: async () => snapshot ? JSON.parse(snapshot) : null,
    put: async (_key, value) => { snapshot = value; },
  };
  const fetchPage = async url => {
    if (url === greUrl) {
      const policy = verifyChanges ? 'required' : 'optional';
      return new Response(`<main><p>The GRE General Test is ${policy}.</p></main>`, { headers: { 'content-type': 'text/html' } });
    }
    assert.equal(url, directoryUrl, 'The monitor should read only catalog URLs');
    const newFaculty = verifyChanges ? '<a href="/people/new-adviser">Rita Example</a>' : '';
    return new Response(`<main><a href="/people/existing-faculty">Maria Test</a>${newFaculty}</main>`, { headers: { 'content-type': 'text/html' } });
  };

  await runSweep(catalog, namespace, snapshotTime.getTime(), fetchPage);
  const baseline = await monitorStatus(namespace, false);
  assert.equal(baseline.configured, true);
  assert.equal(baseline.lastRun, snapshotTime.toISOString());
  assert.equal(baseline.checks['program:example-ds'].status, 'ok');
  assert.deepEqual(baseline.discoveries, []);
  verifyChanges = true;
  await runSweep(catalog, namespace, snapshotTime.getTime() + 3_600_000, fetchPage);
  const updated = await monitorStatus(namespace, false);
  assert.equal(updated.checks['program:example-ds'].status, 'review');
  assert.equal(updated.checks['directory:example-ds'].status, 'review');
  assert.deepEqual(updated.discoveries.map(item => item.label), ['Rita Example']);
  assert.equal('fingerprint' in updated.checks['program:example-ds'], false);
});

test('fit scores follow the rubric and tailoring stays specific to the selected target', () => {
  assert.equal(Object.values(fitWeights).reduce((sum, weight) => sum + weight, 0), 100);
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  for (const row of rows) {
    assert.ok(Number.isFinite(row.score) && row.score >= 0 && row.score <= 100, `${row.id} score`);
    if (row.fit.ratings) for (const value of Object.values(row.fit.ratings)) assert.ok(value >= 0 && value <= 5, `${row.id} rating`);
  }
  const confirmed = rows.filter(row => row.faculty && row.recruiting === 'confirmed' && !row.deadlineClosed).slice(0, 6);
  assert.ok(confirmed.length >= 3, 'Several confirmed advisers should be tailorable');
  const names = new Set(rows.filter(row => row.faculty).map(row => row.faculty.name));
  for (const row of confirmed) {
    const peers = peersFor(rows, row);
    const allowed = new Set([row.faculty.name, ...peers.slice(0, 2).map(peer => peer.faculty.name)]);
    for (const type of ['sop', 'outreach', 'followup', 'research', 'onepager']) {
      const limit = docTypes.find(doc => doc.id === type).limit;
      const draft = compileDraft(profile, row, type, defaults, limit, { peers });
      for (const name of names) if (!allowed.has(name)) assert.ok(!draft.includes(name), `${type} for ${row.id} mentions another adviser, ${name}`);
      if (limit) assert.ok(countWords(draft) <= limit * 1.05, `${type} for ${row.id} stays near its ${limit}-word limit`);
    }
  }
  const lead = computeFit({ themes: profile.themes, evidence: profile.evidence, faculty: { id: 'lead-check', research: 'Survey methodology, total survey error, nonresponse, and evaluating large language models as measurement instruments for public opinion research.' }, program: programsById.get('umd-cs') });
  const unrelated = computeFit({ themes: profile.themes, evidence: profile.evidence, faculty: { id: 'lead-other', research: 'Compiler optimization for heterogeneous hardware, register allocation, and instruction scheduling for embedded processors.' }, program: programsById.get('umd-cs') });
  assert.ok(lead.score > unrelated.score + 15, 'Profile-relevant research must outscore unrelated research');
});

test('profile and drafts keep verified wording and avoid disputed figures', () => {
  const disputed = /200\+ experts|1\.1\s?M|91\.6|\+0\.57|HIPAA[- ]compliant|et al\./i;
  assert.doesNotMatch(JSON.stringify(profile), disputed);
  assert.match(profile.cv.presentations[0].citation, /^Chakravarty, S\., & Shrivastava, N\./);
  assert.match(profile.cv.publications[0].citation, /^Shrivastava, N\., & Srivastava, M\. K\. \(2024\)/);
  for (const position of profile.cv.positions) assertTextFields(position, ['title', 'org', 'dates'], position.title);
  const evidenceIds = new Set(profile.evidence.map(item => item.id));
  for (const person of faculty) for (const bridge of person.bridges ?? []) assert.ok(evidenceIds.has(bridge.evidenceId), `${person.id} bridge evidence`);
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  for (const row of rows.filter(item => item.faculty).slice(0, 12)) {
    for (const type of docTypes) assert.doesNotMatch(compileDraft(profile, row, type.id, defaults, type.limit), disputed, `${type.id} for ${row.id}`);
  }
  const target = rows.find(row => row.id === 'yifan-peng');
  const brief = buildBrief({ profile, target, settings: defaults, context: { peers: peersFor(rows, target) } });
  assert.ok(brief.hook?.text && brief.questions.length >= 2 && brief.stories.length >= 3);
  assert.ok(brief.stories.every(item => !['Education', 'Award', 'Service', 'Teaching'].includes(item.kind)));
  assert.ok(brief.checklist.some(item => item.includes(target.program.deadline)));
});

test('scraper output has a safe, joinable shape', () => {
  let live;
  try { live = JSON.parse(readFileSync(new URL('../data/live/live.json', import.meta.url), 'utf8')); } catch { return; }
  const disallowed = /(?:\b(?:file|slack):\/\/|(?:[\w.-]+\.)?slack\.com\/|\/Users\/|\/Volumes\/)/i;
  assert.doesNotMatch(JSON.stringify(live), disallowed);
  assert.ok(!Number.isNaN(Date.parse(live.generatedAt)), 'generatedAt must be a timestamp');
  assert.ok(Number.isInteger(live.run?.pagesRead));
  const facultyIds = new Set(faculty.map(person => person.id));
  for (const [id, works] of Object.entries(live.works ?? {})) {
    assert.ok(facultyIds.has(id), `works for unknown faculty ${id}`);
    for (const work of works) { assert.ok(work.title?.trim()); if (work.url) assertHttps(work.url, `${id} work URL`); }
  }
  for (const lead of live.leads ?? []) {
    assert.ok(programsById.has(lead.programId), `${lead.id} route`);
    assertHttps(lead.url, `${lead.id} profile`);
    assert.ok(lead.name?.trim() && lead.score >= 0 && lead.score <= 100);
  }
  for (const item of Object.values(live.observations ?? {})) {
    assert.ok(['ok', 'review', 'unreachable', 'skipped'].includes(item.status), `${item.key} status`);
    assertHttps(item.url, `${item.key} source`);
  }
});

test('scraper helpers classify recruiting language and isolate page text', () => {
  const type = text => recruitingStatement(text)?.type ?? null;
  assert.equal(type('We are not recruiting PhD students this year.'), 'closed');
  assert.equal(type('I am recruiting PhD students for Fall 2027.'), 'open');
  assert.equal(type('Prospective PhD students should apply through the department.'), 'general');
  assert.equal(type('Our lab studies survey measurement.'), null);
  const sections = bodySections('<nav><p>Menu</p></nav><main><p>Research interests: survey methodology.</p></main>', true);
  assert.deepEqual(sections, ['Research interests: survey methodology.']);
});

test('directory leads are people with an academic rank, not program or event pages', () => {
  for (const name of ['Irfan Essa', 'Naveena Karusala', 'Mary Ann Smith', 'Juan Carlos de la Cruz', 'Seán O\'Brien', 'Yann LeCun', 'Kristin Hall']) {
    assert.ok(looksLikePersonName(name), name);
  }
  for (const label of ['PhD Program', 'Events Archive', 'News And Events', 'Data Science Institute', 'CPH Core Faculty', 'Meet Our People',
    'Human Computer Interaction', 'Artificial Intelligence']) {
    assert.ok(!looksLikePersonName(label), label);
  }
  assert.equal(academicTitle(['Menu', 'Distinguished Professor']), 'Distinguished Professor');
  assert.equal(academicTitle(['The QE Committee Chair must be a core member of the CPH AGG and from the same home campus as the student.']), '');
  assert.equal(academicTitle(['02/28/2025 – Distinguished Lecturer Dan Weld University of Washington “Intelligence Augmentation for Scientific Researchers”']), '');
  const listing = ['Professor of Computer Science', 'Associate Professor of Statistics', 'Assistant Professor of Sociology', 'Max Palevsky Professor of Sociology; Director, Knowledge Lab'];
  assert.equal(academicTitle(listing), '', 'a page listing several ranked people is not a profile');
  for (const post of ['Research Scientist Emeritus, Survey Center', 'Professor of Statistics Emerita', 'Teaching Professor, Innovation Fellow', 'Assistant Professor of Practice', 'Professor of the Practice',
    'Associate Adjunct Professor', 'CV Adjunct Associate Professor rita@example.edu', 'Visiting Assistant Professor']) {
    assert.equal(academicTitle([post]), '', `${post} takes no PhD students`);
  }
  assert.equal(academicTitle(['Adjunct Professor of Computer Science', 'Professor of Statistics']), 'Professor of Statistics');
  assert.equal(academicTitle(['Professor of Statistics and Adjunct Professor of Computer Science']), 'Professor of Statistics and Adjunct Professor of Computer Science');
  assert.equal(academicTitle(['Distinguished Teaching Professor of Mathematics']), 'Distinguished Teaching Professor of Mathematics', 'an honor, not a teaching post');
  assert.equal(academicTitle(['Title(s) Associate Professor, Medicine']), 'Associate Professor, Medicine');
  assert.equal(academicTitle(['Assistant Professor ,']), 'Assistant Professor');
  assert.ok(isSectionPath('/research/human-computer-interaction') && isSectionPath('/events/events-archive'));
  assert.ok(!isSectionPath('/people/irfan-essa') && !isSectionPath('/research/faculty/jane-doe') && !isSectionPath('/~jdoe'));
  const html = ['/phd-program">PhD Program', '/events/events-archive">Events Archive', '/events/jane-doe-lecture">Jane Doe',
    '/research/human-computer-interaction">Human Computer Interaction', '/people/irfan-essa">Irfan Essa'].map(link => `<a href="${link}</a>`).join('');
  const found = [...inspectDirectory(html, new URL('https://ic.gatech.edu/people')).values()];
  assert.deepEqual(found, [{ label: 'Irfan Essa', url: 'https://ic.gatech.edu/people/irfan-essa' }]);
});

test('recruiting pages: roster listings, cycle ranges and closures', () => {
  assert.deepEqual(cycleYears('2027-2028 PhD Application Cycle'), [2027, 2028]);
  assert.deepEqual(cycleYears('2026–27 application cycle'), [2026, 2027]);
  assert.equal(recruitingStatement('We are recruiting PhD students for Fall 2027.')?.type, 'open');
  assert.deepEqual(recruitingStatement('We are recruiting PhD students for Fall 2027.').cycles, ['Fall 2027']);
  assert.equal(recruitingStatement('I am not taking new PhD students for Fall 2027.')?.type, 'closed');
  assert.equal(recruitingStatement('Undergraduates interested in research should apply through URAP.'), null);
  const roster = ['Faculty Recruiting PhD Students', 'The following faculty are recruiting PhD students for the 2027-2028 PhD Application Cycle.',
    'Name Research area', 'Ahmed Alaa Machine learning for health', 'Bin Yu Statistics and data science'];
  const listed = rosterStatement(roster, 'Ahmed Alaa', 'https://example.edu/recruiting');
  assert.equal(listed?.type, 'open');
  assert.ok(listed.roster && /Ahmed Alaa/.test(listed.listed));
  assert.deepEqual(recruitingFor([listed], 'Fall 2027'), { state: 'current', statement: listed, inferred: true });
  assert.equal(recruitingFor([listed], 'Fall 2029').state, 'otherCycle', 'a range that excludes the intake is another cycle');
  assert.equal(rosterStatement(roster, 'Bin Yu')?.type, 'open', 'short surnames count next to the first name');
  assert.equal(rosterStatement(roster, 'Jane Doe'), null, 'a person the roster does not name gets no statement');
  assert.equal(rosterStatement([...roster, 'Not recruiting this year', 'Jane Doe Epidemiology'], 'Jane Doe')?.type, 'closed');
  const closed = recruitingStatement('I am not taking new PhD students.');
  assert.equal(recruitingFor([closed, { ...listed }], 'Fall 2027').state, 'current', 'an explicit opening for the intake outranks an undated closure');
  assert.equal(recruitingFor([closed], 'Fall 2027').state, 'closedUndated');
});

test('page ownership keeps other labs’ openings and rules off a PI’s record', () => {
  const listing = '<title>Labs | School of Data Science</title><h1>Research Labs</h1><p>Other Lab: we are recruiting PhD students</p>';
  assert.equal(aboutPerson(listing, 'https://datascience.virginia.edu/research/labs', 'Tom Hartvigsen'), false);
  assert.equal(aboutPerson('<title>Tom Hartvigsen</title>', 'https://datascience.virginia.edu/people/tom-hartvigsen', 'Tom Hartvigsen'), true);
  assert.equal(aboutPerson('<title>Language and Cognition Lab</title>', 'https://langcog.stanford.edu/', 'Michael Frank'), true, 'a lab subdomain root is the lab site');
  const homes = homeHostsFor('Michael Frank', ['https://profiles.stanford.edu/michael-frank', 'https://langcog.stanford.edu/']);
  assert.ok(homes.has('langcog.stanford.edu') && !homes.has('profiles.stanford.edu'));
  assert.equal(aboutPerson('<title>Join us</title>', 'https://langcog.stanford.edu/join', 'Michael Frank', homes), true);
  assert.equal(aboutPerson('<title>Join us</title>', 'https://langcog.stanford.edu/join', 'Michael Frank'), false);
  assert.ok(isAggregator('https://openalex.org/A5023888391') && isAggregator('https://scholar.google.com/citations?user=x'));
  assert.ok(!isAggregator('https://datascience.virginia.edu/people/tom-hartvigsen'));
  const html = '<a href="https://alaa-lab.com/">Lab website</a><a href="https://otherlab.org/team">Lab website</a><a href="/people/jane-doe">Jane Doe</a>';
  assert.deepEqual(findPersonalLinks(html, 'https://cph.ucsf.edu/recruiting', 'Ahmed Alaa', 3, { strict: true }).map(link => link.url), ['https://alaa-lab.com/'],
    'from a page listing many people, only links naming the PI are followed');
  assert.equal(findPersonalLinks('<a href="https://otherlab.org/team">Lab website</a>', 'https://profiles.ucsf.edu/ahmed.alaa', 'Ahmed Alaa').length, 1);
  const page = extractPage(['Undergraduates who want to join the lab should apply through URAP.',
    'Prospective PhD students should apply through the Statistics PhD program and mention my name in the statement.'], 'https://x.edu/~a', 'profile');
  assert.ok(page.rules.every(rule => !/URAP/.test(rule.text)), 'an undergraduate route is not a PhD rule');
  assert.deepEqual(page.rules.map(rule => rule.id).sort(), ['applyThrough', 'mentionInSop']);
});

test('audits catch generic openers, name-drops, swappable text and unsourced claims', () => {
  assert.ok(genericOpener('Subject: PhD\n\nDear Professor Peng,\n\nMy name is Namit and I am writing to express my interest.'));
  const works = [{ title: 'Large language models for clinical evidence synthesis', year: 2025, url: 'https://doi.org/10.1/x' }];
  const anchors = anchorsFor({ name: 'Yifan Peng', works });
  const shallow = depthMeter('I have read about Professor Peng and his research.', anchors, { outreach: true });
  assert.deepEqual([shallow.max, shallow.nameDrops, shallow.deep], [1, 1, 0]);
  const deep = depthMeter('In your paper on large language models for clinical evidence synthesis, I would test whether the gains hold when trials report outcomes inconsistently.', anchors, { outreach: true });
  assert.deepEqual([deep.max, deep.deep], [4, 1]);
  const target = { name: 'Yifan Peng', text: 'Large language models for clinical evidence synthesis. Biomedical natural language processing, clinical trials, systematic reviews, retrieval augmented generation for medicine, evidence extraction from randomized trials.' };
  const others = ['Survey methodology, nonresponse bias, interviewer effects.', 'Computational social science, online misinformation, polarization.', 'Causal inference, labor markets, minimum wage.',
    'Environmental health, air pollution exposure, low-cost sensors.', 'Accessibility and assistive technology.', 'Reinforcement learning and robotics.', 'Single-cell sequencing and bioinformatics.',
    'Learning analytics and student dropout.', 'Employee engagement and turnover.', 'Small area estimation with census data.'].map((text, index) => ({ id: `o${index}`, name: `Other ${index}`, text }));
  const generic = 'Dear Professor Peng,\n\nI am very interested in your research. My research interests align with your work and I would love to join your lab. I believe my background makes me a strong fit for your group and that I could contribute to many projects.\n\nBest regards,\nNamit';
  const specific = 'Dear Professor Peng,\n\nYour paper on large language models for clinical evidence synthesis made me wonder whether evidence extraction errors cluster in randomized trials that report outcomes inconsistently. I would test whether retrieval over trial registries reduces those extraction errors when outcomes are reported inconsistently across systematic reviews.\n\nBest regards,\nNamit';
  assert.ok(interchangeability({ text: generic, target, others, anchors }).score >= 60, 'generic praise fits anyone');
  assert.ok(interchangeability({ text: specific, target, others, anchors }).score < 20, 'engagement with one paper is not swappable');
  const facts = factIntegrity({
    text: 'You are currently recruiting PhD students for Fall 2027, so I am writing now. In your 2019 paper “Large language models for clinical evidence synthesis” you showed that extraction can be automated. I improved accuracy by 37% on the benchmark.',
    works, recruiting: { state: 'none' }, profileEvidence: [], anchors, piName: 'Yifan Peng',
  });
  assert.deepEqual(facts.claims.map(claim => `${claim.kind}:${claim.status}`), ['pi:unsourced', 'pi:conflict', 'self:unsourced']);
  const opening = { state: 'current', statement: { text: 'We are recruiting PhD students for Fall 2027.', url: 'https://lab.example.edu/join' }, checkedAt: '2026-12-01' };
  assert.equal(factIntegrity({ text: 'You are recruiting PhD students for Fall 2027.', works, recruiting: opening, anchors }).claims[0].status, 'sourced');
  const generated = 'Large language models can summarize trial evidence quickly, but extraction errors remain common across outcome measures.\n\nI would like to study whether retrieval from registries reduces those errors in practice.';
  const marked = markForRewrite(generated);
  assert.equal((marked.match(/\[APPLICANT TO REWRITE:/g) ?? []).length, 2);
  assert.equal(markForRewrite('Subject: A question\n\nDear Professor Peng,'), 'Subject: A question\n\nDear Professor Peng,');
  const drafted = auditDraft(marked, { type: 'outreach', inserted: [generated] });
  assert.equal(drafted.placeholders, 2);
  assert.ok(drafted.human.ratio < 0.3, 'generated text does not count as the applicant’s');
  const own = auditDraft(specific, { type: 'outreach', target, others, works, inserted: [generated] });
  assert.equal(own.human.ratio, 1);
  assert.equal(own.slop.meter, 'green');
});

test('Coach Mode is the default; program bans and strict PIs lock drafting', () => {
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  const pick = universityId => rows.find(row => row.faculty && row.program.universityId === universityId);
  const cornell = pick('cornell');
  const umich = pick('umich');
  const other = rows.find(row => row.faculty && !policies.some(entry => entry.universityId === row.program.universityId));
  const draftFor = row => ({ draftMode: { [row.id]: true } });
  const cornellExp = expectationsFor(cornell, {}, policies, 'Fall 2027');
  assert.equal(modeFor({ expectations: cornellExp, type: 'sop' }).mode, 'compliance');
  assert.equal(modeFor({ expectations: cornellExp, type: 'sop', prefs: draftFor(cornell), targetKey: cornell.id }).mode, 'compliance', 'Draft Mode cannot override a ban on AI outlines');
  assert.equal(modeFor({ expectations: cornellExp, type: 'outreach' }).mode, 'coach');
  assert.equal(modeFor({ expectations: cornellExp, type: 'cv' }).mode, 'facts');
  const umichMode = modeFor({ expectations: expectationsFor(umich, {}, policies, 'Fall 2027'), type: 'sop', prefs: draftFor(umich), targetKey: umich.id });
  assert.deepEqual([umichMode.mode, umichMode.locked], ['compliance', true]);
  assert.match(umichMode.reasons[0].quote, /\boutline\b/);
  const ucla = pick('ucla');
  const uclaMode = modeFor({ expectations: expectationsFor(ucla, {}, policies, 'Fall 2027'), type: 'sop', prefs: draftFor(ucla), targetKey: ucla.id });
  assert.deepEqual([uclaMode.mode, uclaMode.locked], ['coach', true], 'outlines are allowed there, AI-written text is not');
  const open = expectationsFor(other, {}, policies, 'Fall 2027');
  assert.equal(modeFor({ expectations: open, type: 'sop' }).mode, 'coach', 'an unknown policy is not permission');
  assert.equal(modeFor({ expectations: open, type: 'sop', prefs: draftFor(other), targetKey: other.id }).mode, 'draft');
  const live = { pi: { [other.faculty.id]: { checkedAt: '2026-12-01T00:00:00Z', ai: { level: 'strict', snippets: [{ text: 'Please do not send AI-generated emails.', url: 'https://example.edu/join' }] } } } };
  const strict = modeFor({ expectations: expectationsFor(other, live, policies, 'Fall 2027'), type: 'outreach', prefs: draftFor(other), targetKey: other.id });
  assert.deepEqual([strict.mode, strict.locked], ['coach', true]);
  assert.equal(strict.notice, 'This PI discourages AI-written outreach. I will help you think and structure; the sentences must be yours.');
  const checklist = complianceChecklist({ type: 'outreach', expectations: open, mode: modeFor({ expectations: open, type: 'outreach' }), audit: null, ledger: ledgerStatus({}), why: whyPhdStatus({}) });
  assert.ok(!checklist.ready && checklist.blocking.some(item => item.id === 'reading'), 'reading a paper gates “ready to send”');
  const answer = 'This is an answer of twelve words or more about the paper I read today.';
  assert.equal(ledgerStatus({ p: { answers: { q1: answer, q2: answer, q3: answer, q4: answer }, seconds: 600 } }).done, 1);
  assert.equal(ledgerStatus({ p: { answers: { q1: answer, q2: answer, q3: answer, q4: answer }, seconds: 300 } }).done, 0, 'ten minutes of reading are required');
  const long = Array.from({ length: 26 }, (_, index) => `word${index}`).join(' ');
  assert.ok(whyPhdStatus({ w1: long, w2: long, w3: long, w4: long }).done && !whyPhdStatus({ w1: long }).done);
  assert.deepEqual(['Planning', 'Submitted', 'Sent', undefined].map(migrateStage), ['Idea formed', 'Application submitted', 'Sent', 'Discover']);
  const evidenceIds = new Set(profile.evidence.map(item => item.id));
  for (const seed of ideaSeeds) for (const id of seed.evidenceIds) assert.ok(evidenceIds.has(id), `${seed.id} builds on public evidence ${id}`);
  assert.ok(forgeIdeas({ expectations: open, lens: 'people', evidenceIds }).every(idea => idea.lens === 'people'));
});

test('a refresh of a PI’s own pages outranks the catalog', () => {
  const rows = matchesFor(data, starterState, {}, snapshotTime);
  const unconfirmed = rows.find(row => row.faculty && row.faculty.recruiting !== 'confirmed');
  const confirmed = rows.find(row => row.faculty?.recruiting === 'confirmed');
  const statement = (type, cycles, text) => ({ checkedAt: '2026-12-01T00:00:00Z', recruiting: { statements: [{ type, cycles, text, url: 'https://example.edu/join' }] } });
  const live = { pi: {
    [unconfirmed.faculty.id]: statement('open', ['Fall 2027'], 'We are recruiting PhD students for Fall 2027.'),
    [confirmed.faculty.id]: statement('closed', [], 'I am not taking new PhD students.'),
  } };
  const refreshed = matchesFor(data, starterState, {}, snapshotTime, live);
  const opened = refreshed.find(row => row.id === unconfirmed.id);
  assert.deepEqual([opened.recruiting, opened.recruitingSource, opened.opening.state], ['confirmed', 'live', 'current']);
  const contradicted = refreshed.find(row => row.id === confirmed.id);
  assert.deepEqual([contradicted.recruiting, contradicted.opening.state], ['review', 'closedUndated'], 'a catalog opening the page now contradicts goes to review');
  const later = matchesFor(data, { ...starterState, preferredCycle: 'Fall 2028' }, {}, snapshotTime, live).find(row => row.id === unconfirmed.id);
  assert.notEqual(later.opening.state, 'current', 'an opening for Fall 2027 is not one for Fall 2028');
});

test('sentences that only look like openings are not read as one', () => {
  const type = text => recruitingStatement(text)?.type ?? null;
  assert.equal(type('Fall 2026 My PhD student Maria Teleki is on the academic job market for assistant professor positions starting Fall 2027.'), null, 'a student’s faculty job search');
  assert.equal(type('I am an assistant professor and I am recruiting PhD students for Fall 2027.'), 'open', 'a PI’s own title does not hide an opening');
  assert.equal(type('Positions Held: Dr. Vasant Honavar received his Ph.D. in 1990 from the University of Wisconsin Madison.'), null, 'a biography');
  assert.equal(type('After earning his PH.D. in Psychometrics and Quantitative Psychology, Henry worked as a Postdoctoral Researcher, and he now has open positions.'), null, 'a biography');
  assert.equal(type('I School graduate students and alumni have expertise in data science and are often hired by industry.'), null, '“I School” is not the PI');
  assert.equal(type('I’m often asked what I’m looking for in applications from prospective PhD students.'), 'general');
  assert.equal(type('More than any specific skills, I’m looking for passion and grit to learn from failures.'), null, 'looking for a quality, not for students');
  assert.equal(type('I recruit from the UCSD CSE PhD program and the Data Science PhD program.'), 'general');
  assert.equal(type('If you’re interested in applying for a Ph.D. position, please apply through the PhD programs.'), 'general');
  assert.equal(type('We are planning to hire 2~3 PhD students (Fall 2027) who share our passion.'), 'open');
  assert.equal(type('The PhD deadline for fall is December 15th. (No recruiting for spring admissions.)'), null, 'a spring-only closure');
  assert.equal(type('We periodically seek candidates for post-doctoral fellowships.'), null, 'post-doctoral is not doctoral');
  const stale = recruitingStatement('I will not be taking graduate students this coming cycle (2021-2022), although I plan to take one in the following cycle.');
  assert.equal(stale?.type, 'closed');
  assert.equal(recruitingFor([stale], 'Fall 2027').state, 'none', 'a closure for 2021-2022 says nothing about 2027');
  assert.equal(recruitingFor([recruitingStatement('I am recruiting PhD students (updated March 2023).')], 'Fall 2027').state, 'otherCycle', 'an opening dated years ago is not current');
  const plural = recruitingStatement('I am not recruiting new PhD students in the 2026/27 or 2027/28 admissions cycles.');
  assert.deepEqual(cycleYears(plural.cycleText), [2027, 2028]);
  assert.deepEqual(recruitingFor([plural], 'Fall 2027'), { state: 'closed', statement: plural, inferred: true });
  assert.deepEqual(cycleYears('updated 2026-12'), [], 'a date is not a cycle');
});

test('mentions of openings, hypotheticals and credentials are not openings', () => {
  const type = text => recruitingStatement(text)?.type ?? null;
  assert.equal(type('Unfortunately, I will not be able to respond to most inquiries regarding PhD openings or comment on your applications to my group.'), null, 'an email policy');
  assert.equal(type('For information about PhD positions, see the admissions page.'), null);
  assert.equal(type('I am not accepting emails about PhD positions; please apply through the program.'), null, 'declining email is not a closure');
  assert.equal(type('I receive a large number of requests asking whether my group has openings and whether I can accept a PhD student.'), 'general');
  assert.equal(type('I am not sure if I will take new PhD students this cycle.'), 'general');
  assert.equal(type('Wei-Qi Wei, MD, PhD , Assistant Professor in Biomedical Informatics, is looking to recruit talented postdoctoral researchers.'), null, 'a credential');
  assert.equal(type('If you’re a final-year PhD student interested in a postdoctoral position, please email me your CV.'), null, 'a postdoc call');
  assert.equal(type('Applicants must hold a PhD degree in a quantitative field to join as postdocs.'), null);
  const credited = recruitingStatement('Jane Doe, PhD, is recruiting PhD students for Fall 2027.');
  assert.equal(credited.type, 'open');
  assert.deepEqual(credited.cycles, ['Fall 2027']);
  assert.match(credited.text, /^Jane Doe, PhD, is/, 'the quote stays exact');
  assert.equal(type('We are recruiting undergraduates, masters, PhD, and postdoc researchers.'), 'open', 'a list of levels is not a credential');
  assert.equal(type('I don’t have any PhD openings for Fall 2027.'), 'closed');
  assert.equal(type('We have two openings for PhD students starting Fall 2027.'), 'open');
  assert.equal(type('I am recruiting PhD students for the PhD degree program in Fall 2027.'), 'open');
  assert.equal(type('Dr. Lee is recruiting two PhD students for Fall 2027.'), 'open');
  assert.equal(type('Maria Garcia is currently accepting PhD students.'), 'open', 'a lab page that names its PI');
  assert.equal(type('I won’t be recruiting PhD students for Fall 2027.'), 'closed', 'a contraction negates');
  assert.equal(type('We don\'t have funding to take new PhD students this cycle.'), 'closed');
  assert.equal(type('I don’t know whether I will be recruiting PhD students next year.'), 'general');
  assert.equal(type('Don’t hesitate to reach out about PhD positions.'), null);
  assert.equal(recruitingStatement('We have two openings for PhD students starting Fall 2027.').count, '2');
  const linked = recruitingStatement('Learn More We are recruiting 1-2 self-motivated PhD students in Fall 2027 !');
  assert.equal(linked.text, 'We are recruiting 1-2 self-motivated PhD students in Fall 2027 !', 'a link label is not part of the quote');
  assert.equal(linked.count, '1–2');
  assert.equal(recruitingStatement('We are planning to hire 2~3 PhD students (Fall 2027) who share our passion.').count, '2–3');
  assert.equal(recruitingStatement('I am recruiting two talented and motivated PhD students for Fall 2027.').count, '', 'only adjectives right before the degree count');
  assert.equal(recruitingStatement('After 2 years of PhD study, students join projects; I am recruiting PhD students for Fall 2027.').count, '');
  assert.equal(type('Updates on PhD positions: two positions available in my lab for Fall 2027.'), 'open', 'an available position is offered');
  assert.equal(type('No PhD positions are available in my group for Fall 2027.'), 'closed');
});

test('a department or hospital site is not the PI’s own site', () => {
  const homes = homeHostsFor('Bradley Malin', ['https://www.vumc.org/dbmi/person/bradley-malin-phd']);
  assert.ok(!homes.has('www.vumc.org'), 'a directory profile does not make the whole host theirs');
  assert.equal(aboutPerson('<title>Open Positions | DBMI</title>', 'https://www.vumc.org/dbmi/open-positions', 'Bradley Malin', homes), false);
  assert.equal(aboutPerson('<title>Bradley Malin, PhD</title>', 'https://www.vumc.org/dbmi/person/bradley-malin-phd', 'Bradley Malin', homes), true);
  assert.equal(aboutPerson('<title>PhD Program</title>', 'https://www.cs.jhu.edu/academic-programs/graduate-studies/phd-program/', 'Mark Dredze',
    homeHostsFor('Mark Dredze', ['https://www.cs.jhu.edu/~mdredze/'])), false, 'a department page linked from a PI’s page');
  const lab = homeHostsFor('Xuhai Xu', ['https://www.dbmi.columbia.edu/profile/orson-xu/', 'https://sea-lab.space/joinus/']);
  assert.ok(lab.has('sea-lab.space') && !lab.has('www.dbmi.columbia.edu'), 'the catalog’s recruiting page on a lab domain is theirs');
  assert.equal(aboutPerson('<title>Join us</title>', 'https://sea-lab.space/joinus/', 'Xuhai Xu', lab), true);
  assert.ok(personalHost('https://humanaidesign.org/', 'Nur Yildirim'), 'a lab site their profile links to');
  assert.ok(!personalHost('https://www.microsoft.com/en-us/research/group/fate/', 'Jane Doe'), 'a page deep inside a company site');
  assert.ok(!personalHost('https://sites.google.com/view/some-lab', 'Jane Doe') && !personalHost('https://cs.example.edu/lab', 'Jane Doe'));
});

