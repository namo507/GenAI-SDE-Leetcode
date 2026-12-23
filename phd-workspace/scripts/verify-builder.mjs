// Run with node --test phd-workspace/scripts/verify-builder.mjs. Covers the dated work record,
// the CV builder's choices, the guideline checks, instant recommendations and the matcher.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchesFor, starterState } from '../src/model.mjs';
import { conceptById, conceptIds } from '../src/concepts.mjs';
import { bestPairings, matchWork } from '../src/match.mjs';
import { byRecency, categoryOrder, monthKey, storyItems, workById, workItems } from '../src/work.mjs';
import { cvRecord, datedSections, entryRecency } from '../src/cv/record.mjs';
import { composeCV, cvRules, groupProjects, masterTarget, prepareCV } from '../src/cv/tailoring.mjs';
import { checkCV, checkCounts } from '../src/cv/checks.mjs';
import { applyRecommendation, recommendFor } from '../src/cv/recommend.mjs';
import { compileDraft, defaults, peersFor } from '../src/model.mjs';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const raw = name => readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8');
const data = Object.fromEntries(['ranking', 'programs', 'faculty', 'profile'].map(key => [key, load(key)]));
const { profile } = data;
const guidance = load('cv-guidance');
const rows = matchesFor(data, starterState, {}, new Date('2026-12-03T17:00:00Z'));
const targets = new Map(rows.map(row => [row.id, row]));
const master = masterTarget();
const contact = 'applicant@example.edu';

function build(row, settings = {}) {
  const rules = cvRules(row, guidance);
  const plan = prepareCV({ profile, row, rules, settings });
  const result = composeCV({ plan, settings, profile, row, rules, contact });
  const checks = checkCV({ result, plan, settings, row, rules, expectations: null, confirmed: {} });
  return { rules, plan, result, checks };
}
const printed = (result, id) => result.document.sections.flatMap(section => section.entries).find(entry => entry.id === id);

test('the work record is complete, dated and linked to evidence and concepts', () => {
  const ids = workItems.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length, 'work ids are unique');
  const evidence = new Set(profile.evidence.map(item => item.id));
  const bulletIds = [];
  for (const item of workItems) {
    assert.ok(item.title?.trim() || item.name?.trim(), item.id + ' has a title');
    if (item.entry) {
      assert.ok(workById.has(item.entry), item.id + ' points to a real parent');
      assert.ok(!item.bullets?.length, item.id + ' is a story, not a CV entry');
    } else {
      assert.ok(monthKey(item.start) > 0, item.id + ' has a start month');
      assert.ok(item.end === 'present' || monthKey(item.end) >= monthKey(item.start), item.id + ' ends after it starts');
      assert.ok(categoryOrder.includes(item.category) || item.section !== 'projects', item.id + ' projects have a category');
    }
    for (const id of item.concepts ?? []) assert.ok(conceptById.has(id), `${item.id} concept ${id}`);
    assert.ok(item.plain?.trim(), item.id + ' explains itself in plain words');
    for (const bullet of item.bullets ?? []) {
      bulletIds.push(bullet.id);
      if (bullet.as) assert.ok(evidence.has(bullet.as) || workById.has(bullet.as), `${bullet.id} as ${bullet.as}`);
      for (const id of bullet.on ?? []) assert.ok(conceptIds.includes(id), `${bullet.id} on ${id}`);
      assert.ok(bullet.text.length <= 200, `${bullet.id} fits in two printed lines`);
      assert.ok(!/—/.test(bullet.text), `${bullet.id} has no em dash`);
      assert.ok(!/^(?:I|We|My|Our)\b/.test(bullet.text), `${bullet.id} starts with a verb`);
    }
  }
  assert.equal(new Set(bulletIds).size, bulletIds.length, 'bullet ids are unique');
});

test('figures that conflict with the source documents stay out of the record and the profile', () => {
  const disputed = [/200\+\s*experts/i, /\b1\.1\s?M\b/, /91\.6/, /\+0\.57/, /HIPAA[- ]compliant/i, /TabPFN/i, /129,572/, /72\.3\s?%/];
  for (const name of ['work', 'profile']) for (const pattern of disputed) assert.ok(!pattern.test(raw(name)), `${name}.json matches ${pattern}`);
  const aapor = cvRecord(profile).find(entry => entry.id === 'aapor-sentiment');
  assert.match(aapor.details[0], /^Chakravarty, S\., & Shrivastava, N\./, 'AAPOR keeps the first author first');
});

test('stories and every dated CV section read newest first', () => {
  const stories = storyItems();
  const top = stories.filter(item => !item.entry);
  for (let i = 1; i < top.length; i++) assert.ok(byRecency(top[i - 1], top[i]) <= 0, `${top[i - 1].id} before ${top[i].id}`);
  stories.forEach((item, i) => { if (item.entry) assert.ok(stories.slice(0, i).some(prior => prior.id === item.entry), `${item.id} follows its parent`); });
  for (const row of [master, targets.get('diyi-yang'), targets.get('uchicago-stats'), targets.get('yifan-peng')]) {
    const { result } = build(row);
    for (const section of result.document.sections.filter(section => datedSections.has(section.id))) {
      let previous = null;
      for (const entry of section.entries) {
        if (entry.groupStart) previous = null;
        const key = entryRecency(entry);
        if (previous && !entry.date && !key[0]) continue;
        if (previous) assert.ok(previous[0] > key[0] || (previous[0] === key[0] && previous[1] >= key[1]), `${row.id}: ${section.id} order at ${entry.id}`);
        previous = key;
      }
    }
  }
});

test('the master CV holds every role, paper and main project and passes its own checks', () => {
  const { result, checks, plan } = build(master);
  for (const id of ['usc-developmental-data', 'umd-ckan', 'michigan-geospatial', 'jpsm-course-support', 'legistify-ml', 'accenture-security',
    'ircs-web', 'nonresponse-simulation', 'aapor-sentiment', 'springer-supply-chain', 'psid-question-selection']) {
    assert.ok(result.included.has(id), 'master includes ' + id);
  }
  assert.ok(result.preview.fits, 'master fits its pages');
  const counts = checkCounts(checks);
  assert.equal(counts.fail, 0, 'no failing checks: ' + checks.filter(c => c.level === 'fail').map(c => c.id).join(', '));
  assert.ok(checks.some(check => check.id === 'facts' && check.level === 'pass'));
  assert.ok(!checks.some(check => check.id.startsWith('team-aapor')), 'a citation already credits co-authors');
  // Projects are grouped by category on the master CV, and no group heading ends up empty.
  const projects = groupProjects(plan.sections.find(section => section.id === 'projects').entries, 'on');
  assert.ok(projects.filter(entry => entry.groupStart).length >= 3);
});

test('bullet choices: check-first bullets are never automatic, picks print in the chosen order', () => {
  const { plan } = build(master, { pages: 7, visible: { 'reddit-stance-classification': true, 'ircs-web': true } });
  for (const entry of plan.sections.flatMap(section => section.entries)) {
    for (const option of entry.options ?? []) if (option.check) assert.ok(!option.auto, `${option.id} is not suggested automatically`);
  }
  const usc = plan.sections.flatMap(section => section.entries).find(entry => entry.id === 'usc-developmental-data');
  const chosen = ['usc-platform', 'usc-pipelines'];
  const { result } = build(master, { picks: { 'usc-developmental-data': chosen } });
  const texts = printed(result, 'usc-developmental-data').bullets.map(bullet => bullet.text);
  assert.deepEqual(texts, chosen.map(id => usc.options.find(option => option.id === id).text));
});

test('hidden items stay optional unless the target or the applicant asks for them', () => {
  const { result } = build(master);
  for (const item of workItems.filter(item => item.hidden && !item.entry)) assert.ok(!result.included.has(item.id), item.id + ' is off by default');
  const pinned = build(master, { visible: { 'bits-lexnet': true } });
  assert.ok(pinned.result.included.has('bits-lexnet'));
  assert.ok(pinned.checks.some(check => check.id === 'weak-item-bits-lexnet' && check.level === 'info'), 'pinning older work explains the trade-off');
});

test('guideline checks catch conflicting figures, personal data and first person', () => {
  const edits = { 'usc-developmental-data': { title: 'Institute for Mind and Brain, University of South Carolina', date: 'May 2026 – present', subtitle: 'Data Scientist II',
    details: '', bullets: 'Built a TabPFN benchmark for my lab.\nResponsible for pipelines.' } };
  const { checks } = build(master, { edits, visible: { 'usc-developmental-data': true }, contact: 'Date of birth: 1 Jan 2000 | x@y.edu' });
  const ids = new Set(checks.map(check => check.id));
  assert.ok(ids.has('fact-tabpfn'), 'TabPFN is flagged');
  assert.ok(checks.find(check => check.id === 'fact-tabpfn').level === 'fail');
  assert.ok([...ids].some(id => /personal/.test(id)), 'personal data is flagged');
  assert.ok([...ids].some(id => /first-person|weak/.test(id)), 'first person and weak openings are flagged');
});

test('matching pairs each target with the right work and never repeats one reason down the page', () => {
  const yang = matchWork(targets.get('diyi-yang'));
  assert.deepEqual(yang.items.slice(0, 2).map(match => match.item.id).sort(), ['aapor-sentiment', 'psid-question-selection']);
  assert.ok(yang.items[0].bridge && yang.items[0].paper.level === 'reviewed');
  const stats = matchWork(targets.get('uchicago-stats'));
  const top = stats.items.slice(0, 6).map(match => match.item.id);
  assert.ok(top.includes('nonresponse-simulation'), 'the imputation paper ranks high for a statistics committee');
  for (const row of [targets.get('diyi-yang'), targets.get('yifan-peng'), targets.get('uchicago-stats')]) {
    const result = matchWork(row);
    const pairs = bestPairings(result, 3);
    assert.equal(new Set(pairs.map(pair => pair.parent.id)).size, pairs.length, 'one pairing per role');
    for (const match of result.items) {
      assert.ok(!/—|connects (?:directly|closely)|aligns with|delve|leverage|pivotal/i.test(match.reason), match.reason);
      // Papers found by word overlap are never described as being about anything.
      if (match.paper && match.paper.level !== 'reviewed') assert.ok(!match.reason.includes(match.paper.title), 'no claim about an unreviewed paper');
    }
  }
});

test('instant recommendation: applying it once leaves nothing to change, and tailoring keeps master edits', () => {
  const base = build(master);
  for (const id of ['diyi-yang', 'uchicago-stats', 'xuhai-xu']) {
    const row = targets.get(id);
    if (!row) continue;
    const rules = cvRules(row, guidance);
    const rec = recommendFor({ profile, row, rules, settings: {}, current: base, contact });
    assert.ok(rec.lead, id + ' has something to lead with');
    assert.ok(rec.topics.length > 0);
    const edits = { 'umd-ckan': { title: 'Edited heading', date: '', subtitle: '', details: '', bullets: 'Kept my own bullet.' } };
    const next = applyRecommendation({ edits }, rec, { keepPages: false });
    const tailored = build(row, next);
    assert.ok(tailored.result.preview.fits, id + ' tailored CV fits');
    assert.equal(checkCounts(tailored.checks).fail, 0, id + ': ' + tailored.checks.filter(c => c.level === 'fail').map(c => c.id).join(', '));
    assert.deepEqual(next.edits, edits, 'edits carry over');
    const again = recommendFor({ profile, row, rules, settings: next, pages: next.pages, current: tailored, contact, own: true });
    assert.equal(again.add.length + again.drop.length + again.swaps.length, 0, id + ' second recommendation is empty');
  }
});

test('drafts lead with the best-matched work and avoid stock phrasing', () => {
  const banned = /\bdelv|\bleverag|\bpivotal\b|\brobust\b|\bshowcas|\bunderscor|\baligns? with\b|connects (?:directly|closely)|\btapestr|I hope this (?:email )?finds you/i;
  for (const id of ['diyi-yang', 'yifan-peng', 'uchicago-stats', 'david-jurgens-cse']) {
    const row = targets.get(id);
    if (!row) continue;
    const peers = peersFor(rows, row);
    for (const type of ['sop', 'outreach']) {
      const text = compileDraft(profile, row, type, defaults, 0, { peers });
      assert.ok(!banned.test(text), `${type} for ${id}: ${text.match(banned)?.[0]}`);
      assert.ok(!/—/.test(text.replace(/\[[^\]]*\]/g, '')), `${type} for ${id} has no em dash`);
      assert.ok(!/I have read|I read your/i.test(text), `${type} for ${id} never claims a paper was read`);
    }
  }
  const sop = compileDraft(profile, targets.get('diyi-yang'), 'sop', defaults, 0, { peers: peersFor(rows, targets.get('diyi-yang')) });
  assert.match(sop, /I need to learn/, 'the closing admits what is left to learn');
  assert.match(sop, /I would model the measurement error/, 'a reviewed link reads as a first-person plan');
});
