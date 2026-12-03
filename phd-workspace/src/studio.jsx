import React, { useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Clipboard, Download, FileText, History, PencilLine,
  Plus, Printer, RotateCcw, SlidersHorizontal, Sparkles, Upload,
} from 'lucide-react';
import { compileDraft, countPending, countWords, defaults, docTypes, draftContext, targetName } from './model.mjs';
import { EvidenceItem, formatDate, Section, SourceLink, Status } from './ui.jsx';

const draftSlug = (type, target) => `${target?.id || 'master'}--${type}`;
const supportedKinds = ['Research', 'Publication', 'Experience', 'Education', 'Project', 'Award', 'Service'];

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

export function Studio({ profile, state, update, target, go, canPolish }) {
  const [type, setType] = useState('cv');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const currentType = docTypes.find(doc => doc.id === type);
  const key = draftSlug(type, target);
  const record = state.drafts[key];
  const settings = { ...defaults, ...record?.settings };
  const currentProfile = { ...profile, evidence: [...profile.evidence, ...state.localEvidence] };
  const limit = record?.limit ?? currentType.limit;
  const autoDraft = compileDraft(currentProfile, target, type, settings, limit);
  const draft = record?.text ?? autoDraft;
  const displayedState = record?.state ?? 'Generated draft';
  const sourceItems = target?.evidence ?? currentProfile.evidence;
  const cited = draftContext(currentProfile, target, settings, type);
  const over = limit && countPending(draft, limit);

  function patch(transform) {
    update(current => ({ ...current, drafts: { ...current.drafts, [key]: transform(current.drafts[key] ?? {}) } }));
  }
  function setting(id, value) {
    patch(item => ({ ...item, settings: { ...defaults, ...item.settings, [id]: value } }));
    setNotice(record?.text !== undefined ? 'Settings updated. Generate a new version to apply them.' : '');
  }
  function resetFeedback() {
    setNotice('');
    setHistory(false);
    setReviewedVersion(null);
  }
  function generate() {
    patch(item => ({ ...item, text: autoDraft, state: 'Generated draft', versions: previousVersion(item) }));
    setNotice('A new draft is ready. Previous edits are in version history.');
  }
  async function polish() {
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/polish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          targetId: target?.id || '', type, tone: settings.tone, depth: settings.depth, priority: settings.priority,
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
        <h1>Application Studio</h1><p>Tailor each document to a target and revise it in your own voice.</p></div>
      <button className="btn outline" type="button" onClick={() => go('tracker')}><ArrowLeft size={16} /> Back to tracker</button>
    </section>
    <section className="target-strip" aria-label="Draft target">
      <div className="target-symbol"><PencilLine size={20} /></div>
      <div><strong>{targetName(target)}</strong><p>{target ? `${target.school.name} · ${target.program.name}` : 'Use your full profile or select a doctoral target.'}</p></div>
      {target && <Status value={target.gre} kind="gre" />}
      <button type="button" className="btn outline change-target" onClick={() => document.getElementById('active-target')?.focus()}>
        Change target
      </button>
    </section>
    <div className="doc-tabs" role="group" aria-label="Application document">
      {docTypes.map(doc => <button type="button" key={doc.id} className={doc.id === type ? 'active' : ''} aria-pressed={doc.id === type}
        onClick={() => { setType(doc.id); resetFeedback(); }}><FileText size={15} />{doc.label}</button>)}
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
          <textarea spellCheck rows={19} value={draft} onChange={e => {
            const text = e.target.value;
            patch(item => ({ ...item, text, state: 'Edited draft' }));
            setNotice('');
          }} /></label>
        <div className="editor-footer">
          <span className={over ? 'word-warning' : ''}>{countWords(draft)} words{limit ? ` / ${limit} limit` : ''}{over ? ` · ${over} over` : ''}</span>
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
        <Section title="Draft settings" id="draft-settings">
          <div className="studio-section-icon"><SlidersHorizontal size={17} /></div>
          <div className="control-grid">
            <label className="field">Tone<select value={settings.tone} onChange={e => setting('tone', e.target.value)}><option>Direct</option><option>Scholarly</option><option>Reflective</option></select></label>
            <label className="field">Detail<select value={settings.depth} onChange={e => setting('depth', e.target.value)}><option>Balanced</option><option>Concise</option><option>Technical</option></select></label>
          </div>
          <label className="field">Research emphasis<select value={settings.priority} onChange={e => setting('priority', e.target.value)}>
            <option value="">Match to target</option>{profile.themes.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select></label>
          {type === 'cv' ? <label className="field">Section order<select value={settings.sections} onChange={e => setting('sections', e.target.value)}>
            <option>Research first</option><option>Education first</option></select></label>
            : <label className="field">Word limit<input type="number" min="30" max="5000" value={limit} onChange={e => {
              const value = Math.min(5000, Math.max(0, Number(e.target.value)));
              patch(item => ({ ...item, limit: value }));
            }} /></label>}
          {type !== 'cv' && <details className="expand settings-more">
            <summary>Prompt &amp; personal input <ChevronDown size={14} /></summary>
            <label className="field">Exact application prompt<textarea rows={2} value={settings.prompt} onChange={e => setting('prompt', e.target.value)} /></label>
            <label className="field">Your motivation or answer<textarea rows={2} value={settings.motivation} onChange={e => setting('motivation', e.target.value)} /></label>
            <label className="field">{type === 'outreach' ? 'Question for the professor' : 'Your research question'}<textarea rows={2} value={settings.question} onChange={e => setting('question', e.target.value)} /></label>
          </details>}
          <button type="button" className="btn primary generate" onClick={generate}><Sparkles size={16} /> Generate draft</button>
          {canPolish && type !== 'cv' && <button type="button" className="btn outline generate" onClick={polish} disabled={busy}>
            <Sparkles size={15} />{busy ? 'Writing draft…' : 'Polish with public evidence'}</button>}
          {canPolish && type !== 'cv' && <p className="field-hint">Polish uses Cloudflare AI with public evidence. Your edits and private evidence stay in this browser.</p>}
        </Section>
        <Section title="Evidence for this draft">
          <div className="studio-section-icon"><BookOpen size={17} /></div>
          <p className="muted">{cited.length} {cited.length === 1 ? 'item available' : 'items available'} for this draft.</p>
          <button type="button" className="btn blank-btn evidence-button" aria-expanded={evidenceOpen} onClick={() => setEvidenceOpen(!evidenceOpen)}>
            {evidenceOpen ? 'Hide evidence options' : 'Customize evidence'} <ChevronDown size={14} /></button>
          {(evidenceOpen ? sourceItems : cited.slice(0, 2)).map(item => <EvidenceItem key={item.id} item={item}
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
      kind: supportedKinds.includes(row.kind) ? row.kind : 'Experience',
      themeIds: Array.isArray(row.themeIds) ? row.themeIds.filter(id => themes.some(theme => theme.id === id)) : [],
      year: Number.isInteger(row.year) && row.year >= 1900 && row.year <= 2100 ? row.year : null,
    };
  });
}

export function Library({ profile, localEvidence, update }) {
  const [status, setStatus] = useState('');
  const [review, setReview] = useState([]);
  const [form, setForm] = useState(false);
  const [pendingRemove, setPendingRemove] = useState(null);
  const input = useRef(null);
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
      <h1>Evidence Library</h1><p>Review the experience and research behind your application materials.</p></div>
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
          title: formData.get('title'), summary: formData.get('summary'), details: formData.get('details'), kind: formData.get('kind'), themeIds: formData.getAll('theme'),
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
        <p className="muted">{profile.summary}</p><SourceLink url="https://namo507.github.io/">Portfolio</SourceLink>
        <div className="theme-list">{profile.themes.map(theme => <span className="theme" key={theme.id} title={theme.description}>{theme.label}</span>)}</div>
        <div className="library-items">{profile.evidence.map(item => <EvidenceItem key={item.id} item={item} />)}</div>
      </Section>
      <Section title="Private evidence">
        <p className="muted">Add or import reviewed contribution summaries. This library stays in your browser.</p>
        <div className="library-items">{localEvidence.map(item => <div key={item.id}><EvidenceItem item={item} />
          {pendingRemove === item.id ? <div className="heading-actions"><button type="button" className="btn outline" onClick={() => {
            update(current => ({ ...current, localEvidence: current.localEvidence.filter(entry => entry.id !== item.id) }));
            setPendingRemove(null);
          }}>Confirm removal</button><button type="button" className="btn blank-btn" onClick={() => setPendingRemove(null)}>Cancel</button></div>
            : <button type="button" className="btn blank-btn" onClick={() => setPendingRemove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button>}</div>)}</div>
      </Section>
    </div>
  </>;
}
