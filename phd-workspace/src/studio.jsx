import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Clipboard, Compass, Download, FileText, History,
  LockKeyhole, PencilLine, Plus, Printer, RotateCcw, Send, SlidersHorizontal, Sparkles, Upload, Wand2,
} from 'lucide-react';
import { auditDraft, distinctiveTerms, nearestDocuments, voiceProfile, wordCount } from './audit.mjs';
import {
  complianceChecklist, differenceMatrix, expectationsFor, experienceAtoms, followUpPlan, forgeIdeas, growthPrompts, ledgerStatus, markForRewrite,
  modeFor, paperShortlist, piText, pipelineStages, radarFlags, scaffoldFor, tensionsIn, transferMap, whyPhdStatus,
} from './coach.mjs';
import { AuditPanel, Checklist, ModeBanner, PiRadar, ReadThink, SendPanel, SlotWriter } from './coachui.jsx';
import { targetText } from './fit.mjs';
import {
  buildBrief, countPending, countWords, defaults, docTypes, hookOptions, peersFor, positionings, questionOptions,
  tailorDocument, targetName,
} from './model.mjs';
import { desktop, device, here } from './platform.mjs';
import { EvidenceItem, formatDate, Section, SourceLink, Status } from './ui.jsx';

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

const steps = [
  { id: 'radar', label: 'PI Radar', icon: Compass },
  { id: 'read', label: 'Read & Think', icon: BookOpen },
  { id: 'write', label: 'Write', icon: PencilLine },
  { id: 'send', label: 'Send & Follow-up', icon: Send },
];
const exportGated = new Set(['outreach', 'sop', 'personal', 'research']);
const noneInserted = [];

function assembleSlots(type, slots, values, expectations, profile) {
  const text = id => (values[id] ?? '').trim();
  if (type === 'outreach') {
    const greeting = expectations?.last ? `Dear Professor ${expectations.last},` : 'Dear Professor,';
    return [text('subject') && `Subject: ${text('subject').replace(/^subject:\s*/i, '')}`, greeting,
      [text('spark'), text('thinking')].filter(Boolean).join(' '), text('bridge'), [text('ask'), text('logistics')].filter(Boolean).join(' '),
      text('signoff') || profile.name].filter(Boolean).join('\n\n');
  }
  return slots.map(slot => text(slot.id)).filter(Boolean).join('\n\n');
}

export function Studio({ openCV, profile, rows, state, update, target, go, canPolish, privateData, live, policies, refresher }) {
  const [step, setStep] = useState(target?.faculty ? 'radar' : 'write');
  const [type, setType] = useState(target?.faculty ? 'outreach' : 'sop');
  const [writeView, setWriteView] = useState('');
  const [lens, setLens] = useState('all');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [reviewedVersion, setReviewedVersion] = useState(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const currentType = docTypes.find(doc => doc.id === type);
  const key = draftSlug(type, target);
  const strategyKey = target?.id || 'master';
  const coachKey = strategyKey;
  const coach = state.coach?.[coachKey] ?? {};
  const record = state.drafts[key];
  const strategy = { ...strategyDefaults, ...state.strategies?.[strategyKey] };
  const settings = { ...defaults, ...record?.settings, ...strategy, contact: state.prefs?.contact ?? '' };
  const usePrivate = Boolean(state.prefs?.usePrivateEvidence);
  const evidencePool = useMemo(() => target?.evidence
    ?? [...profile.evidence, ...(usePrivate ? privateData?.evidence ?? [] : []), ...state.localEvidence], [target, profile.evidence, usePrivate, privateData, state.localEvidence]);
  const evidenceTitles = useMemo(() => Object.fromEntries(evidencePool.map(item => [item.id, item.title])), [evidencePool]);

  // ---- what this PI expects, and the material the coach works from ----
  const expectations = useMemo(() => expectationsFor(target, live ?? {}, policies, state.preferredCycle), [target, live, policies, state.preferredCycle]);
  const targetDoc = useMemo(() => (target?.faculty ? piText(expectations) : ''), [target, expectations]);
  const corpus = useMemo(() => rows.filter(row => row.faculty && row.id !== target?.id)
    .map(row => ({ id: row.id, name: row.faculty.name, text: targetText(row.faculty, row.program, row.works) })), [rows, target]);
  const distinctive = useMemo(() => (targetDoc ? distinctiveTerms(targetDoc, [targetDoc, ...corpus.map(item => item.text)]) : []), [targetDoc, corpus]);
  const others = useMemo(() => (targetDoc ? nearestDocuments(targetDoc, corpus, 50) : []), [targetDoc, corpus]);
  const atoms = useMemo(() => experienceAtoms(evidencePool, profile.skills), [evidencePool, profile.skills]);
  const applicantText = useMemo(() => atoms.map(atom => atom.text).join(' '), [atoms]);
  const shortlist = useMemo(() => paperShortlist(expectations, applicantText), [expectations, applicantText]);
  const transfer = useMemo(() => (target?.faculty ? transferMap(atoms, expectations) : []), [atoms, expectations, target]);
  const evidenceIdSet = useMemo(() => new Set(evidencePool.map(item => item.id)), [evidencePool]);
  const ideas = useMemo(() => forgeIdeas({ expectations: target?.faculty ? expectations : null, lens, evidenceIds: evidenceIdSet }), [expectations, lens, evidenceIdSet, target]);
  const draftIdeas = useMemo(() => forgeIdeas({ expectations: target?.faculty ? expectations : null, lens: 'all', evidenceIds: evidenceIdSet, limit: 3 }), [expectations, evidenceIdSet, target]);
  const tensions = useMemo(() => (target?.faculty ? tensionsIn(expectations) : []), [expectations, target]);
  const growth = useMemo(() => growthPrompts(atoms), [atoms]);
  const ledger = ledgerStatus(coach.ledger);
  const why = whyPhdStatus(state.why);
  const voiceSummary = useMemo(() => (wordCount(state.voice ?? '') >= 120 ? voiceProfile(state.voice) : null), [state.voice]);
  const mode = modeFor({ expectations, type, prefs: state.prefs, targetKey: coachKey });

  const context = useMemo(() => ({
    peers: peersFor(rows, target), insights: privateData?.insights, evidence: evidencePool, cycle: state.preferredCycle,
    ...(target?.faculty ? { expectations, ideas: draftIdeas, paper: shortlist[0] } : {}),
  }), [rows, target, privateData, evidencePool, state.preferredCycle, expectations, draftIdeas, shortlist]);
  const strategySignature = JSON.stringify(strategy);
  const brief = useMemo(() => buildBrief({ profile, target, settings, context }),
    // Strategy settings drive the brief; document-only settings do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, target, context, strategySignature]);
  const limitFor = docType => state.drafts[draftSlug(docType.id, target)]?.limit ?? docType.limit;
  const limit = limitFor(currentType);
  const settingsSignature = JSON.stringify(settings);
  const autoDraft = useMemo(() => tailorDocument({ profile, target, type, settings, limit, context: { ...context, brief } }),
    // settings is rebuilt each render; its JSON signature tracks real changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile, target, type, settingsSignature, limit, context, brief]);
  const generated = useMemo(() => (mode.mode === 'draft' ? markForRewrite(autoDraft) : autoDraft), [mode.mode, autoDraft]);
  const draft = record?.text ?? (mode.mode === 'facts' || mode.mode === 'draft' ? generated : '');
  const recordInserted = record?.inserted;
  const untouched = record?.text === undefined;
  const inserted = useMemo(() => recordInserted ?? (untouched && mode.mode === 'draft' ? [autoDraft] : []), [recordInserted, untouched, mode.mode, autoDraft]);
  const displayedState = record?.state ?? (mode.mode === 'facts' ? `Auto-tailored${target ? ` for ${targetName(target)}` : ''}` : mode.mode === 'draft' ? 'Generated draft to rewrite' : 'Your draft');
  const scaffold = useMemo(() => scaffoldFor(type, {
    expectations: target?.faculty ? expectations : null, paper: shortlist[0], idea: ideas[0], transfer: transfer[0], school: target?.school.name,
    program: target?.program, peers: context.peers,
  }), [type, expectations, shortlist, ideas, transfer, target, context.peers]);
  const prose = mode.mode !== 'facts';
  const slotsAllowed = prose && mode.mode !== 'compliance' && scaffold.slots.length > 0;
  const view = writeView || (slotsAllowed && !record?.text && mode.mode !== 'draft' ? 'slots' : 'document');
  const slotValues = coach.slots?.[type];
  const assembled = useMemo(() => assembleSlots(type, scaffold.slots, slotValues ?? {}, target?.faculty ? expectations : null, profile),
    [type, scaffold.slots, slotValues, target, expectations, profile]);
  // While writing by parts, the checks read the parts as they would be assembled.
  const bySlots = view === 'slots' && slotsAllowed;
  const auditText = bySlots ? assembled : draft;
  const auditInserted = bySlots ? noneInserted : inserted;
  const audit = useMemo(() => (prose ? auditDraft(auditText, {
    type, target: target?.faculty ? { name: target.faculty.name, text: targetDoc } : null, others, works: expectations.papers, concepts: expectations.concepts,
    distinctive, recruiting: expectations.recruiting, profileEvidence: evidencePool, voiceSample: state.voice, inserted: auditInserted,
  }) : null), [prose, auditText, type, target, targetDoc, others, expectations, distinctive, evidencePool, state.voice, auditInserted]);
  const checklist = complianceChecklist({ type, expectations: target?.faculty ? expectations : null, mode, audit: audit && { ...audit, text: auditText }, ledger, why, ticks: coach.ticks?.[type] ?? {} });
  const gateNeeded = ['coach', 'compliance'].includes(mode.mode) && exportGated.has(type);
  const gateReasons = [
    gateNeeded && ['outreach', 'sop', 'research'].includes(type) && !ledger.done && 'read one of their recent papers in Read & Think',
    gateNeeded && ['sop', 'personal', 'research'].includes(type) && !why.done && 'answer four Why-PhD questions',
    mode.mode === 'draft' && audit?.placeholders > 0 && `rewrite the ${audit.placeholders} marked paragraph${audit.placeholders === 1 ? '' : 's'}`,
  ].filter(Boolean);
  const exportLocked = gateReasons.length > 0 && !record?.exportOverride;
  const evidenceIds = useMemo(() => new Set(brief.evidence.map(item => item.id)), [brief.evidence]);
  const hooks = useMemo(() => hookOptions(profile, privateData?.insights), [profile, privateData]);
  const questions = useMemo(() => questionOptions(profile, privateData?.insights, evidenceIds), [profile, privateData, evidenceIds]);
  const cited = type === 'cv' ? brief.evidence : brief.stories.slice(0, settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 5 : 3);
  const over = limit && countPending(draft, limit);
  const flags = useMemo(() => (target ? radarFlags(target, expectations) : []), [target, expectations]);
  const draftOn = Boolean(state.prefs?.draftMode?.[coachKey]);
  const attested = Boolean(state.prefs?.draftAttest?.[coachKey]);
  const saved = target ? state.saved?.[target.id] : null;
  const plan = followUpPlan({ saved, expectations, now: new Date() });
  const matrix = useMemo(() => (step !== 'send' ? [] : differenceMatrix(rows.filter(row => row.saved && row.faculty).slice(0, 8).map(row => {
    const exp = expectationsFor(row, live ?? {}, policies, state.preferredCycle);
    const text = piText(exp);
    const notes = Object.values(state.coach?.[row.id]?.ideas ?? {}).find(note => wordCount(note) >= 8);
    return { id: row.id, name: row.faculty.name, school: row.school.name, distinctive: distinctiveTerms(text, [text, ...corpus.map(item => item.text)], 6),
      idea: notes ? `${notes.slice(0, 110)}${notes.length > 110 ? '…' : ''}` : '', draft: state.drafts[draftSlug('outreach', row)]?.text ?? '' };
  }))), [step, rows, live, policies, state.preferredCycle, state.coach, state.drafts, corpus]);
  const suggestedStage = !target?.faculty ? null
    : wordCount(state.drafts[draftSlug('outreach', target)]?.text ?? '') >= 150 ? 'Email drafted'
      : Object.values(coach.ideas ?? {}).some(note => wordCount(note) >= 40) ? 'Idea formed'
        : ledger.done ? 'Reading done' : expectations.hasRecord ? 'Profile built' : 'Discover';

  function patch(transform, draftKey = key) {
    update(current => ({ ...current, drafts: { ...current.drafts, [draftKey]: transform(current.drafts[draftKey] ?? {}) } }));
  }
  function patchCoach(transform) {
    update(current => ({ ...current, coach: { ...current.coach, [coachKey]: transform(current.coach?.[coachKey] ?? {}) } }));
  }
  function setPref(field, value) {
    update(current => ({ ...current, prefs: { ...current.prefs, [field]: { ...current.prefs?.[field], [coachKey]: value } } }));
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
    setNotice(''); setHistory(false); setReviewedVersion(null); setWriteView('');
  }
  function generate() {
    patch(item => ({ ...item, text: generated, inserted: mode.mode === 'draft' ? [autoDraft] : [], state: mode.mode === 'draft' ? 'Generated draft to rewrite' : 'Generated', versions: previousVersion(item) }));
    setNotice(mode.mode === 'draft' ? 'A new draft is ready. Rewrite every marked paragraph in your own words; earlier text is in version history.' : 'The CV was re-tailored. Earlier text is in version history.');
  }
  function generateAll() {
    update(current => {
      const drafts = { ...current.drafts };
      for (const doc of docTypes) {
        const docMode = modeFor({ expectations, type: doc.id, prefs: current.prefs, targetKey: coachKey });
        if (!['draft', 'facts'].includes(docMode.mode)) continue;
        const draftKey = draftSlug(doc.id, target);
        const item = drafts[draftKey] ?? {};
        const docSettings = { ...defaults, ...item.settings, ...strategy, contact: current.prefs?.contact ?? '' };
        const raw = tailorDocument({ profile, target, type: doc.id, settings: docSettings, limit: item.limit ?? doc.limit, context: { ...context, brief } });
        const text = docMode.mode === 'draft' ? markForRewrite(raw) : raw;
        drafts[draftKey] = { ...item, text, inserted: docMode.mode === 'draft' ? [raw] : [], state: docMode.mode === 'draft' ? 'Generated draft to rewrite' : 'Generated', versions: item.text === text ? item.versions ?? [] : previousVersion(item) };
      }
      return { ...current, drafts };
    });
    setNotice(draftOn ? 'Drafts were generated where Draft Mode is allowed, and the CV was re-tailored. Rewrite every marked paragraph before export.' : 'The CV was re-tailored. Prose documents stay yours to write in Coach Mode.');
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
      patch(item => ({ ...item, text: markForRewrite(value.text), inserted: [value.text], state: 'AI-assisted draft to rewrite', versions: previousVersion({ ...item, text: item.text ?? draft }) }));
      setNotice('AI-assisted draft generated from public evidence. Every paragraph is marked for you to rewrite.');
    } catch { setNotice('The writing service was unavailable. Your draft is still here.'); }
    finally { setBusy(false); }
  }
  function exportCheck(action) {
    if (exportLocked) { setNotice(`Before exporting, ${gateReasons.join(' and ')}.`); return; }
    action();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      setNotice('Draft copied.');
    } catch { setNotice('Clipboard access is unavailable. Download the draft to keep a copy.'); }
  }
  function assemble() {
    const text = assembleSlots(type, scaffold.slots, coach.slots?.[type] ?? {}, target?.faculty ? expectations : null, profile);
    patch(item => ({ ...item, text, inserted: [], state: 'Your draft', versions: previousVersion(item) }));
    setWriteView('document');
    setNotice('Your parts are in the document. Read it straight through and smooth the joins yourself.');
  }

  const stepStatus = {
    radar: expectations.hasRecord ? `read ${formatDate(expectations.verifiedAt)}` : target?.faculty ? 'not refreshed' : '',
    read: `${ledger.done} paper${ledger.done === 1 ? '' : 's'} · why ${why.answered}/6`,
    write: audit && audit.words >= 15 ? `slop ${audit.slop.meter}${audit.swap?.score != null ? ` · swap ${audit.swap.score}` : ''}` : mode.mode === 'facts' ? 'record mode' : '',
    send: saved ? plan.stage : 'not saved',
  };

  return <>
    <section className="page-heading">
      <div><div className="heading-meta"><span className="accent-dot" /> APPLICATION MATERIALS</div>
        <h1>Application Studio</h1><p>A research-fit coach, not a ghostwriter: read their work, form your own idea, then write and check it against what this PI asks for.</p></div>
      <div className="heading-actions">
        <button className="btn outline" type="button" onClick={() => go('tracker')}><ArrowLeft size={16} /> Back to tracker</button>
        {target && <button className="btn outline" type="button" onClick={() => openCV(target.id)}><FileText size={16} /> CV tailoring & PDF</button>}
        <button className="btn primary" type="button" onClick={generateAll}><Wand2 size={16} /> {draftOn ? 'Tailor CV and drafts' : 'Tailor CV'}</button>
      </div>
    </section>
    <section className="target-strip" aria-label="Draft target">
      <div className="target-symbol"><PencilLine size={20} /></div>
      <div><strong>{targetName(target)}</strong><p>{target ? `${target.school.name} · ${target.program.name}` : 'Use your full profile or select a doctoral target.'}</p></div>
      {target && <Status value={target.gre} kind="gre" />}
      {target?.faculty && <Status value={target.recruiting} kind="recruiting" />}
      <button type="button" className="btn outline change-target" onClick={() => document.getElementById('active-target')?.focus()}>
        Change target
      </button>
    </section>
    <nav className="step-tabs" aria-label="Studio steps">{steps.map((item, index) => {
      const Icon = item.icon;
      return <button type="button" key={item.id} className={step === item.id ? 'active' : ''} aria-current={step === item.id ? 'step' : undefined} onClick={() => setStep(item.id)}>
        <span className="step-number">{index + 1}</span><Icon size={16} /><span><strong>{item.label}</strong>{stepStatus[item.id] && <small>{stepStatus[item.id]}</small>}</span></button>;
    })}</nav>

    {step === 'radar' && <PiRadar row={target} expectations={expectations} flags={flags} risks={brief.risks} refresher={refresher} cycle={state.preferredCycle} />}

    {step === 'read' && <ReadThink shortlist={shortlist} ledger={coach.ledger ?? {}} ledgerStatus={ledger}
      savePaper={(paper, entry) => patchCoach(item => ({ ...item, ledger: { ...item.ledger, [paper]: typeof entry === 'function' ? entry(item.ledger?.[paper] ?? {}) : entry } }))}
      why={state.why ?? {}} whyStatus={why} setWhy={(id, text) => update(current => ({ ...current, why: { ...current.why, [id]: text } }))}
      voice={state.voice ?? ''} setVoice={text => update(current => ({ ...current, voice: text }))} voiceSummary={voiceSummary}
      ideas={ideas} lens={lens} setLens={setLens} ideaNotes={coach.ideas ?? {}} setIdeaNote={(id, text) => patchCoach(item => ({ ...item, ideas: { ...item.ideas, [id]: text } }))}
      transfer={transfer} transferNotes={coach.transfer ?? {}} setTransferNote={(id, text) => patchCoach(item => ({ ...item, transfer: { ...item.transfer, [id]: text } }))}
      tensions={tensions} growth={growth} policy={expectations.policy} evidenceTitles={evidenceTitles}
      clearTarget={() => { patchCoach(() => ({})); setNotice('Coaching notes for this target were deleted.'); }}
      clearAll={() => { update(current => ({ ...current, coach: {}, why: {}, voice: '' })); setNotice(`All coaching data was deleted from ${device}.`); }} />}

    {step === 'send' && <SendPanel row={target} saved={saved} plan={plan} matrix={matrix}
      save={() => update(current => ({ ...current, saved: { ...current.saved, [target.id]: { stage: suggestedStage ?? 'Discover', note: '', savedAt: new Date().toISOString() } } }))}
      setSaved={value => update(current => ({ ...current, saved: { ...current.saved, [target.id]: value } }))} />}
    {step === 'send' && saved && suggestedStage && pipelineStages.indexOf(suggestedStage) > pipelineStages.indexOf(plan.stage) && <p className="notice">
      Your work suggests the next stage is <strong>{suggestedStage}</strong>. <button type="button" className="btn blank-btn" onClick={() => update(current => ({ ...current, saved: { ...current.saved, [target.id]: { ...current.saved[target.id], stage: suggestedStage } } }))}>Move to {suggestedStage}</button></p>}

    {step === 'write' && <>
      <div className="doc-tabs" role="group" aria-label="Application document">
        {docTypes.map(doc => {
          const edited = state.drafts[draftSlug(doc.id, target)]?.text !== undefined;
          return <button type="button" key={doc.id} className={doc.id === type ? 'active' : ''} aria-pressed={doc.id === type}
            onClick={() => { setType(doc.id); resetFeedback(); }}><FileText size={15} />{doc.label}{edited && <span className="edited-dot" title="Saved draft" />}</button>;
        })}
      </div>
      <ModeBanner mode={mode} type={type} draftOn={draftOn} setDraft={value => setPref('draftMode', value)} attested={attested}
        setAttested={value => setPref('draftAttest', value)} policyKnown={expectations.policy.known} hasProgram={Boolean(target)} />
      <div className="studio-grid">
        <section className="editor" aria-label="Draft editor">
          <header className="editor-head"><div><span className="item-meta">{mode.mode === 'facts' ? 'TAILORED FROM YOUR RECORD' : 'YOUR DOCUMENT'}</span><h2>{currentType.label}</h2></div><span className="draft-badge">{displayedState}</span></header>
          {slotsAllowed && <div className="view-switch" role="group" aria-label="Writing view">
            <button type="button" className={view === 'slots' ? 'active' : ''} aria-pressed={view === 'slots'} onClick={() => setWriteView('slots')}>Write by parts</button>
            <button type="button" className={view === 'document' ? 'active' : ''} aria-pressed={view === 'document'} onClick={() => setWriteView('document')}>Whole document</button></div>}
          {view === 'slots' && slotsAllowed ? <SlotWriter scaffold={scaffold} values={coach.slots?.[type] ?? {}} mode={mode} assemble={assemble}
            setValue={(id, text) => patchCoach(item => ({ ...item, slots: { ...item.slots, [type]: { ...item.slots?.[type], [id]: text } } }))} /> : <>
            <div className="editor-tools">
              <button type="button" className="btn blank-btn settings-shortcut" onClick={() => document.getElementById('draft-settings')?.scrollIntoView({ block: 'start' })}><SlidersHorizontal size={16} /> Settings</button>
              <button type="button" className="btn blank-btn" onClick={() => { setHistory(!history); setReviewedVersion(null); }} aria-expanded={history}><History size={16} /> Versions</button>
              <button type="button" className="btn blank-btn" onClick={() => exportCheck(copy)} aria-disabled={exportLocked}>{exportLocked ? <LockKeyhole size={16} /> : <Clipboard size={16} />} Copy</button>
              <button type="button" className="btn blank-btn" aria-disabled={exportLocked} onClick={() => exportCheck(() => {
                downloadDraft(`Namit-Shrivastava-${type}-${target?.id || 'master'}`, draft); setNotice('Text draft downloaded.');
              })}>{exportLocked ? <LockKeyhole size={16} /> : <Download size={16} />} Download</button>
              <button type="button" className="btn blank-btn" aria-disabled={exportLocked} onClick={() => exportCheck(() => window.print())}><Printer size={16} /> Print / PDF</button>
            </div>
            {exportLocked && <p className="gate-note"><LockKeyhole size={14} /> Export unlocks when you {gateReasons.join(' and ')}.
              <button type="button" className="btn blank-btn" onClick={() => { patch(item => ({ ...item, exportOverride: new Date().toISOString() })); setNotice('Export unlocked for this document. The override is noted with the draft.'); }}>Export anyway</button></p>}
            {history && <div className="history-box"><strong>Version history</strong>
              {!record?.versions?.length && <p>No previous versions yet. Generating or assembling a draft keeps your current text here.</p>}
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
              <textarea spellCheck rows={22} value={draft} placeholder={mode.mode === 'compliance' ? 'Write this statement yourself. The checks on the right review your own writing.' : 'Write here, or use Write by parts to build it slot by slot.'}
                onChange={e => {
                  const text = e.target.value;
                  patch(item => ({ ...item, text, inserted: item.inserted ?? inserted, state: 'Edited draft' }));
                  setNotice('');
                }} /></label>
            <div className="editor-footer">
              <span className={over ? 'word-warning' : ''}>{countWords(draft)} words{limit ? ` / ${limit} limit` : ''}{over ? ` · ${over} over` : ''}
                {(draft.match(/\[[^\]]+\]/g) ?? []).length > 0 && <> · {(draft.match(/\[[^\]]+\]/g) ?? []).length} bracketed notes to replace</>}</span>
              {mode.mode === 'facts' && <button type="button" className="btn outline" onClick={() => {
                patch(item => ({ ...item, text: draft, state: 'Reviewed' })); setNotice('Draft marked reviewed.');
              }}><Check size={15} /> Mark reviewed</button>}
            </div>
          </>}
          {notice && <div className="notice" role="status">{notice}</div>}
          <div className="print-document" aria-hidden="true">{draft}</div>
        </section>
        <aside className="studio-controls" aria-label="Checks and settings">
          {prose && <AuditPanel audit={audit} type={type} hasPi={Boolean(target?.faculty)} />}
          {prose && <Checklist checklist={checklist} ticks={coach.ticks?.[type] ?? {}} readyState={record?.state === 'Ready to send'}
            setTick={(id, value) => patchCoach(item => ({ ...item, ticks: { ...item.ticks, [type]: { ...item.ticks?.[type], [id]: value } } }))}
            markReady={() => {
              patch(item => ({ ...item, text: draft, state: 'Ready to send' }));
              if (type === 'outreach' && saved) update(current => ({ ...current, saved: { ...current.saved, [target.id]: { ...current.saved[target.id], stage: 'Email drafted' } } }));
              setNotice(type === 'outreach' ? 'Marked ready. Send it from your own email, then record it in Send & Follow-up.' : 'Marked ready.');
            }} />}
          {target?.program.applicationNotes && <Section title="Program instructions">
            <p className="muted">{target.program.applicationNotes}</p>
            <SourceLink url={target.program.applicationNotesUrl || target.program.url}>Official instructions</SourceLink>
          </Section>}
          {(mode.mode === 'facts' || mode.mode === 'draft') && <Section title="Strategy for this target" id="draft-settings">
            <div className="studio-section-icon"><Compass size={17} /></div>
            <p className="field-hint">Shared by every generated document for {target ? targetName(target) : 'your master profile'}.</p>
            <label className="field">Positioning<select value={settings.positioning} onChange={e => setting('positioning', e.target.value)}>
              <option value="">Auto: {brief.positioning.label}</option>
              {Object.entries(positionings).map(([id, value]) => <option key={id} value={id}>{value.label}</option>)}</select></label>
            {mode.mode === 'draft' && <label className="field">Opening<select value={settings.hook} onChange={e => setting('hook', e.target.value)}>
              <option value="auto">Auto: best match</option>
              {hooks.map(hook => <option key={hook.id} value={hook.id}>{hook.source.replace('Suggested from your record', 'Suggested')} · {hook.text.slice(0, 70)}…</option>)}</select></label>}
            <label className="field">Lead research question<select value={settings.questionId} onChange={e => setting('questionId', e.target.value)}>
              <option value="auto">Auto: best match{draftIdeas[0] ? ` (idea forge: ${draftIdeas[0].title})` : ''}</option>
              {draftIdeas.map(idea => <option key={idea.id} value={`idea-${idea.id}`}>Idea forge · {idea.title}</option>)}
              {questions.map(question => <option key={question.id} value={question.id}>{question.short ?? question.text.slice(0, 80)}</option>)}</select></label>
            <label className="field">Research emphasis<select value={settings.priority} onChange={e => setting('priority', e.target.value)}>
              <option value="">Match to target</option>{profile.themes.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
            </select></label>
            <label className="check-field"><input type="checkbox" checked={settings.peers !== false} onChange={e => setting('peers', e.target.checked)} /> Mention a second faculty member when the route has one</label>
          </Section>}
          {(mode.mode === 'facts' || mode.mode === 'draft') && <Section title="This document">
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
            {['cv', 'onepager'].includes(type) && <label className="field">Contact line (stays {here})<input value={state.prefs?.contact ?? ''} placeholder="Email · Phone · City"
              onChange={e => update(current => ({ ...current, prefs: { ...current.prefs, contact: e.target.value } }))} /></label>}
            {!['cv', 'onepager'].includes(type) && <details className="expand settings-more">
              <summary>Prompt &amp; personal input <ChevronDown size={14} /></summary>
              <label className="field">Exact application prompt<textarea rows={2} value={settings.prompt} onChange={e => setting('prompt', e.target.value)} /></label>
              <label className="field">Your opening or motivation, in your words<textarea rows={3} value={settings.motivation} onChange={e => setting('motivation', e.target.value)} /></label>
              <label className="field">{['outreach', 'followup'].includes(type) ? 'Question for the professor' : 'Your own research question'}<textarea rows={2} value={settings.question} onChange={e => setting('question', e.target.value)} /></label>
            </details>}
            <button type="button" className="btn primary generate" onClick={generate}><Sparkles size={16} /> {mode.mode === 'draft' ? 'Generate a draft to rewrite' : 'Re-tailor this document'}</button>
            {canPolish && mode.mode === 'draft' && !['cv', 'onepager'].includes(type) && <button type="button" className="btn outline generate" onClick={polish} disabled={busy}>
              <Sparkles size={15} />{busy ? 'Writing draft…' : 'AI-assisted draft from public evidence'}</button>}
          </Section>}
          <Section title="Evidence for this target">
            <div className="studio-section-icon"><BookOpen size={17} /></div>
            <p className="muted">{cited.length} {cited.length === 1 ? 'item ranks' : 'items rank'} highest for {target ? targetName(target) : 'your profile'}. Use them as facts you can cite, not as sentences to paste.</p>
            <button type="button" className="btn blank-btn evidence-button" aria-expanded={evidenceOpen} onClick={() => setEvidenceOpen(!evidenceOpen)}>
              {evidenceOpen ? 'Hide evidence options' : 'Choose evidence for this target'} <ChevronDown size={14} /></button>
            {(evidenceOpen ? evidencePool : cited.slice(0, 3)).map(item => <EvidenceItem key={item.id} item={item}
              toggle={evidenceOpen ? () => setting('omit', settings.omit.includes(item.id) ? settings.omit.filter(id => id !== item.id) : [...settings.omit, item.id]) : null}
              hidden={settings.omit.includes(item.id)} />)}
            <button type="button" className="btn blank-btn" onClick={() => go('library')}>Open evidence library <ArrowRight size={15} /></button>
          </Section>
        </aside>
      </div>
    </>}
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
      <h1>Evidence Library</h1><p>The record every tailored document draws from. Public items ship with the {desktop ? 'app' : 'site'}; private items never leave this machine.</p></div>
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
        setStatus(`Evidence added to ${device}.`);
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
    {review.length > 0 && <Section title="Review evidence before import"><p className="muted">{review.length} items. Approved items are stored {here}.</p>
      <div className="library-items">{review.map(item => <EvidenceItem key={item.id} item={item} />)}</div>
      <div className="heading-actions"><button className="btn primary" type="button" onClick={() => {
        update(current => ({ ...current, localEvidence: [...current.localEvidence, ...review.filter(item =>
          !current.localEvidence.some(existing => existing.title === item.title && existing.summary === item.summary))] }));
        setReview([]); setStatus(`Reviewed evidence imported into ${device}.`);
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
            ? `${labEvidence.length} sanitized items from your Data Scientist II work, loaded from ${desktop ? 'the app’s private folder' : 'phd-workspace/private'} on this machine only. They stay out of tailored drafts unless you turn them on, because internal lab work needs your approval before it goes into an application.`
            : desktop ? 'Add slack-evidence.json to the private folder (File > Show Data in Finder) to load sanitized lab-work evidence. It never leaves this Mac.'
              : 'Run the workspace locally to load sanitized lab-work evidence from phd-workspace/private. It is never deployed or committed.'}</p>
          {labEvidence.length > 0 && <label className="check-field"><input type="checkbox" checked={usePrivate}
            onChange={e => update(current => ({ ...current, prefs: { ...current.prefs, usePrivateEvidence: e.target.checked } }))} /> Use lab evidence in tailored drafts</label>}
          <div className="library-items">{labEvidence.map(item => <div key={item.id}><EvidenceItem item={item} />{item.tier && <span className="status neutral tier">Evidence tier {item.tier}</span>}</div>)}</div>
        </Section>
        <Section title={`Added ${here}`}>
          <p className="muted">Add or import reviewed contribution summaries. This library stays {desktop ? here : 'in your browser'}.</p>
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

