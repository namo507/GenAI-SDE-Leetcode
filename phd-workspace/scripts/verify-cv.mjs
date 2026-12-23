// Run with node phd-workspace/scripts/verify-cv.mjs. All fixtures and exports stay in memory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { matchesFor, starterState } from '../src/model.mjs';
import { cvRecord, sectionNames } from '../src/cv/record.mjs';
import { composeCV, cvRules, editFields, prepareCV, promptPageLimit } from '../src/cv/tailoring.mjs';
import { layout, pdf } from '../src/cv/folio-pdf.mjs';
import { docx, latex, plainText } from '../src/cv/folio-exports.mjs';

const load = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const data = Object.fromEntries(['ranking', 'programs', 'faculty', 'profile'].map(key => [key, load(key)]));
const { profile } = data;
const guidance = load('cv-guidance');
const targets = new Map(matchesFor(data, starterState).map(row => [row.id, row]));
const record = cvRecord(profile);
const sources = new Map(record.map(item => [item.id, item]));
const entries = document => document.sections.flatMap(section => section.entries);

function draft(id, settings = {}, localEvidence = [], reference) {
  const row = targets.get(id);
  const rules = cvRules(row, guidance);
  const input = { profile, row, settings, rules, localEvidence, reference };
  const plan = prepareCV(input);
  return { rules, plan, ...composeCV({ ...input, plan }) };
}

test('each program has sourced guidance and every record links its themes to the right bullet', () => {
  assert.deepEqual(Object.keys(guidance).sort(), data.programs.map(p => p.id).sort());
  for (const [id, guide] of Object.entries(guidance)) {
    const url = new URL(guide.url);
    assert.equal(url.protocol, 'https:', id);
    assert.ok(url.hostname.endsWith('.edu') || url.hostname === 'umtc.catalog.prod.coursedog.com', id);
    assert.ok(guide.note.trim(), id);
    assert.ok((guide.emphasis ?? []).every(section => Object.hasOwn(sectionNames, section)), id);
    if (guide.maxPages != null) assert.ok(Number.isInteger(guide.maxPages) && guide.maxPages > 0, id);
  }
  assert.equal(sources.size, record.length);
  const evidence = new Map(profile.evidence.map(item => [item.id, item]));
  for (const item of record) {
    assert.ok(item.id && sectionNames[item.section]);
    if (item.bulletThemes) assert.equal(item.bulletThemes.length, item.bullets.length, item.id);
    for (const id of item.bulletIds ?? []) assert.ok(evidence.has(id), id);
  }
  assert.deepEqual(sources.get('jpsm-course-support').bulletThemes[0], evidence.get('privacy-instruction').themeIds);
  assert.deepEqual(sources.get('springer-supply-chain').details, profile.cv.publications.filter(p => !p.status).map(p => p.citation));
  assert.equal(sources.get('nonresponse-simulation').section, 'working');
  assert.equal(sources.get('aapor-sentiment').section, 'presentations');
});

test('every catalog PI and committee fits its default pages with only recorded facts', () => {
  const original = structuredClone(profile);
  assert.equal(targets.size, data.programs.length + data.faculty.length);
  for (const [id, row] of targets) {
    const { rules, document, preview, plan, error, included, trimmed } = draft(id);
    assert.equal(error, undefined, id);
    assert.equal(rules.url, guidance[row.program.id].url, id);
    assert.ok(preview.fits && preview.pages.length <= plan.pages && preview.fontSize >= 10, id);
    assert.ok(included.has('umd-survey-ms') && included.has('bits-engineering'), id);
    assert.ok(trimmed.every(key => !included.has(key)), id);
    assert.equal(included.size, entries(document).length, id);
    for (const entry of entries(document)) {
      const source = sources.get(entry.id);
      assert.equal(entry.section, source.section, id);
      if (row.program.id === 'umn-cs' && entry.id === 'skills-2') {
        assert.match(entry.title, /Programming languages/);
      } else assert.equal(entry.title, source.title, id);
      assert.equal(entry.date, source.date, id);
      for (const bullet of entry.bullets) {
        assert.ok(source.bullets.includes(bullet.text), id + ' added an unsupported claim');
        assert.ok(bullet.metrics.every(metric => bullet.text.includes(metric)), id);
      }
    }
    for (const page of preview.pages) {
      const body = page.rows.filter(line => line.id);
      assert.ok(body.length && !body.at(-1).rule, id + ' orphaned heading');
      assert.ok(page.rows.every(line => line.top >= 0 && line.top + line.height <= 792), id);
    }
  }
  assert.deepEqual(profile, original);
});

test('published ceilings clamp longer requests and editorial targets can be changed', () => {
  for (const [id, cap] of [['cmu-info-systems', 2], ['osu-cse', 2], ['purdue-cit', 5]]) {
    assert.equal(draft(id, { pages: 6 }).plan.pages, cap);
  }
  assert.equal(draft('stanford-cs').plan.pages, 2);
  assert.equal(draft('psu-informatics').plan.pages, 3);
  assert.equal(draft('purdue-cit').plan.pages, 2);
  assert.equal(draft('uchicago-stats', { pages: 4 }).plan.pages, 4);
  assert.deepEqual(draft('cmu-info-systems').missing, []);
  for (const id of ['cmu-info-systems', 'uf-cs', 'uf-rem', 'uf-hobi-bmi', 'ucsb-cs', 'osu-biostat', 'princeton-cs']) {
    const { document, rules } = draft(id);
    assert.ok(rules.completeWork);
    const roles = entries(document).filter(entry => entry.allRoles && entry.section !== 'service');
    assert.equal(roles.length, profile.cv.positions.length, id);
    assert.ok(roles.every(entry => entry.date && entry.subtitle && entry.bullets.length), id);
  }
});

test('portal notes influence Auto only when a CV length is unambiguous', () => {
  assert.equal(promptPageLimit('CV: up to two pages. Submit a one-page SOP.'), 2);
  assert.equal(promptPageLimit('Submit a 1–3 page résumé.'), 3);
  assert.equal(promptPageLimit('CV must not exceed one page.'), 1);
  assert.equal(promptPageLimit('A 1-page statement of purpose, plus your CV.'), null);
  assert.equal(promptPageLimit('A two-page CV minimum.'), null);
  assert.equal(promptPageLimit('CV: 2 pages minimum.'), null);
  assert.equal(promptPageLimit('Upload a one-page CV or a two-page CV.'), null);
  const settings = { prompt: 'A two-page SOP and a one-page CV.' };
  assert.equal(draft('stanford-cs', settings).plan.pages, 1);
  assert.equal(draft('stanford-cs', { ...settings, pages: 3 }).plan.pages, 3);
  assert.equal(draft('osu-cse', { prompt: 'CV max 4 pages', pages: 4 }).plan.pages, 2);
});

test('Rackham headings stay target-specific and own-writing programs start with factual labels', () => {
  const umid = '12345678';
  const rackham = draft('umich-cse', { umid }).document;
  assert.ok(rackham.headline.includes(targets.get('umich-cse').program.name));
  assert.match(rackham.headline, /Curriculum Vitae.*UMID 12345678/);
  assert.doesNotMatch(draft('umich-cse').document.headline, /UMID/);
  assert.doesNotMatch(plainText(draft('stanford-cs', { umid }).document), /12345678/);
  for (const id of ['harvard-cs', 'stanford-epi', 'msu-information-media', 'northwestern-cs', 'umich-cse', 'vanderbilt-dbmi']) {
    const { document, rules } = draft(id);
    assert.ok(rules.ownWriting, id);
    assert.equal(document.summary, '', id);
    assert.ok(entries(document).every(entry => !entry.bullets.length), id);
  }
});

test('verbatim reference bullets are optional on open routes and exclusive on restricted routes', () => {
  const id = 'usc-developmental-data';
  const original = 'Applicant’s own study description.';
  const reference = { bullets: { [id]: [original] } };
  const normal = draft('stanford-cs', {}, [], reference);
  assert.ok(!plainText(normal.document).includes(original));
  const optedIn = draft('stanford-cs', { useOriginal: true }, [], reference);
  assert.ok(plainText(optedIn.document).includes(original));
  const restricted = draft('harvard-cs', { useOriginal: false }, [], reference);
  assert.deepEqual(entries(restricted.document).flatMap(e => e.bullets.map(b => b.text)), [original]);
});

test('switching from committee to a PI uses reviewed bridges without changing the committee draft', () => {
  const committee = draft('stanford-cs');
  const pi = draft('diyi-yang');
  assert.notEqual(pi.document.summary, committee.document.summary);
  assert.notDeepEqual(pi.included, committee.included);
  for (const { evidenceId } of targets.get('diyi-yang').faculty.bridges) {
    assert.ok(entries(pi.document).some(entry => entry.hit && entry.id === evidenceId), evidenceId);
  }
  assert.notEqual(pi.document.summary, draft('yifan-peng').document.summary);
  assert.equal(plainText(draft('stanford-cs').document), plainText(committee.document));
});

test('terms and prompts rank existing projects without turning requested numbers or skills into claims', () => {
  const settings = {
    keywords: 'forest cover; forest cover\nnonexistent[tool]+',
    prompt: 'Show 99,999 participants and 99.9999% accuracy using TurboAnalyzer.',
    theme: 'survey', emphasis: false,
  };
  const { plan, included, document, found, absent, metrics } = draft('stanford-cs', settings);
  assert.equal(plan.themes[0], 'survey');
  assert.equal(found.filter(term => term === 'forest cover').length, 1);
  assert.ok(included.has('forest-cover'));
  assert.ok(absent.includes('nonexistent[tool]+'));
  assert.doesNotMatch(plainText(document), /99,999|99\.9999|TurboAnalyzer|nonexistent/);
  assert.ok(metrics > 0 && entries(document).every(e => e.bullets.every(b => !b.emphasis.length)));
});

test('library evidence requires explicit selection and can be excluded again', () => {
  const item = { id: 'test', title: 'Private evidence', kind: 'Notes', summary: 'Private example', year: 2026, themeIds: ['survey'] };
  const selected = { visible: { 'library-test': true } };
  const show = draft('stanford-cs', selected, [item]);
  assert.ok(show.included.has('library-test'));
  assert.match(plainText(show.document), /Private example/);
  for (const result of [draft('stanford-cs', {}, [item]), draft('stanford-cs', selected),
    draft('stanford-cs', { visible: { 'library-test': false } }, [item])]) {
    assert.doesNotMatch(plainText(result.document), /Private example/);
  }
});

test('edited fields survive automatic trimming, manual order and explicit hiding', () => {
  const id = 'terrapin-leadership';
  const short = draft('stanford-cs', { pages: 1 });
  assert.ok(!short.included.has(id));
  const settings = {
    pages: 1, edits: { [id]: { ...editFields(sources.get(id)), title: 'Edited activity' } },
    order: ['service', ...short.plan.sections.map(s => s.id).filter(key => key !== 'service')],
    entryOrder: { education: ['bits-engineering', 'umd-survey-ms'] },
  };
  const { document, preview } = draft('stanford-cs', settings);
  assert.ok(preview.fits);
  assert.equal(entries(document)[0].title, 'Edited activity');
  assert.equal(document.sections.find(s => s.id === 'education').entries[0].id, 'bits-engineering');
  assert.doesNotMatch(plainText(draft('stanford-cs', { ...settings, visible: { [id]: false } }).document), /Edited activity/);
});

test('pinned overflow and unsupported characters produce actionable PDF errors without losing text', () => {
  const id = 'usc-developmental-data';
  const edit = { ...editFields(sources.get(id)), bullets: 'Keep this line.\n'.repeat(80) + 'Last line.' };
  const { preview, document, included } = draft('stanford-cs', { pages: 1, edits: { [id]: edit } });
  assert.ok(included.has(id) && !preview.fits && preview.pages.length > 1);
  assert.match(plainText(document), /Last line\./);
  assert.throws(() => pdf(document, 1), /page limit/);
  const unicode = draft('stanford-cs', { name: 'Applicant 🧪' });
  assert.match(unicode.error, /cannot display/);
  assert.match(plainText(unicode.document), /🧪/);
});

test('PDF, DOCX, LaTeX and plain text export the same edited record with safe escaping', () => {
  const edit = { title: 'Edited research', subtitle: 'Study A & B', date: '2026', details: 'x < y', bullets: 'Reviewed 12 files.' };
  const { document, plan, preview } = draft('stanford-cs', {
    name: 'Test Applicant', contact: 'cv@example.org', links: 'https://example.org/research',
    extra: [{ section: 'projects', id: 'custom' }], edits: { custom: edit },
  });
  const text = plainText(document);
  assert.match(text, /Edited research \| 2026\nStudy A & B\nx < y\n- Reviewed 12 files\./);
  const tex = latex(document);
  assert.ok(tex.includes('Study A \\& B') && tex.includes('\\textless{}') && tex.includes('Edited research'));
  assert.ok(tex.trim().endsWith('\\end{document}'));
  const word = Buffer.from(docx(document));
  assert.equal(word.readUInt32LE(), 0x04034b50);
  assert.equal(word.readUInt32LE(word.length - 22), 0x06054b50);
  for (const term of ['word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'Edited research', 'Study A &amp; B', 'x &lt; y']) {
    assert.ok(word.includes(term), term);
  }
  const bytes = Buffer.from(pdf(document, plan.pages));
  const file = bytes.toString('ascii');
  assert.ok(file.startsWith('%PDF-') && file.endsWith('%%EOF\n'));
  assert.equal(file.match(/\/Type \/Page\b/g).length, preview.pages.length);
  assert.equal(layout(document, plan.pages).fontSize, preview.fontSize);
  assert.ok(file.includes(Buffer.from('Edited research').toString('hex').toUpperCase()));
  assert.ok(file.includes(Buffer.from('mailto:cv@example.org').toString('hex').toUpperCase()));
  const xref = Number(file.match(/startxref\n(\d+)/)[1]);
  assert.equal(file.slice(xref, xref + 4), 'xref');
  assert.doesNotMatch(file, /NaN|Infinity|undefined/);
});
