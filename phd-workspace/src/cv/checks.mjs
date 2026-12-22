// Guideline checks for an academic CV, run on the exact document that will be exported.
// Each check says what is wrong, why a committee cares, and which entry to open to fix it.
// Levels: fail (fix before submitting), warn (likely to cost you), info (worth a look), pass.
import { datedSections, entryRecency, sectionNames } from './record.mjs';

export const levelOrder = ['fail', 'warn', 'info', 'pass'];

const GUIDES = {
  pitt: 'https://careercentral.pitt.edu/resources/writing-an-effective-cv-for-your-graduate-school-application-and-how-this-differs-from-a-resume/',
  uchicago: 'https://ccrf.uchicago.edu/node/2424',
  stanford: 'https://www.cs.stanford.edu/sites/g/files/sbiybj28076/files/media/file/general-advice-for-cs-phd-applicants.pdf#page=2',
};
const PERSONAL = /\b(date of birth|d\.?o\.?b\.?|born (?:on|in)|marital status|married|nationality|citizenship|passport|religion|caste|gender\s*:|sex\s*:|photograph|age\s*:\s*\d)/i;
const FIRST_PERSON = /(?:^|[\s(])(?:I|I've|I'm|my|me|we|our|us)(?=[\s,.;:)]|$)/;
const WEAK_START = /^(responsible for|worked on|involved in|duties included|tasked with|helped with|assisted with)\b/i;
const PRESENT = new Set(['build', 'model', 'compare', 'produce', 'analyze', 'analyse', 'develop', 'lead', 'manage', 'maintain', 'design',
  'write', 'create', 'run', 'support', 'evaluate', 'test', 'teach', 'assist', 'coordinate', 'monitor', 'automate', 'collect', 'train',
  'join', 'check', 'study', 'rank', 'map', 'plan', 'prepare', 'deploy', 'implement', 'conduct', 'clean', 'integrate', 'benchmark']);
// Figures that do not match the source documents. The private claim audit, when present, adds the detail.
const DISPUTED = [
  [/200\+\s*(?:automotive\s+)?experts/i, 'expert-count'], [/\b1\.1\s?M\b/i, 'post-count'], [/91\.6/, 'accuracy-916'],
  [/\+0\.57/, 'effect-057'], [/HIPAA[- ]compliant/i, 'hipaa'], [/72\.3\s?%/, 'epl-accuracy'], [/129,572/, 'tract-count'],
  [/TabPFN/i, 'tabpfn'],
];
const TWO_LINES = 200;

function text(entry) {
  return [entry.title, entry.subtitle, ...entry.details, ...entry.bullets.map(b => b.text)].join(' ');
}

export function checkCV({ result, plan, settings = {}, row, rules, expectations, confirmed = {}, claimAudit }) {
  const out = [];
  const add = (level, id, title, detail = '', target = '', url = '') => out.push({ level, id, title, detail, target, url });
  const { document: cv, preview, included } = result;
  const entries = cv.sections.flatMap(section => section.entries.map(entry => ({ ...entry, sectionId: section.id })));
  const planned = new Map(plan.sections.flatMap(section => section.entries).map(entry => [entry.id, entry]));
  const bullets = entries.flatMap(entry => entry.bullets.map(bullet => ({ entry, text: bullet.text })));
  // "Moran's I" and roman numerals are not the pronoun.
  const plain = value => value.replace(/\b(?:Moran['’]s|Type|Phase|Part|Stage|Level|Wave|Quality|Mathematics)\s+I\b|\bI[–-]I+\b/g, '');

  // Length and layout.
  if (!preview) add('fail', 'layout', 'The CV could not be laid out', result.error ?? '', 'header');
  else if (!preview.fits) add('fail', 'fit', `Pinned entries need ${preview.pages.length} pages against a ${plan.pages}-page target`, 'Shorten an edit, unpin an entry or raise the page target. PDF export stays off until it fits.', 'header');
  else {
    add('pass', 'fit', `Fits ${preview.pages.length} of ${plan.pages} ${plan.pages === 1 ? 'page' : 'pages'} at ${preview.fontSize} pt Times`, 'Letter size with one-inch margins, the format committees expect.');
    const last = preview.pages.at(-1).rows.filter(line => line.id);
    const used = last.length ? (last.at(-1).top + last.at(-1).height - 72) / 630 : 0;
    if (preview.pages.length > 1 && used < 0.3) add('warn', 'last-page', 'The last page is mostly empty', `About ${Math.round(used * 100)}% of the last page is used. Add an entry you would like a reader to see, or try ${preview.pages.length - 1} ${preview.pages.length === 2 ? 'page' : 'pages'}.`, 'header');
  }
  if (rules.maxPages) add(plan.pages <= rules.maxPages ? 'pass' : 'fail', 'cap', `Program limit: ${rules.maxPages} pages`, rules.note ?? '', 'header', rules.url);

  // Header.
  const email = cv.contact.some(item => item.includes('@'));
  add(email ? 'pass' : 'warn', 'email', email ? 'Contact email included' : 'Add a contact email', '', 'header');
  if (!cv.contact.some(item => /\.\w{2,}(\/|$)/.test(item) && !item.includes('@'))) add('info', 'website', 'No website or ORCID link', 'A link to your publications page lets a reader check your work.', 'header');
  const personal = [cv.name, cv.headline, cv.summary, ...cv.contact, ...entries.map(text)].join(' ').match(PERSONAL);
  if (personal) add('fail', 'personal', 'Remove personal details', `"${personal[0]}" does not belong on a US academic CV. Leave out birth date, age, marital status, nationality and photos.`, 'header', GUIDES.pitt);
  else add('pass', 'personal', 'No personal details such as age, photo or marital status');
  if (rules.rackham && settings.umid && settings.umid.length !== 8) add('warn', 'umid', 'Check your eight-digit UMID', '', 'header');
  if (rules.rackham) add('info', 'rackham', 'Rackham asks for the document type and program at the top', 'The heading line already says this. Add your UMID if you have one.', 'header', 'https://rackham.umich.edu/admissions/applying/statements-curriculum-vitae-resume/');
  if (row.program.id === 'stanford-cs' && settings.links?.trim() === '') add('warn', 'stanford-website', 'Include your website', 'Stanford CS asks for a website and the full publication list on its form.', 'header');

  // Required content.
  const degrees = ['umd-survey-ms', 'bits-engineering'].filter(id => included.has(id)).length;
  add(degrees === 2 ? 'pass' : 'fail', 'degrees', degrees === 2 ? 'Both degrees listed with dates' : 'A degree is missing', '', 'education');
  for (const section of result.missing ?? []) add('warn', 'emphasis-' + section, `${sectionNames[section]} is missing`, 'The program guidance asks to see this section.', section, rules.url);
  for (const entry of plan.sections.flatMap(section => section.entries).filter(e => e.allRoles && !included.has(e.id))) {
    add('warn', 'omitted-' + entry.id, `This program asks for your full history: ${entry.title || entry.id} is left out`, 'Include every role, even briefly.', entry.id, rules.url);
  }

  // Order and dates.
  const late = [];
  for (const section of cv.sections.filter(s => datedSections.has(s.id))) {
    let previous = null;
    for (const entry of section.entries) {
      if (entry.groupStart) previous = null;
      const source = planned.get(entry.id);
      if (!source?.end) continue;
      const key = entryRecency(source);
      if (previous && (key[0] > previous[0] || (key[0] === previous[0] && key[1] > previous[1]))) late.push(section);
      previous = key;
    }
  }
  const unordered = [...new Set(late)];
  if (unordered.length) for (const section of unordered) add('warn', 'order-' + section.id, `${section.title} is not newest first`, 'Readers scan from the top for your most recent work. Restore the automatic order or move entries.', section.id, GUIDES.uchicago);
  else add('pass', 'order', 'Every dated section runs newest first');
  const undated = entries.filter(e => ['research', 'teaching', 'experience', 'projects', 'service', 'education', 'writing'].includes(e.sectionId) && !e.date?.trim());
  for (const entry of undated) add('warn', 'date-' + entry.id, `Add dates to ${entry.title || 'an entry'}`, '', entry.id);
  for (const entry of entries.filter(e => planned.get(e.id)?.monthUnknown)) add('info', 'month-' + entry.id, `Only the year is known for ${entry.title}`, 'Add the month if you know it, so the order is exact.', entry.id);

  // Bullets.
  const firstPerson = bullets.filter(b => FIRST_PERSON.test(plain(b.text)));
  if (firstPerson.length) add('warn', 'first-person', `${firstPerson.length} ${firstPerson.length === 1 ? 'bullet uses' : 'bullets use'} I, my or we`, 'CV bullets start with the verb and leave out the pronoun.', firstPerson[0].entry.id);
  const weak = bullets.filter(b => WEAK_START.test(b.text));
  for (const b of weak) add('warn', 'weak-' + b.entry.id, `Start with what you did: "${b.text.slice(0, 40)}…"`, 'Phrases like "responsible for" hide the work. Name the action and its result.', b.entry.id);
  const tense = bullets.filter(b => {
    const source = planned.get(b.entry.id);
    return source?.end && source.end !== 'present' && PRESENT.has(b.text.split(/\s+/)[0].toLowerCase());
  });
  if (tense.length) add('warn', 'tense', `${tense.length} ${tense.length === 1 ? 'bullet' : 'bullets'} in finished work use the present tense`, `For example "${tense[0].text.slice(0, 50)}…". Use the past tense for work that has ended.`, tense[0].entry.id);
  const long = bullets.filter(b => b.text.length > TWO_LINES);
  for (const b of long) add('warn', 'long-' + b.entry.id, 'A bullet runs past two lines', `${b.text.length} characters. Keep the method and the result, and cut the rest.`, b.entry.id);
  const openers = new Map();
  for (const b of bullets) {
    const verb = b.text.split(/\s+/)[0];
    openers.set(verb, (openers.get(verb) ?? 0) + 1);
  }
  for (const [verb, count] of openers) if (count >= 4) add('info', 'verb-' + verb, `${count} bullets start with "${verb}"`, 'Vary a few openings so the page does not read as a list of the same act.');
  if (!firstPerson.length && !weak.length && !tense.length && !long.length) add('pass', 'bullets', 'Bullets start with a verb, stay within two lines and keep tense consistent');

  // Facts.
  const corpus = entries.map(text).join(' ');
  let disputed = 0;
  for (const [pattern, key] of DISPUTED) {
    const hit = corpus.match(pattern);
    if (!hit) continue;
    disputed += 1;
    const entry = entries.find(e => pattern.test(text(e)));
    add('fail', 'fact-' + key, `"${hit[0]}" does not match your source documents`, claimAudit?.[key] ?? 'Use the figure from the work record, or remove it.', entry?.id ?? '');
  }
  for (const entry of entries) {
    const source = planned.get(entry.id);
    for (const option of source?.options ?? []) {
      if (option.check && entry.bullets.some(b => b.text === option.text)) add('warn', 'check-' + option.id, 'Confirm before submitting', option.check + ' ("' + option.text.slice(0, 60) + '…")', entry.id);
    }
    if (source?.hiddenByDefault) add('info', 'weak-item-' + entry.id, `${entry.title || entry.id} is usually left off`, source.advice ?? 'This is older or smaller work. Keep it only if it helps this application.', entry.id);
    // A citation already names every author, so only described work needs the credit spelled out.
    if (source?.team && !['publications', 'working', 'presentations'].includes(entry.sectionId) && !/\b(team|with|co-?author|group|classmates?|first author|second author)\b/i.test(entry.subtitle + ' ' + entry.details.join(' ') + ' ' + entry.bullets.map(b => b.text).join(' '))) {
      add('warn', 'team-' + entry.id, `Say that ${entry.title || 'this'} was team work`, 'Committees ask about your part. Credit the team in the subtitle and describe your own contribution.', entry.id);
    }
  }
  if (!disputed) add('pass', 'facts', 'No figures that conflict with your source documents');
  const aapor = entries.find(e => e.id === 'aapor-sentiment');
  if (aapor) {
    if (!/^\s*Chakravarty/.test(aapor.details[0] ?? '')) add('fail', 'aapor-order', 'Keep Sagnik Chakravarty as first author of the AAPOR talk', '', 'aapor-sentiment');
    if (!confirmed['aapor-sentiment']) add('warn', 'aapor-title', 'Check the AAPOR title against the conference program', 'Your records use two slightly different titles.', 'aapor-sentiment');
  }
  if (included.has('usc-developmental-data') && !confirmed['usc-developmental-data']) add('warn', 'usc-start', 'Confirm your South Carolina start date', 'Your CV says May 2026 and earlier notes also mention July.', 'usc-developmental-data');
  if (included.has('nonresponse-simulation') || included.has('springer-supply-chain')) add('pass', 'status', 'Published, working and presented work are listed separately', 'Committees read a working paper listed as a publication as an overstatement.');
  if (included.has('certificates')) add('info', 'certificates', 'Online certificates carry little weight for PhD committees', 'Keep them off unless the program asks.', 'certificates');

  // Program rules.
  if (rules.ownWriting) add('warn', 'own-writing', 'This program expects your own writing', 'The draft uses your reference bullets or factual labels only. Write any description yourself.', 'research', rules.url);
  if (expectations?.policy?.disclosure) add('info', 'disclosure', 'Check the AI-use disclosure for this application', '', '', expectations.policy.sources?.[0]?.url);
  if (row.program.id === 'cmu-hci') add('info', 'cmu-hci', 'List the conferences you attended, even without presenting', '', 'presentations');
  if (row.program.universityId === 'ucsb') add('info', 'ucsb-hours', 'Add weekly hours and duties for each role', 'UCSB asks for them.', 'experience');
  if (row.program.universityId === 'uf') add('info', 'uf-affiliations', 'Include ongoing international affiliations and research funding', '', 'research');
  if (row.program.id === 'msu-cmse') add('info', 'msu-file', 'The download is named Lastname_CV, as the program asks');
  if (cv.summary && cv.summary.length > 220) add('info', 'summary', 'The research interests run long', 'One or two lines is enough at the top.', 'header');
  return out.sort((a, b) => levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level));
}

export function checkCounts(checks) {
  return Object.fromEntries(levelOrder.map(level => [level, checks.filter(item => item.level === level).length]));
}
