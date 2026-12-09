import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildBrief, compileDraft, countPending, countWords, defaults, docTypes, draftContext, eligibleGRE,
  matchesFor, peersFor, starterState, targetName,
} from '../src/model.mjs';
import {
  academicTitle, bodySections, inspectDirectory, inspectGre, inspectRecruiting, isSectionPath, looksLikePersonName,
  monitorStatus, recruitingSignal, runSweep,
} from '../src/watch.mjs';
import { computeFit, fitWeights } from '../src/fit.mjs';

function loadData(name) {
  return JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
}

const data = Object.fromEntries(['ranking', 'programs', 'faculty', 'profile'].map(name => [name, loadData(name)]));
const { ranking, programs, faculty, profile } = data;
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
  assert.equal(inspectGre(['The GRE General Test is optional.'], 'optional').flag, '');
  assert.match(inspectGre(['The GRE General Test is required.'], 'optional').flag, /conflict/i);
  assert.match(inspectRecruiting(['We are not recruiting PhD students for Fall 2027.'], 'confirmed', 'Fall 2027').flag, /closed/i);
  assert.match(inspectRecruiting(['We are recruiting PhD students for Fall 2028.'], 'confirmed', 'Fall 2027').flag, /cycle-specific/i);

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
  assert.equal(recruitingSignal(['We are not recruiting PhD students this year.']), 'closed');
  assert.equal(recruitingSignal(['I am recruiting PhD students for Fall 2027.']), 'open');
  assert.equal(recruitingSignal(['Prospective PhD students should apply through the department.']), 'general');
  assert.equal(recruitingSignal(['Our lab studies survey measurement.']), '');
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
  assert.ok(isSectionPath('/research/human-computer-interaction') && isSectionPath('/events/events-archive'));
  assert.ok(!isSectionPath('/people/irfan-essa') && !isSectionPath('/research/faculty/jane-doe') && !isSectionPath('/~jdoe'));
  const html = ['/phd-program">PhD Program', '/events/events-archive">Events Archive', '/events/jane-doe-lecture">Jane Doe',
    '/research/human-computer-interaction">Human Computer Interaction', '/people/irfan-essa">Irfan Essa'].map(link => `<a href="${link}</a>`).join('');
  const found = [...inspectDirectory(html, new URL('https://ic.gatech.edu/people')).values()];
  assert.deepEqual(found, [{ label: 'Irfan Essa', url: 'https://ic.gatech.edu/people/irfan-essa' }]);
});
