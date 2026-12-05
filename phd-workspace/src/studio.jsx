import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Clipboard, Compass, Download, FileText, History,
  Info, Lightbulb, ListChecks, LockKeyhole, PencilLine, Plus, Printer, RotateCcw, SlidersHorizontal,
  Sparkles, Upload, Wand2,
} from 'lucide-react';
import {
  buildBrief, countPending, countWords, defaults, docTypes, hookOptions, peersFor, positionings, questionOptions,
  tailorDocument, targetName,
} from './model.mjs';
import { EvidenceItem, FitBadge, formatDate, Section, SourceLink, Status } from './ui.jsx';

const draftSlug = (type, target) => `${target?.id || 'master'}--${type}`;
const supportedKinds = ['Research', 'Publication', 'Experience', 'Education', 'Project', 'Award', 'Service', 'Teaching'];
const strategyKeys = ['positioning', 'hook', 'questionId', 'priority', 'omit', 'peers'];
const strategyDefaults = { positioning: '', hook: 'auto', questionId: 'auto', priority: '', omit: [], peers: true };

function previousVersion(record) {
  if (!record?.text?.trim()) return record?.versions ?? [];
  return [{ text: record.text, state: record.state, createdAt: new Date().toISOString() }, ...(record.versions ?? [])].slice(0, 8);
}

function downloadDraft(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/[^a-z0-9-]/gi, '-').toLowerCase() + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CoachBrief({ brief, target }) {
  const icons = { high: AlertTriangle, medium: Info, info: Lightbulb };
  return <details className="coach" open>
    <summary><Compass size={18} /><span><strong>Coach brief</strong><small>{target ? `How to position yourself for ${targetName(target)}` : 'Your master positioning'}</small></span>
      {target && <FitBadge fit={target.fit} />}<ChevronDown size={15} /></summary>
    <div className="coach-grid">
      <div className="coach-col">
        <h4>Positioning</h4><p className="coach-lead">{brief.positioning.label}</p><p>{brief.positioning.sentence}</p>
        <h4>Lead research question</h4><p className="coach-question">{brief.questions[0]?.text ?? 'Add your own question in the document settings.'}</p>
        {brief.questions[0]?.source && <small className="coach-source">{brief.questions[0].source}</small>}
        <h4>Opening</h4><p>{brief.hook?.text}</p><small className="coach-source">{brief.hook?.source}. Rewrite it in your own voice before submitting.</small>
      </div>
      <div className="coach-col">
        {brief.bridges.length > 0 && <><h4>Research bridges</h4>{brief.bridges.map((bridge, index) => <div className="bridge" key={index}>
          <strong>{bridge.evidence.title}</strong><span>↔ {bridge.facultyWork}</span><p>{bridge.question?.short ? `Project: ${bridge.question.short}` : bridge.angle}</p></div>)}</>}
        {brief.talkingPoints.length > 0 && <><h4>Talking points for outreach or a call</h4><ul>{brief.talkingPoints.map(point => <li key={point}>{point}</li>)}</ul></>}
      </div>
      <div className="coach-col">
        {brief.risks.length > 0 && <><h4>Watch-outs</h4>{brief.risks.map(risk => {
          const Icon = icons[risk.level];
          return <p className={`risk ${risk.level}`} key={risk.text}><Icon size={14} />{risk.text}</p>;
        })}</>}
        <h4>Checklist</h4><ul className="checklist">{brief.checklist.map(item => <li key={item}><ListChecks size={13} />{item}</li>)}</ul>
      </div>
    </div>
  </details>;
}

export function Studio({ profile, rows, state, update, target, go, canPolish, privateData }) {
  const [type, setType] = useState('sop');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const currentType = docTypes.find(doc => doc.id === type);
  const key = draftSlug(type, target);
  const strategyKey = target?.id || 'master';
  const record = state.drafts[key];
  const strategy = { ...strategyDefaults, ...state.strategies?.[strategyKey] };
  const settings = { ...defaults, ...record?.settings, ...strategy, contact: state.prefs?.contact ?? '' };
  const usePrivate = Boolean(state.prefs?.usePrivateEvidence);
  const evidencePool = useMemo(() => target?.evidence
    ?? [...profile.evidence, ...(usePrivate ? privateData?.evidence ?? [] : []), ...state.localEvidence], [target, profile.evidence, usePrivate, privateData, state.localEvidence]);
  const context = useMemo(() => ({ peers: peersFor(rows, target), insights: privateData?.insights, evidence: evidencePool, cycle: state.preferredCycle }),
    [rows, target, privateData, evidencePool, state.preferredCycle]);
  const strategySignature = JSON.stringify(strategy);
  const brief = useMemo(() => buildBrief({ profile, target, settings, context }),
    // Strategy settings drive the brief; document-only settings do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, target, context, strategySignature]);
  const limitFor = docType => state.drafts[draftSlug(docType.id, target)]?.limit ?? docType.limit;
  const limit = limitFor(currentType);
  const autoDraft = tailorDocument({ profile, target, type, settings, limit, context: { ...context, brief } });
  const draft = record?.text ?? autoDraft;
  const displayedState = record?.state ?? `Auto-tailored${target ? ` for ${targetName(target)}` : ''}`;
  const evidenceIds = useMemo(() => new Set(brief.evidence.map(item => item.id)), [brief.evidence]);
  const hooks = useMemo(() => hookOptions(profile, privateData?.insights), [profile, privateData]);
  const questions = useMemo(() => questionOptions(profile, privateData?.insights, evidenceIds), [profile, privateData, evidenceIds]);
  const cited = type === 'cv' ? brief.evidence : brief.stories.slice(0, settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 5 : 3);
  const over = limit && countPending(draft, limit);

  function patch(transform, draftKey = key) {
    update(current => ({ ...current, drafts: { ...current.drafts, [draftKey]: transform(current.drafts[draftKey] ?? {}) } }));
  }
  function setting(id, value) {
    if (strategyKeys.includes(id)) {
      update(current => ({ ...current, strategies: { ...current.strategies, [strategyKey]: { ...strategyDefaults, ...current.strategies?.[strategyKey], [id]: value } } }));
      setNotice(Object.values(state.drafts).some(item => item?.text !== undefined)
        ? 'Strategy updated for every document of this target. Edited drafts keep your text until you regenerate them.' : '');
      return;
    }
    patch(item => ({ ...item, settings: { ...item.settings, [id]: value } }));
    setNotice(record?.text !== undefined ? 'Settings updated. Regenerate this document to apply them.' : '');
  }
  function resetFeedback() {
    setNotice(''); setHistory(false); setReviewedVersion(null);
  }
  function generate() {
    patch(item => ({ ...item, text: autoDraft, state: 'Generated draft', versions: previousVersion(item) }));
    setNotice('A new draft is ready. Previous edits are in version history.');
  }
  function generateAll() {
    update(current => {
      const drafts = { ...current.drafts };
      for (const doc of docTypes) {
        const draftKey = draftSlug(doc.id, target);
        const item = drafts[draftKey] ?? {};
        const docSettings = { ...defaults, ...item.settings, ...strategy, contact: current.prefs?.contact ?? '' };
        const text = tailorDocument({ profile, target, type: doc.id, settings: docSettings, limit: item.limit ?? doc.limit, context: { ...context, brief } });
        drafts[draftKey] = { ...item, text, state: 'Generated draft', versions: item.text === text ? item.versions ?? [] : previousVersion(item) };
      }
      return { ...current, drafts };
    });
    setNotice(`All ${docTypes.length} documents were tailored${target ? ` for ${targetName(target)}` : ''}. Earlier edits are saved in each document's version history.`);
  }
  async function polish() {
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/polish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          targetId: target && !target.custom ? target.id : '', type, tone: settings.tone, depth: settings.depth, priority: settings.priority,
          omit: settings.omit.filter(id => profile.evidence.some(item => item.id === id)), limit,
        }),
      });
      const value = await response.json();
      if (!response.ok || typeof value.text !== 'string' || !value.text.trim()) throw new Error();
      patch(item => ({ ...item, text: value.text, state: 'AI-assisted draft', versions: previousVersion({ ...item, text: item.text ?? autoDraft }) }));
      setNotice('Public-evidence draft generated. Review the wording and any claims before using it.');
    } catch { setNotice('The writing service was unavailable. Your draft is still here.'); }
    finally { setBusy(false); }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setNotice('Draft copied.');
    } catch { setNotice('Clipboard access is unavailable. Download the draft to keep a copy.'); }
  }

  return <>
    <section className="page-heading">
      <div><div className="heading-meta"><span className="accent-dot" /> APPLICATION MATERIALS</div>
        <h1>Application Studio</h1><p>Every document re-tailors itself to the target you pick. Edit freely: your changes are kept per target and per document.</p></div>
      <div className="heading-actions">
        <button className="btn outline" type="button" onClick={() => go('tracker')}><ArrowLeft size={16} /> Back to tracker</button>
        <button className="btn primary" type="button" onClick={generateAll}><Wand2 size={16} /> Tailor all documents</button>
      </div>
    </section>
    <section className="target-strip" aria-label="Draft target">
      <div className="target-symbol"><PencilLine size={20} /></div>
      <div><strong>{targetName(target)}</strong><p>{target ? `${target.school.name} · ${target.program.name}` : 'Use your full profile or select a doctoral target.'}</p></div>
      {target && <Status value={target.gre} kind="gre" />}
      <button type="button" className="btn outline change-target" onClick={() => document.getElementById('active-target')?.focus()}>
        Change target
      </button>
    </section>
    <CoachBrief brief={brief} target={target} />
    <div className="doc-tabs" role="group" aria-label="Application document">
      {docTypes.map(doc => {
        const edited = state.drafts[draftSlug(doc.id, target)]?.text !== undefined;
        return <button type="button" key={doc.id} className={doc.id === type ? 'active' : ''} aria-pressed={doc.id === type}
          onClick={() => { setType(doc.id); resetFeedback(); }}><FileText size={15} />{doc.label}{edited && <span className="edited-dot" title="Saved draft" />}</button>;
      })}
    </div>
    <div className="studio-grid">
      <section className="editor" aria-label="Draft editor">
        <header className="editor-head"><div><span className="item-meta">EDITABLE DOCUMENT</span><h2>{currentType.label}</h2></div><span className="draft-badge">{displayedState}</span></header>
        <div className="editor-tools">
          <button type="button" className="btn blank-btn settings-shortcut" onClick={() => document.getElementById('draft-settings')?.scrollIntoView({ block: 'start' })}><SlidersHorizontal size={16} /> Settings</button>
          <button type="button" className="btn blank-btn" onClick={() => { setHistory(!history); setReviewedVersion(null); }} aria-expanded={history}><History size={16} /> Versions</button>
          <button type="button" className="btn blank-btn" onClick={copy}><Clipboard size={16} /> Copy</button>
          <button type="button" className="btn blank-btn" onClick={() => {
            downloadDraft(`Namit-Shrivastava-${type}-${target?.id || 'master'}`, draft); setNotice('Text draft downloaded.');
          }}><Download size={16} /> Download</button>
          <button type="button" className="btn blank-btn" onClick={() => window.print()}><Printer size={16} /> Print / PDF</button>
        </div>
        {history && <div className="history-box"><strong>Version history</strong>
          {!record?.versions?.length && <p>No previous versions yet. Generating a new draft will preserve your current edits here.</p>}
          {record?.versions?.map((version, index) => <button type="button" className="btn outline" key={`${version.createdAt}-${index}`}
            onClick={() => setReviewedVersion(index)}>{formatDate(version.createdAt)} · {version.state ?? 'Draft'} {index + 1}</button>)}
          {reviewedVersion !== null && record?.versions?.[reviewedVersion] && <div className="version-preview">
            <pre>{record.versions[reviewedVersion].text}</pre>
            <button type="button" className="btn outline" onClick={() => {
              const version = record.versions[reviewedVersion];
              patch(item => ({ ...item, text: version.text, state: version.state, versions: previousVersion(item) }));
              setReviewedVersion(null);
              setNotice('Previous version restored.');
            }}><RotateCcw size={15} /> Restore version</button></div>}
        </div>}
        <label className="draft-label"><span className="sr-only">{currentType.label} draft</span>
          <textarea spellCheck rows={22} value={draft} onChange={e => {
            const text = e.target.value;
            patch(item => ({ ...item, text, state: 'Edited draft' }));
            setNotice('');
          }} /></label>
        <div className="editor-footer">
          <span className={over ? 'word-warning' : ''}>{countWords(draft)} words{limit ? ` / ${limit} limit` : ''}{over ? ` · ${over} over` : ''}
            {(draft.match(/\[[^\]]+\]/g) ?? []).length > 0 && <> · {(draft.match(/\[[^\]]+\]/g) ?? []).length} bracketed notes to replace</>}</span>
          <button type="button" className="btn outline" onClick={() => {
            patch(item => ({ ...item, text: draft, state: 'Reviewed' })); setNotice('Draft marked reviewed.');
          }}><Check size={15} /> Mark reviewed</button>
        </div>
        {notice && <div className="notice" role="status">{notice}</div>}
        <div className="print-document" aria-hidden="true">{draft}</div>
      </section>
      <aside className="studio-controls" aria-label="Draft customization">
        {target?.program.applicationNotes && <Section title="Program instructions">
          <p className="muted">{target.program.applicationNotes}</p>
          <SourceLink url={target.program.applicationNotesUrl || target.program.url}>Official instructions</SourceLink>
        </Section>}
        <Section title="Strategy for this target" id="draft-settings">
          <div className="studio-section-icon"><Compass size={17} /></div>
          <p className="field-hint">Shared by all {docTypes.length} documents for {target ? targetName(target) : 'your master profile'}.</p>
          <label className="field">Positioning<select value={settings.positioning} onChange={e => setting('positioning', e.target.value)}>
            <option value="">Auto: {brief.positioning.label}</option>
            {Object.entries(positionings).map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}</select></label>
          <label className="field">Opening<select value={settings.hook} onChange={e => setting('hook', e.target.value)}>
            <option value="auto">Auto: best match</option>
            {hooks.map(hook => <option key={hook.id} value={hook.id}>{hook.source.replace('Suggested from your record', 'Suggested')} · {hook.text.slice(0, 70)}…</option>)}</select></label>
          <label className="field">Lead research question<select value={settings.questionId} onChange={e => setting('questionId', e.target.value)}>
            <option value="auto">Auto: best match</option>
            {questions.map(question => <option key={question.id} value={question.id}>{question.short ?? question.text.slice(0, 80)}</option>)}</select></label>
          <label className="field">Research emphasis<select value={settings.priority} onChange={e => setting('priority', e.target.value)}>
            <option value="">Match to target</option>{profile.themes.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select></label>
          <label className="check-field"><input type="checkbox" checked={settings.peers !== false} onChange={e => setting('peers', e.target.checked)} /> Mention a second faculty member when the route has one</label>
        </Section>
        <Section title="This document">
          <div className="studio-section-icon"><SlidersHorizontal size={17} /></div>
          <div className="control-grid">
            <label className="field">Tone<select value={settings.tone} onChange={e => setting('tone', e.target.value)}><option>Direct</option><option>Scholarly</option><option>Reflective</option></select></label>
            <label className="field">Detail<select value={settings.depth} onChange={e => setting('depth', e.target.value)}><option>Balanced</option><option>Concise</option><option>Technical</option></select></label>
          </div>
          {type === 'cv' && <label className="field">Section order<select value={settings.sections} onChange={e => setting('sections', e.target.value)}>
            <option>Education first</option><option>Research first</option></select></label>}
          {type === 'followup' && <label className="field">Follow-up type<select value={settings.followup} onChange={e => setting('followup', e.target.value)}>
            <option value="no-reply">No reply after 10 days</option><option value="after-meeting">Thank-you after a meeting</option><option value="after-submission">After submitting the application</option></select></label>}
          {!['cv', 'onepager'].includes(type) && <label className="field">Word limit<input type="number" min="30" max="5000" value={limit} onChange={e => {
            const value = Math.min(5000, Math.max(0, Number(e.target.value)));
            patch(item => ({ ...item, limit: value }));
          }} /></label>}
          {['cv', 'onepager'].includes(type) && <label className="field">Contact line (stays in this browser)<input value={state.prefs?.contact ?? ''} placeholder="Email · Phone · City"
            onChange={e => update(current => ({ ...current, prefs: { ...current.prefs, contact: e.target.value } }))} /></label>}
          {!['cv', 'onepager'].includes(type) && <details className="expand settings-more">
            <summary>Prompt &amp; personal input <ChevronDown size={14} /></summary>
            <label className="field">Exact application prompt<textarea rows={2} value={settings.prompt} onChange={e => setting('prompt', e.target.value)} /></label>
            <label className="field">Your opening or motivation, in your words<textarea rows={3} value={settings.motivation} onChange={e => setting('motivation', e.target.value)} /></label>
            <label className="field">{['outreach', 'followup'].includes(type) ? 'Question for the professor' : 'Your own research question'}<textarea rows={2} value={settings.question} onChange={e => setting('question', e.target.value)} /></label>
          </details>}
          <button type="button" className="btn primary generate" onClick={generate}><Sparkles size={16} /> Regenerate this document</button>
          {canPolish && !['cv', 'onepager'].includes(type) && <button type="button" className="btn outline generate" onClick={polish} disabled={busy}>
            <Sparkles size={15} />{busy ? 'Writing draft…' : 'Polish with public evidence'}</button>}
          {canPolish && !['cv', 'onepager'].includes(type) && <p className="field-hint">Polish uses Cloudflare AI with public evidence. Your edits and private evidence stay in this browser.</p>}
        </Section>
        <Section title="Evidence for this draft">
          <div className="studio-section-icon"><BookOpen size={17} /></div>
          <p className="muted">{cited.length} {cited.length === 1 ? 'item leads' : 'items lead'} this draft, ranked by relevance to {target ? targetName(target) : 'your profile'}.</p>
          <button type="button" className="btn blank-btn evidence-button" aria-expanded={evidenceOpen} onClick={() => setEvidenceOpen(!evidenceOpen)}>
            {evidenceOpen ? 'Hide evidence options' : 'Choose evidence for this target'} <ChevronDown size={14} /></button>
          {(evidenceOpen ? evidencePool : cited.slice(0, 3)).map(item => <EvidenceItem key={item.id} item={item}
            toggle={evidenceOpen ? () => setting('omit', settings.omit.includes(item.id) ? settings.omit.filter(id => id !== item.id) : [...settings.omit, item.id]) : null}
            hidden={settings.omit.includes(item.id)} />)}
          <button type="button" className="btn blank-btn" onClick={() => go('library')}>Open evidence library <ArrowRight size={15} /></button>
        </Section>
      </aside>
    </div>
  </>;
}

function validatedEvidence(value, themes) {
  if (!Array.isArray(value) || !value.length || value.length > 100) throw new Error('Choose a JSON array containing 1 to 100 evidence items.');
  return value.map(row => {
    if (!row || typeof row.title !== 'string' || !row.title.trim() || typeof row.summary !== 'string' || !row.summary.trim()) {
      throw new Error('Each item needs a title and summary.');
    }
    return {
      id: crypto.randomUUID(), title: row.title.trim().slice(0, 180), summary: row.summary.trim().slice(0, 1000),
      details: typeof row.details === 'string' ? row.details.trim().slice(0, 4000) : '',
      applicationLine: typeof row.applicationLine === 'string' ? row.applicationLine.trim().slice(0, 400) : '',
      kind: supportedKinds.includes(row.kind) ? row.kind : 'Experience',
      themeIds: Array.isArray(row.themeIds) ? row.themeIds.filter(id => themes.some(theme => theme.id === id)) : [],
      year: Number.isInteger(row.year) && row.year >= 1900 && row.year <= 2100 ? row.year : null,
    };
  });
}

export function Library({ profile, localEvidence, update, privateData, usePrivate }) {
  const [status, setStatus] = useState('');
  const [review, setReview] = useState([]);
  const [form, setForm] = useState(false);
  const [pendingRemove, setPendingRemove] = useState(null);
  const input = useRef(null);
  const labEvidence = privateData?.evidence ?? [];
  async function readFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > 512_000) throw new Error('Choose a JSON file under 500 KB.');
      const parsed = JSON.parse(await file.text());
      setReview(validatedEvidence(parsed, profile.themes));
      setStatus('');
    } catch (err) { setStatus(err instanceof SyntaxError ? 'The file must contain valid JSON.' : err.message); }
  }
  return <>
    <section className="page-heading"><div><div className="heading-meta"><span className="accent-dot" /> CANDIDATE PROFILE</div>
      <h1>Evidence Library</h1><p>The record every tailored document draws from. Public items ship with the site; private items never leave this machine.</p></div>
      <div className="heading-actions">
        <button className="btn outline" type="button" onClick={() => input.current?.click()}><Upload size={16} /> Import evidence</button>
        <button className="btn primary" type="button" onClick={() => setForm(!form)}><Plus size={16} /> Add evidence</button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={readFile} aria-label="Import evidence JSON" />
      </div>
    </section>
    {status && <p className="notice" role="status">{status}</p>}
    {form && <Section title="Add a private evidence item"><form className="library-form" onSubmit={e => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      try {
        const items = validatedEvidence([{
          title: formData.get('title'), summary: formData.get('summary'), details: formData.get('details'), applicationLine: formData.get('applicationLine'),
          kind: formData.get('kind'), themeIds: formData.getAll('theme'),
        }], profile.themes);
        update(current => ({ ...current, localEvidence: [...current.localEvidence, ...items] }));
        setForm(false);
        setStatus('Evidence added to this browser.');
      } catch (err) { setStatus(err.message); }
    }}>
      <div className="control-grid"><label className="field">Title<input name="title" maxLength={180} required /></label>
        <label className="field">Type<select name="kind">{supportedKinds.map(kind => <option key={kind}>{kind}</option>)}</select></label></div>
      <label className="field">Summary<textarea name="summary" rows={3} maxLength={1000} required /></label>
      <label className="field">Details<textarea name="details" rows={3} maxLength={4000} /></label>
      <label className="field">Sentence for your SOP (first person)<textarea name="applicationLine" rows={2} maxLength={400} /></label>
      <fieldset><legend>Research themes</legend><div className="choice-grid">{profile.themes.map(theme =>
        <label key={theme.id}><input name="theme" value={theme.id} type="checkbox" />{theme.label}</label>)}</div></fieldset>
      <button className="btn primary" type="submit">Save evidence</button>
    </form></Section>}
    {review.length > 0 && <Section title="Review evidence before import"><p className="muted">{review.length} items. Approved items are stored in this browser.</p>
      <div className="library-items">{review.map(item => <EvidenceItem key={item.id} item={item} />)}</div>
      <div className="heading-actions"><button className="btn primary" type="button" onClick={() => {
        update(current => ({ ...current, localEvidence: [...current.localEvidence, ...review.filter(item =>
          !current.localEvidence.some(existing => existing.title === item.title && existing.summary === item.summary))] }));
        setReview([]); setStatus('Reviewed evidence imported into this browser.');
      }}>Import reviewed items</button><button className="btn outline" type="button" onClick={() => setReview([])}>Cancel</button></div>
    </Section>}
    <div className="library-grid">
      <Section title="Public profile">
        <div className="profile-blurb"><span className="avatar">NS</span><div><strong>{profile.name}</strong><p>{profile.headline}</p></div></div>
        <p className="muted">{profile.summary}</p>
        <div className="link-row"><SourceLink url={profile.links?.portfolio}>Portfolio</SourceLink><SourceLink url={profile.links?.orcid}>ORCID</SourceLink><SourceLink url={profile.links?.github}>GitHub</SourceLink></div>
        <div className="theme-list">{profile.themes.map(theme => <span className="theme" key={theme.id} title={theme.description}>{theme.label}</span>)}</div>
        <div className="library-items">{profile.evidence.map(item => <EvidenceItem key={item.id} item={item} />)}</div>
      </Section>
      <div className="library-stack">
        <Section title="Lab work evidence (private)">
          <p className="muted"><LockKeyhole size={13} /> {labEvidence.length
            ? `${labEvidence.length} sanitized items from your Data Scientist II work, loaded from phd-workspace/private on this machine only. They stay out of tailored drafts unless you turn them on, because internal lab work needs your approval before it goes into an application.`
            : 'Run the workspace locally to load sanitized lab-work evidence from phd-workspace/private. It is never deployed or committed.'}</p>
          {labEvidence.length > 0 && <label className="check-field"><input type="checkbox" checked={usePrivate}
            onChange={e => update(current => ({ ...current, prefs: { ...current.prefs, usePrivateEvidence: e.target.checked } }))} /> Use lab evidence in tailored drafts</label>}
          <div className="library-items">{labEvidence.map(item => <div key={item.id}><EvidenceItem item={item} />{item.tier && <span className="status neutral tier">Evidence tier {item.tier}</span>}</div>)}</div>
        </Section>
        <Section title="Added in this browser">
          <p className="muted">Add or import reviewed contribution summaries. This library stays in your browser.</p>
          <div className="library-items">{localEvidence.map(item => <div key={item.id}><EvidenceItem item={item} />
            {pendingRemove === item.id ? <div className="heading-actions"><button type="button" className="btn outline" onClick={() => {
              update(current => ({ ...current, localEvidence: current.localEvidence.filter(entry => entry.id !== item.id) }));
              setPendingRemove(null);
            }}>Confirm removal</button><button type="button" className="btn blank-btn" onClick={() => setPendingRemove(null)}>Cancel</button></div>
              : <button type="button" className="btn blank-btn" onClick={() => setPendingRemove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button>}</div>)}</div>
        </Section>
      </div>
    </div>
  </>;
}

