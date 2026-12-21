import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, ChevronRight, CircleCheck, FileText, GraduationCap,
  ListChecks, PencilLine, Plus, RotateCcw, SlidersHorizontal, Trash2, Undo2,
} from 'lucide-react';
import { expectationsFor } from '../coach.mjs';
import { eligibleGRE, shorten } from '../model.mjs';
import { SourceLink, Status } from '../ui.jsx';
import guidance from '../../data/cv-guidance.json';
import { composeCV, cvRules, editFields, prepareCV } from './tailoring.mjs';
import { sectionNames } from './record.mjs';
import { Exports, Preview } from './preview.jsx';

const writingSources = {
  northwestern: 'https://www.tgs.northwestern.edu/admission/application-procedures/application-requirements/',
  vanderbilt: 'https://gradschool.vanderbilt.edu/how-to-apply/',
  umich: 'https://rackham.umich.edu/admissions/applying/guidance-and-policies-related-to-use-of-genai-for-rackham-applicants/',
  stanford: 'https://med.stanford.edu/epidemiology-dept/education/policy-on-ai-use.html',
};
const defaultSettings = {};
const titles = { title: 'Heading', date: 'Dates', subtitle: 'Role or degree', details: 'Details or citations', bullets: 'Bullets · one per line' };
const tabs = [['Tailor', SlidersHorizontal], ['Edit CV', PencilLine], ['Review', ListChecks]];
function entryLabel(entry) {
  return entry.title || entry.details[0] || entry.bullets[0] || 'New entry';
}

function ProgramGuide({ row, rules, expectations, cycle }) {
  const { faculty, program } = row;
  const { policy, contact } = expectations;
  const instructions = [...expectations.rules, ...(expectations.usesGeneral.steps ? [] : expectations.steps)]
    .filter(item => /\b(?:CV|résumé|resume|curriculum vitae)\b/iu.test(item.text));
  const outdated = program.cycle && !program.cycle.startsWith(cycle);
  return <>
    <div className="cv-block">
      <h3><GraduationCap size={16} />{rules.criteriaOnly ? 'Admissions priorities' : 'Program guidance'}</h3>
      <p>{rules.note || 'Check the current application for CV instructions.'}</p>
      <div className="cv-sources">
        <SourceLink url={rules.url || program.url}>Official source</SourceLink>
        {program.applicationNotesUrl && program.applicationNotesUrl !== rules.url && <SourceLink url={program.applicationNotesUrl}>Application</SourceLink>}
        <small>Reviewed Dec 21, 2026</small>
      </div>
      {rules.rackham && <p>Includes the document type, program and one-inch margins. Add your UMID if known. <SourceLink url="https://rackham.umich.edu/admissions/applying/statements-curriculum-vitae-resume/">Rackham</SourceLink></p>}
      {rules.ownWriting && <p className="cv-warning">Use your own writing. This draft uses reference bullets and factual entries. Verify authorship before submitting. <SourceLink url={writingSources[program.universityId] || rules.url}>Policy</SourceLink></p>}
      {policy.disclosure && <p className="cv-warning">Check the disclosure required for AI use in application preparation. <SourceLink url={policy.sources[0]?.url}>Policy</SourceLink></p>}
      {(outdated || row.deadlineClosed || row.greCheck?.status === 'review') &&
        <p className="cv-warning">{row.deadlineClosed ? 'The tracked deadline has passed.' : 'Recheck the current cycle.'} Verify the {cycle} portal before submitting.</p>}
    </div>
    {faculty && <div className="cv-block">
      <h3><BookOpen size={15} />{faculty.name}</h3>
      <p>{shorten(faculty.seeking || faculty.research, 230)}</p>
      <div className="cv-sources"><SourceLink url={faculty.url}>Faculty profile</SourceLink>
        <SourceLink url={faculty.recruitingUrl || faculty.labUrl}>Application details</SourceLink></div>
      {contact.policy === 'discouraged' && <p className="cv-warning">This PI discourages admissions emails. Use the program application.</p>}
      {instructions.length > 0 && <details className="cv-disclosure" open>
        <summary>CV instructions from their pages</summary>
        {instructions.map((step, i) => <p key={i}>{step.text} <SourceLink url={step.url}>Source</SourceLink></p>)}
      </details>}
    </div>}
  </>;
}

function TailorPanel({ row, rows, openCV, plan, settings, patch, profile, rules, reference, expectations, cycle }) {
  const options = rows.filter(peer => peer.program.id === row.program.id);
  const cap = rules.maxPages;
  return <>
    <div className="cv-block">
      <label className="field">Audience<select value={row.id} onChange={event => openCV(event.target.value)}>
        <option value={row.program.id}>Admissions committee</option>
        {options.filter(peer => peer.faculty).map(peer => <option key={peer.id} value={peer.id}>PI · {peer.faculty.name}</option>)}
      </select></label>
      <div className="cv-pair">
        <label className="field">Page target<select aria-label="Page target" value={settings.pages ?? 0} onChange={e => patch({ pages: Number(e.target.value) })}>
          <option value={0}>Auto · {plan.autoPages} {plan.autoPages === 1 ? 'page' : 'pages'}</option>
          {[1, 2, 3, 4, 5, 6, 7].filter(n => !cap || n <= cap).map(n => <option key={n} value={n}>{n} page{n === 1 ? '' : 's'}</option>)}
        </select></label>
        <label className="field">Research focus<select value={settings.theme || ''} onChange={e => patch({ theme: e.target.value })}>
          <option value="">Automatic</option>
          {profile.themes.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
        </select></label>
      </div>
      <details className="cv-disclosure"><summary>{cap ? 'Program maximum · ' + cap + ' pages' : 'Why ' + rules.suggested + ' pages?'}</summary>
        <p>{rules.suggested === 3 ? 'Allow space for a fuller history of work and activities.' : 'Start with two pages for your degrees, research contributions and papers. Use one for a brief introduction, or add space for relevant teaching and projects.'}</p>
        <p>{cap ? 'The program maximum limits PDF export.' : 'This is an editorial target. Check the application portal for any CV limit.'} The live page count measures your PDF.</p>
        <div className="cv-sources">
          <SourceLink url="https://www.cs.stanford.edu/sites/g/files/sbiybj28076/files/media/file/general-advice-for-cs-phd-applicants.pdf#page=2">Stanford CS student advice</SourceLink>
          <SourceLink url="https://ccrf.uchicago.edu/node/2424">UChicago CV guide</SourceLink>
          <SourceLink url="https://careercentral.pitt.edu/resources/writing-an-effective-cv-for-your-graduate-school-application-and-how-this-differs-from-a-resume/">Pitt CV guide</SourceLink>
        </div>
      </details>
      <label className="field">PI or committee instructions<textarea value={settings.prompt ?? ''} maxLength={6000} rows={3}
        onChange={e => patch({ prompt: e.target.value })} placeholder="Paste the portal prompt or a lab’s research priorities…" /></label>
      <label className="field">Emphasize terms<input value={settings.keywords ?? ''} maxLength={400}
        onChange={e => patch({ keywords: e.target.value })} placeholder="e.g. imputation, longitudinal data" /></label>
      <small>Updates instantly. Terms rank existing work. Check the page target against the portal.</small>
      {plan.portalLimit && <p className="cv-warning">Your note mentions {plan.portalLimit} {plan.portalLimit === 1 ? 'page' : 'pages'} for the CV. {plan.pages > plan.portalLimit ? 'Your manual target is longer.' : 'Auto uses this as an upper bound.'}</p>}
      <label className="check-field"><input type="checkbox" checked={settings.emphasis !== false}
        onChange={e => patch({ emphasis: e.target.checked })} /> Bold matched terms and measurements</label>
      {reference?.bullets && !rules.ownWriting && <label className="check-field"><input type="checkbox" checked={Boolean(settings.useOriginal)}
        onChange={e => patch({ useOriginal: e.target.checked })} /> Prefer original CV bullets where available</label>}
      {settings.summary != null && settings.summary !== plan.summary && <small>Your introduction is pinned. Reset it under Edit CV for automatic wording.</small>}
    </div>
    <ProgramGuide row={row} rules={rules} expectations={expectations} cycle={cycle} />
  </>;
}

function move(items, index, delta) {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
}

function MoveButtons({ index, size, label, moveBy }) {
  return <span className="cv-sort">
    <button aria-label={'Move ' + label + ' up'} disabled={index === 0} onClick={() => moveBy(-1)}><ArrowUp size={14} /></button>
    <button aria-label={'Move ' + label + ' down'} disabled={index + 1 === size} onClick={() => moveBy(1)}><ArrowDown size={14} /></button>
  </span>;
}

function EditPanel({ profile, rules, settings, contact, plan, result, patch, focus, edit, reference, saveBase, base }) {
  const group = plan.sections.find(section => section.id === focus || section.entries.some(e => e.id === focus));
  const item = group?.entries.find(e => e.id === focus);
  const { edits = {}, visible = {}, extra = [] } = settings;
  function addEntry(section) {
    const id = 'added-' + crypto.randomUUID();
    patch({ extra: [...extra, { id, section }] });
    edit(id);
  }
  if (focus === 'header') return <div className="cv-block">
    <button className="cv-back" onClick={() => edit('')}><ArrowLeft size={14} /> Sections</button>
    <h3>Heading and interests</h3>
    <label className="field">Name<input value={settings.name ?? profile.name} maxLength={110} onChange={e => patch({ name: e.target.value })} /></label>
    <label className="field">Contact line · use | between items<input value={settings.contact ?? contact} placeholder="Email | Phone | City" maxLength={250} onChange={e => patch({ contact: e.target.value })} /></label>
    <label className="field">Website links · one per line<textarea rows={3} maxLength={900} value={settings.links ?? Object.values(profile.links).join('\n')} onChange={e => patch({ links: e.target.value })} /></label>
    <button className="btn outline" disabled={!result.document.name.trim()} onClick={() => saveBase({
      ...base, name: result.document.name, contact: settings.contact ?? contact, links: settings.links ?? Object.values(profile.links).join('\n'),
    })}>Use name, contact and links across CVs</button>
    <small>Other drafts keep their own edits. Your interests stay specific to this target.</small>
    {rules.rackham && <label className="field">UMID if known<input inputMode="numeric" maxLength={8} value={settings.umid ?? ''} onChange={e => patch({ umid: e.target.value.replace(/\D/g, '') })} /></label>}
    <label className="field">{result.document.summaryLabel}<textarea aria-label={result.document.summaryLabel} rows={4} maxLength={1200} value={settings.summary ?? plan.summary} onChange={e => patch({ summary: e.target.value })} /></label>
    <button className="btn blank-btn" onClick={() => patch({ summary: undefined })}><RotateCcw size={14} /> Reset interests</button>
  </div>;
  if (item) {
    const fields = edits[item.id] ?? editFields(item);
    const original = reference?.bullets?.[item.id];
    function change(key, value) {
      patch({ edits: { ...edits, [item.id]: { ...fields, [key]: value } }, visible: { ...visible, [item.id]: true } });
    }
    return <div className="cv-block">
      <button className="cv-back" onClick={() => edit(group.id)}><ArrowLeft size={14} /> {group.title}</button>
      <h3>{edits[item.id] ? 'Edited entry' : 'Edit entry'}</h3>
      <small>Edits pin this entry for this target. Check every changed fact against your source.</small>
      {Object.entries(titles).map(([key, label]) => <label key={key} className="field">{label}
        {['details', 'bullets'].includes(key) ? <textarea rows={key === 'bullets' ? 8 : 4} value={fields[key]} maxLength={6000} onChange={e => change(key, e.target.value)} />
          : <input value={fields[key]} maxLength={260} onChange={e => change(key, e.target.value)} />}
      </label>)}
      <div className="cv-sources">
        {['education', 'research', 'teaching', 'experience', 'presentations', 'publications', 'working'].includes(group.id)
          && !item.id.startsWith('library-') && !item.id.startsWith('added-') &&
          <button className="btn outline" onClick={() => {
            const entry = ['presentations', 'publications', 'working'].includes(group.id)
              ? { details: fields.details.split('\n').map(s => s.trim()).filter(Boolean) }
              : { title: fields.title, date: fields.date, subtitle: fields.subtitle };
            saveBase({ ...base, entries: { ...base.entries, [item.id]: entry } });
          }}>{['presentations', 'publications', 'working'].includes(group.id) ? 'Use citation across CVs' : 'Use heading, role and dates across CVs'}</button>}
        <button className="btn outline" onClick={() => { patch({ edits: { ...edits, [item.id]: undefined }, visible: { ...visible, [item.id]: undefined } }); edit(group.id); }}><RotateCcw size={14} /> Reset entry</button>
        {extra.some(e => e.id === item.id) && <button className="btn blank-btn" onClick={() => {
          patch({ extra: extra.filter(e => e.id !== item.id), edits: { ...edits, [item.id]: undefined } }); edit(group.id);
        }}><Trash2 size={14} /> Remove</button>}
        <SourceLink url={item.href}>Evidence</SourceLink>
      </div>
      {original && <details className="cv-disclosure">
        <summary>Reference CV · {original.length} bullets</summary>
        {original.map((text, i) => <div key={i}><p>{text}</p>
          <button className="btn blank-btn" disabled={fields.bullets.includes(text)} onClick={() => change('bullets', [fields.bullets, text].filter(Boolean).join('\n'))}><Plus size={14} /> Add bullet</button>
        </div>)}
      </details>}
    </div>;
  }
  if (group) {
    const keys = settings.entryOrder?.[group.id] ?? [];
    const entries = [...group.entries].sort((a, b) => keys.indexOf(a.id) - keys.indexOf(b.id));
    return <div className="cv-block">
      <button className="cv-back" onClick={() => edit('')}><ArrowLeft size={14} /> Sections</button>
      <h3>{group.title}</h3><small>Check to pin an entry. Uncheck to exclude it. Select a title to edit.</small>
      {entries.map((entry, i) => {
        const label = shorten(edits[entry.id]?.title || entryLabel(entry), 88);
        const checked = result.included.has(entry.id);
        return <div key={entry.id} className="cv-entry">
          <div className="cv-list-line">
            <input type="checkbox" aria-label={'Include ' + label} checked={checked} onChange={() => patch({ visible: { ...visible, [entry.id]: !checked } })} />
            <button className="cv-label" onClick={() => edit(entry.id)}>{label} <PencilLine size={12} /></button>
            <MoveButtons label={label} index={i} size={entries.length} moveBy={delta => patch({ entryOrder: { ...settings.entryOrder, [group.id]: move(entries.map(e => e.id), i, delta) } })} />
          </div>
          <small>{entry.id.startsWith('library-') ? 'Library · ' : ''}{edits[entry.id] ? 'Edited' : entry.useRaw ? 'Reference CV' : entry.hit ? 'PI match' : checked ? 'Included' : 'Omitted'}
            {visible[entry.id] != null && <button className="cv-inline" onClick={() => patch({ visible: { ...visible, [entry.id]: undefined } })}>Restore auto</button>}
          </small>
        </div>;
      })}
      <button className="btn outline" onClick={() => addEntry(group.id)}><Plus size={14} /> Add entry</button>
    </div>;
  }
  return <div className="cv-block">
    <h3>Sections</h3>
    <small>Move sections or select one to edit and choose entries.</small>
    <button className="cv-list-line cv-label" onClick={() => edit('header')}>Heading and interests <ChevronRight size={15} /></button>
    {plan.sections.map((section, i) => <div key={section.id} className="cv-list-line">
      <button className="cv-label" onClick={() => edit(section.id)}>{section.title}
        <small>{section.entries.filter(e => result.included.has(e.id)).length} / {section.entries.length}</small>
      </button>
      <MoveButtons label={section.title} index={i} size={plan.sections.length} moveBy={delta => patch({ order: move(plan.sections.map(s => s.id), i, delta) })} />
    </div>)}
    <button className="btn blank-btn" onClick={() => patch({ order: undefined, entryOrder: undefined })}><RotateCcw size={14} /> Restore automatic order</button>
  </div>;
}

function Review({ plan, settings, result, row, rules, edit }) {
  const { found, absent, metrics, document: cv, included, missing, trimmed } = result;
  const entries = plan.sections.flatMap(section => section.entries);
  const piLinks = entries.filter(e => e.hit && included.has(e.id) && !settings.edits?.[e.id]);
  const omissions = entries.filter(e => e.allRoles && !included.has(e.id));
  const notices = [];
  if (!cv.contact.some(item => item.includes('@'))) notices.push(['header', 'Add a current contact email.']);
  if (rules.rackham && settings.umid && settings.umid.length !== 8) notices.push(['header', 'Check your eight-digit UMID.']);
  if (row.program.id === 'stanford-cs' && settings.links?.trim() === '') notices.push(['header', 'Include your website and list all publications on the supplementary form.']);
  if (rules.ownWriting) notices.push(['research', 'Review all entries for authorship. Add your own descriptions wherever only titles are listed.']);
  if (row.program.id === 'cmu-hci') notices.push(['presentations', 'Include the meetings and conferences you attended, even where you did not present.']);
  if (!cv.sections.some(section => section.id === 'education')) notices.push(['education', 'Your degrees are missing from this draft.']);
  if (included.has('aapor-sentiment') && !settings.confirmed?.['aapor-sentiment']) notices.push(['aapor-sentiment', 'The AAPOR title differs across records. Check the wording against the conference program.']);
  if (included.has('usc-developmental-data') && !settings.confirmed?.['usc-developmental-data']) notices.push(['usc-developmental-data', 'Confirm your South Carolina start date. Your CV says May 2026 and earlier notes also mention July.']);
  if (row.program.universityId === 'ucsb') notices.push(['experience', 'Add weekly hours and duties for each paid and volunteer role.']);
  if (row.program.universityId === 'uf') notices.push(['research', 'Include any ongoing international affiliations and research funding.']);
  for (const entry of omissions) notices.push([entry.id, 'Check omitted history · ' + entryLabel(entry)]);
  for (const section of missing) notices.push([section, 'Check whether to include ' + sectionNames[section].toLowerCase() + '.']);
  return <>
    <div className="cv-block">
      <h3><ListChecks size={16} /> Before submitting</h3>
      <p>Check the official portal, authorship rules, dates, publication status and all figures. Your own edits are saved as entered.</p>
      {notices.map(([id, message]) => <button key={message} className="cv-review-item" onClick={() => edit(id)}>{message}<ChevronRight size={15} /></button>)}
      <SourceLink url={rules.url || row.program.url}>Program guidance</SourceLink>
    </div>
    <div className="cv-block">
      <h3><CircleCheck size={16} /> Evidence in this draft</h3>
      <p>{metrics} bullets contain measured quantities. The terms below come from the target, your priorities and field vocabulary.</p>
      <h4>In the CV · {found.length}</h4>
      <div className="cv-chips">{found.map(term => <span key={term}><Check size={11} /> {term}</span>)}</div>
      {absent.length > 0 && <><h4>Not found · {absent.length}</h4><div className="cv-chips absent">{absent.map(term => <span key={term}>{term}</span>)}</div>
        <small>Text matches only. Add a term only when you can support it.</small></>}
      {piLinks.length > 0 && <><h4>Work linked to this PI</h4>{piLinks.map(entry => {
        const link = row.faculty.bridges.find(b => b.evidenceId === entry.id || entry.bulletIds?.includes(b.evidenceId));
        return <div key={entry.id}>
          <button className="cv-review-item" onClick={() => edit(entry.id)}>{shorten(entryLabel(entry), 95)}<ChevronRight size={15} /></button>
          {link?.facultyWork && <small>Related work · {link.facultyWork}</small>}
          {link?.angle && <p>{link.angle}</p>}
        </div>;
      })}</>}
      {trimmed.length > 0 && <details className="cv-disclosure"><summary>Left out to fit · {trimmed.length}</summary>
        {entries.filter(e => trimmed.includes(e.id)).map(e => <button key={e.id} className="cv-review-item" onClick={() => edit(e.section)}>{shorten(entryLabel(e), 96)}<ChevronRight size={15} /></button>)}</details>}
    </div>
  </>;
}

export function CVTailor({ row, rows, profile, state, update, reference, library, openCV, back, live, policies }) {
  const cycle = state.preferredCycle;
  const key = cycle + '/' + row.id;
  const settings = state.cvs?.[key] ?? defaultSettings;
  const base = state.cvBase ?? defaultSettings;
  const [savedMessage, setSavedMessage] = useState('');
  const [tab, setTab] = useState('Tailor');
  const [focus, setFocus] = useState('');
  const [page, setPage] = useState(0);
  const [undo, setUndo] = useState(null);
  const panel = useRef(null);
  const rules = useMemo(() => cvRules(row, guidance), [row]);
  const expectations = useMemo(() => expectationsFor(row, live ?? {}, policies, cycle), [row, live, policies, cycle]);
  const contact = base.contact ?? (state.prefs?.contact || reference?.email || '');
  const defaults = useMemo(() => ({ name: base.name, links: base.links, ...settings }), [base, settings]);
  const { pages, theme, keywords, prompt, useOriginal, order, extra } = settings;
  const plan = useMemo(() => prepareCV({ profile, row, rules, localEvidence: library, reference, base,
    settings: { pages, theme, keywords, prompt, useOriginal, order, extra } }),
    [profile, row, rules, library, reference, base, pages, theme, keywords, prompt, useOriginal, order, extra]);
  const result = useMemo(() => composeCV({ plan, settings: defaults, profile, row, rules, contact }), [plan, defaults, profile, row, rules, contact]);
  function saveBase(cvBase) {
    update(current => ({ ...current, cvBase }));
    setSavedMessage('CV defaults updated in this browser.');
  }
  function save(value) {
    update(current => ({ ...current, cvs: { ...current.cvs, [key]: value } }));
  }
  function patch(fields) {
    setSavedMessage('');
    save({ ...settings, ...fields });
    const id = focus;
    if (tab === 'Edit CV' && id) {
      const index = result.preview?.pages.findIndex(item => item.rows.some(line => line.id === id));
      if (index >= 0) setPage(index);
    }
  }
  function show(next, id = '') {
    setSavedMessage('');
    setTab(next);
    setFocus(id);
    panel.current.scrollTop = 0;
  }
  function edit(id) {
    show('Edit CV', id);
    if (matchMedia('(max-width: 900px)').matches) panel.current.scrollIntoView({ block: 'start' });
  }
  return <section className="cv-workbench" aria-label="Academic CV tailoring">
    <button type="button" className="cv-back" onClick={back}><ArrowLeft size={14} /> PI &amp; Program Tracker</button>
    <div className="cv-heading">
      <div><div className="heading-meta"><FileText size={13} /> ACADEMIC CV · {cycle.toUpperCase()}</div>
        <h1>{row.faculty?.name ?? row.school.name}</h1>
        <p>{row.faculty && row.school.name + ' · '}{row.program.name}</p>
        {!eligibleGRE.has(row.gre) && <Status value={row.gre} kind="gre" />}
      </div>
      <div className="cv-output">
        <Exports result={result} row={row} pages={plan.pages} cycle={cycle} />
        <button className="cv-inline" onClick={() => show('Review')}><ListChecks size={14} /> Check facts before submitting</button>
      </div>
    </div>
    <div className="cv-grid">
      <aside className="cv-controls" aria-label="CV controls">
        <div className="cv-tabs">{tabs.map(([name, Icon]) => <button key={name} aria-pressed={tab === name}
          onClick={() => show(name)}><Icon size={15} />{name}</button>)}</div>
        <div ref={panel} className="cv-panel">
          {tab === 'Tailor' && <TailorPanel {...{ row, rows, openCV, plan, settings, patch, profile, rules, reference, expectations, cycle }} />}
          {tab === 'Edit CV' && <EditPanel settings={defaults} {...{ profile, rules, contact, plan, result, patch, focus, edit, reference, saveBase, base }} />}
          {tab === 'Review' && <Review settings={{ ...settings, confirmed: base.entries }} {...{ plan, result, row, rules, edit }} />}
        </div>
        {savedMessage && <p className="notice" role="status">{savedMessage}</p>}
        <div className="cv-bottom">
          <small>{result.included.size} entries · {result.metrics} measured bullets</small>
          {undo && <button className="cv-inline" onClick={() => { save(undo); setUndo(null); show('Tailor'); }}><Undo2 size={13} /> Undo reset</button>}
          <button className="cv-inline" disabled={!Object.keys(settings).length} onClick={() => {
            setUndo(settings); save({}); show('Tailor'); setPage(0);
          }}><RotateCcw size={13} /> Reset</button>
        </div>
      </aside>
      <Preview {...{ result, edit, page, setPage }} pages={plan.pages} />
    </div>
  </section>;
}
