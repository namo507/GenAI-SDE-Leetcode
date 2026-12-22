import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, BadgeCheck, BookOpenCheck, Bot, Brain, Check, ChevronDown, CircleHelp, Clock3, Eye, FileWarning, Flag, Gauge,
  Lightbulb, LockKeyhole, Mail, Pause, Play, Quote, RefreshCw, ShieldAlert, Sparkles, Trash2, X,
} from 'lucide-react';
import { depthLabels, wordCount } from './audit.mjs';
import {
  echoCheck, lenses, modeLabels, paperKey, pipelineStages, probesFor, readingQuestions, whyPhdQuestions,
} from './coach.mjs';
import { formatDate, SourceLink } from './ui.jsx';
import { desktop, here } from './platform.mjs';

const toneIcon = { green: BadgeCheck, amber: CircleHelp, red: AlertTriangle, neutral: Clock3 };

function Quoted({ text, url, date }) {
  if (!text) return null;
  return <blockquote className="quote"><Quote size={13} aria-hidden="true" /><span>{text}</span>
    {(url || date) && <footer>{url && <SourceLink url={url}>Source</SourceLink>}{date && <small>Read {formatDate(date)}</small>}</footer>}</blockquote>;
}

function Words({ text, range }) {
  const count = wordCount(text);
  const [min, max] = range ?? [0, 0];
  const tone = !count ? '' : max && count > max ? 'over' : min && count < min ? 'under' : 'ok';
  return <span className={`word-chip ${tone}`}>{count}{max ? ` / ${min}–${max}` : ''} words</span>;
}

// ---------- mode ----------

export function ModeBanner({ mode, type, draftOn, setDraft, attested, setAttested, policyKnown, hasProgram = true }) {
  const Icon = mode.mode === 'compliance' ? ShieldAlert : mode.mode === 'draft' ? Sparkles : mode.mode === 'facts' ? BadgeCheck : Brain;
  const optional = mode.mode !== 'facts' && mode.mode !== 'compliance' && !mode.locked;
  return <div className={`mode-banner ${mode.mode}`} role="note">
    <Icon size={18} />
    <div><strong>{modeLabels[mode.mode]}{mode.locked && mode.mode === 'coach' ? ' (locked)' : ''}</strong><p>{mode.notice}</p>
      {mode.reasons.map(reason => <p className="mode-reason" key={reason.text}>{reason.text}{reason.quote ? <> “{reason.quote}”</> : null} {reason.url && <SourceLink url={reason.url}>Source</SourceLink>}</p>)}
      {optional && <div className="mode-toggle">
        {!draftOn && <label className="check-field"><input type="checkbox" checked={attested} onChange={event => setAttested(event.target.checked)} />
          {!hasProgram ? 'I checked that the programs I apply to allow AI-drafted text.'
            : policyKnown ? 'I checked that this program and PI allow AI-drafted text.' : 'No AI policy was found for this program. I checked its pages and confirm AI-drafted text is allowed.'}</label>}
        <label className="check-field"><input type="checkbox" checked={draftOn} disabled={!attested && !draftOn} onChange={event => setDraft(event.target.checked)} /> Draft Mode for {hasProgram ? 'this target' : 'the master profile'}</label>
      </div>}
      {type !== 'cv' && mode.mode === 'draft' && <p className="mode-reason">Drafts come from your verified record, then every paragraph must be rewritten by you before export.</p>}
    </div>
  </div>;
}

// ---------- PI Radar ----------

export function PiRadar({ row, expectations, flags, risks = [], refresher, cycle }) {
  if (!row?.faculty) {
    return <div className="radar-card"><h3><Eye size={17} /> Program radar</h3>
      <p className="muted">This target is a program. Choose a faculty member in the tracker to see what they expect.</p>
      <PolicyBlock policy={expectations?.policy} /></div>;
  }
  const { recruiting, contact, ai } = expectations;
  const refreshOne = () => refresher.start({
    mode: 'deep', scope: 'targets', cycle, ids: row.custom ? [] : [row.id],
    custom: row.custom && row.faculty.url ? [{ id: row.id, name: row.faculty.name, url: row.faculty.url, labUrl: row.faculty.labUrl, programId: row.program.id }] : [],
  });
  const list = (title, items, general) => items.length > 0 && <div className="radar-list"><small>{title}{general ? ' · general guidance' : ''}</small>
    <ul>{items.slice(0, 6).map(item => <li key={item.text}>{item.title ? <strong>{item.title}: </strong> : null}{item.text}{item.url && <> <SourceLink url={item.url}>Source</SourceLink></>}</li>)}</ul></div>;
  return <div className="radar-grid">
    <div className="radar-card">
      <h3><Eye size={17} /> {row.faculty.name}</h3>
      <p className="muted">{expectations.hasRecord ? `Their pages were read ${formatDate(expectations.verifiedAt)}.` : 'Their pages have not been read yet: the radar uses the catalog and general guidance.'}</p>
      <div className="flag-list">{flags.map(flag => { const Icon = toneIcon[flag.tone]; return <span key={flag.text} className={`flag ${flag.tone}`}><Icon size={13} />{flag.text}</span>; })}</div>
      {recruiting.statement && <><small className="radar-label">RECRUITING · {recruiting.label}</small><Quoted text={recruiting.statement.text} url={recruiting.statement.url} date={recruiting.checkedAt} /></>}
      {contact.policy !== 'unknown' && <><small className="radar-label"><Mail size={12} /> CONTACT</small>
        <Quoted text={(contact.discouraged[0] ?? contact.conditional[0] ?? contact.welcome[0])?.text} url={(contact.discouraged[0] ?? contact.conditional[0] ?? contact.welcome[0])?.url} /></>}
      {ai.level !== 'unknown' && <><small className="radar-label"><Bot size={12} /> AI STANCE · {ai.level}</small><Quoted text={ai.snippets?.[0]?.text} url={ai.snippets?.[0]?.url} /></>}
      {refresher?.available && <button type="button" className="btn outline" disabled={refresher.running || (row.custom && !row.faculty.url)} onClick={refreshOne}>
        <RefreshCw size={15} /> {refresher.running ? 'Refresh running…' : 'Re-read their pages'}</button>}
    </div>
    <div className="radar-card">
      <h3><Flag size={17} /> What they ask for</h3>
      {expectations.rules.length ? <div className="radar-list"><small>THEIR INSTRUCTIONS</small><ul>{expectations.rules.map(rule => <li key={`${rule.id}${rule.text}`}><strong>{rule.label}.</strong> {rule.text} <SourceLink url={rule.url}>Source</SourceLink></li>)}</ul></div>
        : <p className="muted">No explicit instructions for applicants were found on their pages.</p>}
      {list('STEPS', expectations.steps, expectations.usesGeneral.steps)}
      {expectations.seeking && <div className="radar-list"><small>THEY LOOK FOR (CATALOG)</small><p>{expectations.seeking}</p></div>}
      {list('WHO SUCCEEDS WITH THEM', expectations.archetypes)}
      {list('WHAT GETS EMAILS IGNORED', expectations.antipatterns, expectations.usesGeneral.antipatterns)}
      {list('WHAT MAKES THEM REPLY', expectations.triggers, expectations.usesGeneral.triggers)}
      {list('VALUES', expectations.values, expectations.usesGeneral.values)}
      {list('HOW THEY MENTOR', expectations.mentorship)}
    </div>
    <div className="radar-card">
      <h3><BookOpenCheck size={17} /> Their current work</h3>
      {expectations.agenda.length > 0 && list('AGENDA ON THEIR PAGES', expectations.agenda)}
      {expectations.questions.length > 0 && list('QUESTIONS THEY ASK', expectations.questions)}
      <div className="radar-list"><small>RECENT PAPERS (NEWEST FIRST)</small>{expectations.papers.length ? <ul>{expectations.papers.slice(0, 8).map(work => <li key={work.title}>
        {work.url ? <SourceLink url={work.url}>{work.title}</SourceLink> : work.title} {work.year ? `(${work.year})` : ''}{work.venue ? ` · ${work.venue}` : ''}{work.topics?.length ? <small className="topic-line"> {work.topics.join(' · ')}</small> : null}</li>)}</ul>
        : <p className="muted">No recent papers on file. A refresh pulls them from OpenAlex.</p>}</div>
      {expectations.papers.some(work => work.abstract) && <p className="field-hint">Papers come from OpenAlex, which can merge authors with similar names. Skip any paper that is not theirs.</p>}
      <PolicyBlock policy={expectations.policy} />
      {risks.length > 0 && <div className="radar-list"><small>WATCH-OUTS</small><ul>{risks.map(risk => <li key={risk.text}>{risk.text}</li>)}</ul></div>}
    </div>
  </div>;
}

function PolicyBlock({ policy }) {
  if (!policy) return null;
  if (!policy.known) return <div className="radar-list"><small>PROGRAM AI POLICY</small><p className="muted">No AI policy was found for this program. Unknown is not permission: check its admissions pages.</p></div>;
  return <div className="radar-list"><small>PROGRAM AI POLICY · {policy.level}</small>{policy.sources.map(source => <div key={source.scope} className="policy-source">
    <p><strong>{source.scope}</strong>{source.checkedAt ? ` · checked ${formatDate(source.checkedAt)}` : ''}{source.blocked ? ' · page refuses automated reading' : ''}</p>
    <div className="badges">{Object.entries(source.capabilities ?? {}).map(([key, value]) => <span key={key} className={`status ${value === 'allowed' ? 'green' : value === 'prohibited' ? 'red' : 'amber'}`}><span className="status-dot" />{key}: {value}</span>)}
      {source.disclosure && <span className="status amber"><span className="status-dot" />disclosure required</span>}{source.attestation && <span className="status amber"><span className="status-dot" />attestation required</span>}</div>
    {(source.snippets ?? []).slice(0, 2).map(text => <Quoted key={text} text={text} />)}
    {(source.summary ?? []).map(text => <p key={text} className="field-hint">Summary: {text}</p>)}
    <SourceLink url={source.url}>Read the policy</SourceLink></div>)}</div>;
}

// ---------- Read & Think ----------

function PaperReader({ paper, entry = {}, save, defaultOpen = false }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [unsaved, setUnsaved] = useState(0);
  const pending = useRef(0);
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; }, [save]);
  useEffect(() => {
    if (!running) return undefined;
    // Time is written to the ledger every 15 seconds and when the timer stops, so a closed tab loses at most 15 seconds.
    const flush = () => {
      const seconds = pending.current;
      if (!seconds) return;
      pending.current = 0;
      setUnsaved(0);
      saveRef.current(previous => ({ ...previous, title: paper.title, seconds: (previous.seconds ?? 0) + seconds }));
    };
    // The paper covers this page while you read it, and browsers slow a covered page's timers down. So each tick adds
    // the time on the clock since the tick before. A gap of minutes means that the computer slept.
    let last = Date.now();
    const count = () => {
      const seconds = Math.floor((Date.now() - last) / 1000);
      last += seconds * 1000;
      if (seconds < 1 || seconds > 120) return;
      pending.current += seconds;
      setElapsed(value => value + seconds);
      setUnsaved(value => value + seconds);
    };
    const timer = window.setInterval(() => {
      count();
      if (pending.current >= 15) flush();
    }, 1000);
    return () => { window.clearInterval(timer); count(); flush(); };
  }, [running, paper.title]);
  const seconds = (entry.seconds ?? 0) + unsaved;
  const answers = entry.answers ?? {};
  const setAnswer = (id, text) => save(previous => ({ ...previous, title: paper.title, answers: { ...previous.answers, [id]: text } }));
  const source = `${paper.title} ${paper.abstract ?? ''}`;
  const answered = readingQuestions.filter(question => wordCount(answers[question.id] ?? '') >= 12).length;
  return <details className="paper-reader" open={defaultOpen}>
    <summary><BookOpenCheck size={16} /><span><strong>{paper.title}</strong><small>{[paper.year, paper.venue].filter(Boolean).join(' · ')}</small></span>
      <span className={`status ${answered >= 4 && seconds >= 600 ? 'green' : 'neutral'}`}>{answered}/6 · {Math.floor(seconds / 60)} min</span><ChevronDown size={14} /></summary>
    <div className="paper-body">
      <div className="paper-actions">{paper.url && <SourceLink url={paper.url}>Open the paper</SourceLink>}
        <button type="button" className="btn outline" onClick={() => setRunning(!running)}>{running ? <Pause size={14} /> : <Play size={14} />}{running ? 'Pause reading timer' : 'Start reading timer'}</button>
        <span className="muted">{elapsed ? `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')} this session` : 'Time on the paper counts toward your reading ledger.'}</span></div>
      {paper.abstract && <details className="expand"><summary>Abstract (read the paper, not only this) <ChevronDown size={14} /></summary><p className="abstract">{paper.abstract}</p></details>}
      {readingQuestions.map(question => {
        const echo = echoCheck(answers[question.id], source);
        return <label className="field" key={question.id}><span><strong>{question.label}.</strong> {question.prompt}</span>
          <textarea rows={2} value={answers[question.id] ?? ''} onChange={event => setAnswer(question.id, event.target.value)} />
          <span className="field-foot"><Words text={answers[question.id] ?? ''} range={[12, 0]} />{echo.echo && <span className="word-chip over">Reads like the abstract. Say it in your own words.</span>}</span></label>;
      })}
      <div className="probe-block"><small>COMPREHENSION PROBES</small>{probesFor(paper).map(probe => <label className="field" key={probe.id}><span>{probe.prompt}</span>
        <textarea rows={2} value={answers[probe.id] ?? ''} onChange={event => setAnswer(probe.id, event.target.value)} />
        {echoCheck(answers[probe.id], source).echo && <span className="word-chip over">Reads like the abstract.</span>}</label>)}</div>
    </div>
  </details>;
}

export function ReadThink({
  shortlist, ledger, ledgerStatus, savePaper, why, whyStatus, setWhy, voice, setVoice, voiceSummary, ideas, lens, setLens, ideaNotes, setIdeaNote,
  transfer, transferNotes, setTransferNote, tensions, growth, policy, evidenceTitles, clearTarget, clearAll,
}) {
  const brainstorm = policy?.capabilities?.brainstorming;
  return <div className="read-grid">
    <section className="coach-panel"><h3><BookOpenCheck size={17} /> Reading protocol</h3>
      <p className="muted">Question first, then the paper. A paper counts as read when four questions have real answers and you logged {ledgerStatus.minMinutes}+ minutes. {ledgerStatus.done} read, {ledgerStatus.minutes} minutes logged.</p>
      {shortlist.length ? shortlist.map((paper, index) => <PaperReader key={paperKey(paper)} paper={paper} entry={ledger[paperKey(paper)]} defaultOpen={index === 0}
        save={entry => savePaper(paperKey(paper), entry)} />)
        : <p className="muted">No recent papers on file. Refresh this PI or add a paper they wrote in the last four years.</p>}
    </section>
    <section className="coach-panel"><h3><Lightbulb size={17} /> Idea forge</h3>
      <p className="muted">Starting questions built from your own projects and matched to this PI’s recent work. They are seeds for your thinking: rewrite the one you would defend as your own question.</p>
      {brainstorm === 'conditional' && <p className="notice">This program does not let you present AI-generated ideas as your own. Use these only as prompts for your own reading; your question must come from you.</p>}
      {policy?.disclosure && <p className="field-hint">This program requires an AI Use Disclosure for any GenAI use, including brainstorming.</p>}
      <div className="lens-row" role="group" aria-label="Research lens">{[['all', 'All lenses'], ...Object.entries(lenses)].map(([id, label]) =>
        <button type="button" key={id} className={lens === id ? 'active' : ''} aria-pressed={lens === id} onClick={() => setLens(id)}>{label}</button>)}</div>
      {ideas.map(idea => <article className="idea-card" key={idea.id}>
        <div className="idea-head"><span className="status neutral">{lenses[idea.lens]}</span><strong>{idea.title}</strong></div>
        <p>{idea.question}</p>
        <p className="field-hint"><strong>Why it is not obvious:</strong> {idea.novelty}</p>
        <p className="field-hint"><strong>A first study:</strong> {idea.firstStudy}</p>
        <p className="field-hint"><strong>Builds on:</strong> {idea.evidenceIds.map(id => evidenceTitles[id]).filter(Boolean).join('; ')}</p>
        {idea.paper && <p className="field-hint"><strong>Touches:</strong> {idea.paper.url ? <SourceLink url={idea.paper.url}>{idea.paper.title}</SourceLink> : idea.paper.title} {idea.paper.year ? `(${idea.paper.year})` : ''}</p>}
        <label className="field"><span>{idea.skeptic} Then write the question as you would ask it.</span>
          <textarea rows={3} value={ideaNotes[idea.id] ?? ''} onChange={event => setIdeaNote(idea.id, event.target.value)} /><Words text={ideaNotes[idea.id] ?? ''} range={[40, 0]} /></label>
      </article>)}
    </section>
    <section className="coach-panel"><h3><Brain size={17} /> Skill transfer</h3>
      {transfer.length ? transfer.map(item => <label className="field" key={item.atom.id}><span>{item.prompt}</span>
        <textarea rows={2} value={transferNotes[item.atom.id] ?? ''} onChange={event => setTransferNote(item.atom.id, event.target.value)} /></label>)
        : <p className="muted">No strong overlap between your record and their recent papers or agenda yet. After reading one paper, write the bridge yourself: which project of yours is the same problem in a different setting?</p>}
      {tensions.length > 0 && <div className="radar-list"><small>TENSIONS IN THEIR WORK</small><ul>{tensions.map(item => <li key={item.pair}><strong>{item.pair}.</strong> {item.prompt}</li>)}</ul></div>}
      {growth.length > 0 && <div className="radar-list"><small>GROWTH STORIES</small><ul>{growth.map(item => <li key={item.atom}>{item.prompt}</li>)}</ul></div>}
    </section>
    <section className="coach-panel"><h3><CircleHelp size={17} /> Why a PhD (shared by every target)</h3>
      <p className="muted">{whyStatus.answered} of 6 answered with 25+ words. Four are needed before statements can be exported.</p>
      {whyPhdQuestions.map(question => <label className="field" key={question.id}><span>{question.prompt}</span>
        <textarea rows={3} value={why[question.id] ?? ''} onChange={event => setWhy(question.id, event.target.value)} /><Words text={why[question.id] ?? ''} range={[25, 0]} /></label>)}
    </section>
    <section className="coach-panel"><h3><Mail size={17} /> Your voice</h3>
      <p className="muted">Paste 300 to 500 words you wrote without help: an old email, a paragraph from a report. Drafts are compared with it so the final text still sounds like you.</p>
      <textarea rows={6} value={voice} onChange={event => setVoice(event.target.value)} aria-label="Writing sample" />
      <div className="field-foot"><Words text={voice} range={[300, 500]} />{voiceSummary && <span className="muted">Your sentences average {voiceSummary.sentenceMean} words; {voiceSummary.contractions} contractions and {voiceSummary.dashes} dashes per 100 words.</span>}</div>
    </section>
    <section className="coach-panel privacy-panel"><h3><LockKeyhole size={17} /> Your coaching data</h3>
      <p className="muted">Reading answers, idea notes, Why-PhD answers and your writing sample stay {here}. They are never sent {desktop ? 'anywhere' : 'to the server or to an AI service'}.</p>
      <div className="heading-actions"><button type="button" className="btn outline" onClick={clearTarget}><Trash2 size={14} /> Delete notes for this PI</button>
        <button type="button" className="btn blank-btn" onClick={clearAll}><Trash2 size={14} /> Delete all coaching data</button></div>
    </section>
  </div>;
}

// ---------- Write: slots, audit, checklist ----------

export function SlotWriter({ scaffold, values, setValue, assemble, mode }) {
  if (scaffold.blocked) return <div className="notice slot-blocked"><FileWarning size={16} /> {scaffold.blocked}</div>;
  if (!scaffold.slots.length) return null;
  const total = scaffold.slots.reduce((sum, slot) => sum + wordCount(values[slot.id] ?? ''), 0);
  return <div className="slot-writer">
    <p className="muted">Write each part yourself. The hint under each title says what this PI looks for there{mode.mode === 'draft' ? '; Draft Mode samples are in the document tab' : ''}. {total} words so far{scaffold.range[1] ? ` (aim for ${scaffold.range[0]}–${scaffold.range[1]})` : ''}.</p>
    {scaffold.slots.map((slot, index) => <div className="slot" key={slot.id}>
      <div className="slot-head"><span className="slot-number">{index + 1}</span><strong>{slot.label}</strong><Words text={values[slot.id] ?? ''} range={slot.words} /></div>
      <p className="slot-want"><Eye size={13} /> {slot.want}</p>
      <label className="field"><span className="slot-prompt">{slot.prompt}</span>
        <textarea rows={slot.words[1] > 80 ? 5 : 3} value={values[slot.id] ?? ''} onChange={event => setValue(slot.id, event.target.value)} /></label>
    </div>)}
    <button type="button" className="btn primary" onClick={assemble}><Check size={15} /> Put the parts together in the document</button>
  </div>;
}

const meterLabel = { green: 'Reads like you', yellow: 'Some slop', red: 'Reads generic' };

export function AuditPanel({ audit, type, hasPi }) {
  const [open, setOpen] = useState(false);
  if (!audit || audit.words < 15) return <div className="audit-panel"><h3><Gauge size={17} /> Slop-O-Meter</h3><p className="muted">Write a paragraph to see the checks.</p></div>;
  const { slop } = audit;
  return <div className="audit-panel">
    <h3><Gauge size={17} /> Slop-O-Meter</h3>
    <div className={`slop-meter ${slop.meter}`}><span className="slop-light" /><strong>{meterLabel[slop.meter]}</strong><span>{slop.points} points{slop.reasons.length ? `: ${slop.reasons.join(', ')}` : ''}</span></div>
    <div className="audit-grid">
      {audit.swap?.score != null && <div><small>Interchangeability</small><strong className={audit.swap.score < 20 ? 'good' : audit.swap.score < 40 ? 'fair' : 'bad'}>{audit.swap.score}</strong>
        <span>fits {audit.swap.swap} of {audit.swap.compared} similar professors as well. Aim under 20.</span></div>}
      {hasPi && <div><small>Engagement depth</small><strong className={audit.depth.deep >= Math.max(1, audit.needDeep) ? 'good' : 'bad'}>L{audit.depth.max}</strong>
        <span>{audit.depth.deep} sentence{audit.depth.deep === 1 ? '' : 's'} at L3–L4{audit.needDeep ? ` (need ${audit.needDeep})` : ''}; {audit.depth.nameDrops} name-drop{audit.depth.nameDrops === 1 ? '' : 's'}.</span></div>}
      <div><small>Human tokens</small><strong className={audit.human.ratio >= 0.95 ? 'good' : audit.human.ratio >= 0.7 ? 'fair' : 'bad'}>{Math.round(audit.human.ratio * 100)}%</strong><span>of the text is not tool-inserted.</span></div>
      {audit.voice && <div><small>Voice match</small><strong className={audit.voice.score >= 70 ? 'good' : audit.voice.score >= 55 ? 'fair' : 'bad'}>{audit.voice.score}</strong><span>{audit.voice.notes[0] ?? 'Close to your writing sample.'}</span></div>}
      <div><small>Accomplishments</small><strong className={audit.accomplishments.ok ? 'good' : 'bad'}>{Math.round(audit.accomplishments.ratio * 100)}%</strong><span>of sentences list achievements. Keep it at or under 30%.</span></div>
      <div><small>Stock AI phrases</small><strong className={audit.ai.hits.length ? 'bad' : 'good'}>{audit.ai.hits.length}</strong><span>{audit.ai.hits.slice(0, 4).map(hit => `“${hit.text}”`).join(', ') || 'None found.'}</span></div>
    </div>
    <div className="fit-chips"><small>Fit argument</small>{['learn', 'bring', 'together', 'transfer'].map(key => <span key={key} className={`status ${audit.fit[key] ? 'green' : 'amber'}`}>{audit.fit[key] ? <Check size={11} /> : <X size={11} />}{key}</span>)}
      <span className={`status ${audit.tone.verdict === 'balanced' ? 'green' : 'amber'}`}>{audit.tone.verdict}</span>
      <span className={`status ${audit.humble.ok ? 'green' : 'red'}`}>{audit.humble.ok ? 'no overclaiming' : `overclaims: ${audit.humble.overclaims.slice(0, 2).join(', ')}`}</span>
      {audit.stuffing.stuffed && <span className="status red">keyword stuffing ({audit.stuffing.repeated.join(', ') || `${audit.stuffing.density}/100 words`})</span>}</div>
    {['outreach', 'followup', 'sop'].includes(type) && <div className="eye-read"><small>THE PI’S 30-SECOND READ · {audit.eye.verdict}</small>
      <ul>{audit.eye.notes.map(note => { const Icon = toneIcon[note.tone]; return <li key={note.text} className={note.tone}><Icon size={13} />{note.text}</li>; })}</ul></div>}
    {audit.facts.claims.length > 0 && <div className="fact-list"><small>CLAIMS AND SOURCES</small><ul>{audit.facts.claims.map(claim => <li key={claim.text} className={claim.status}>
      <span className={`status ${claim.status === 'sourced' ? 'green' : 'red'}`}>{claim.status}</span> {claim.text.slice(0, 140)}{claim.text.length > 140 ? '…' : ''}
      {claim.source && <small> → {claim.source.url ? <SourceLink url={claim.source.url}>{claim.source.label}</SourceLink> : claim.source.label}{claim.source.date ? ` · ${String(claim.source.date).slice(0, 10)}` : ''}</small>}
      {claim.note && <small className="claim-note"> {claim.note}</small>}</li>)}</ul></div>}
    {hasPi && audit.depth.rows.length > 0 && <details className="expand" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary>Sentence-by-sentence depth <ChevronDown size={14} /></summary>
      <ul className="depth-list">{audit.depth.rows.map(row => <li key={row.text}><span className={`depth-badge l${row.level}`}>{depthLabels[row.level]}</span> {row.text}</li>)}</ul></details>}
  </div>;
}

export function Checklist({ checklist, ticks, setTick, markReady, readyState }) {
  return <div className="checklist-panel"><h3><BadgeCheck size={17} /> Before you send or submit</h3>
    <ul className="compliance-list">{checklist.items.map(item => <li key={item.id} className={item.ok ? 'ok' : item.blocking ? 'blocking' : 'advice'}>
      {item.manual ? <input type="checkbox" checked={Boolean(ticks[item.id])} onChange={event => setTick(item.id, event.target.checked)} aria-label={item.label} />
        : <span className="check-icon">{item.ok ? <Check size={13} /> : <X size={13} />}</span>}
      <span><strong>{item.label}</strong>{item.detail ? <small> {item.detail}</small> : null}</span></li>)}</ul>
    <button type="button" className="btn primary" disabled={!checklist.ready} onClick={markReady}>{readyState ? <><Check size={15} /> Marked ready</> : 'Mark ready to send'}</button>
    {!checklist.ready && <p className="field-hint">{checklist.blocking.length} item{checklist.blocking.length === 1 ? '' : 's'} still blocking.</p>}
  </div>;
}

// ---------- Send & follow-up ----------

export function SendPanel({ row, saved, setSaved, plan, matrix, save }) {
  if (!row) return <p className="muted">Choose a target to track outreach and follow-ups.</p>;
  if (!saved) return <div className="coach-panel"><p className="muted">Save this target to your shortlist to track its pipeline.</p><button type="button" className="btn primary" onClick={save}>Save to shortlist</button></div>;
  const stamp = (field, stage) => setSaved({ ...saved, [field]: new Date().toISOString(), ...(stage ? { stage } : {}) });
  return <div className="send-grid">
    <section className="coach-panel"><h3><Mail size={17} /> Pipeline</h3>
      <ol className="pipeline">{pipelineStages.map(stage => <li key={stage} className={stage === plan.stage ? 'current' : pipelineStages.indexOf(stage) < pipelineStages.indexOf(plan.stage) ? 'done' : ''}>
        <button type="button" onClick={() => setSaved({ ...saved, stage })}>{stage}</button></li>)}</ol>
      <div className="heading-actions">
        <button type="button" className="btn outline" onClick={() => stamp('sentAt', 'Sent')}>I sent the email today</button>
        <button type="button" className="btn outline" onClick={() => stamp('repliedAt')}>They replied</button>
        <button type="button" className="btn outline" onClick={() => stamp('submittedAt', 'Application submitted')}>Application submitted</button>
      </div>
      <p className="field-hint">{[saved.sentAt && `Sent ${formatDate(saved.sentAt)}`, saved.repliedAt && `reply ${formatDate(saved.repliedAt)}`, saved.submittedAt && `submitted ${formatDate(saved.submittedAt)}`].filter(Boolean).join(' · ') || 'Nothing recorded yet.'}</p>
      {plan.notes.map(note => { const Icon = toneIcon[note.tone] ?? Clock3; return <p key={note.text} className={`plan-note ${note.tone}`}><Icon size={14} /> {note.text} {note.url && <SourceLink url={note.url}>Source</SourceLink>}</p>; })}
      <div className="radar-list"><small>BEFORE ANY FOLLOW-UP, ANSWER</small><ul>{plan.prompts.map(prompt => <li key={prompt}>{prompt}</li>)}</ul></div>
    </section>
    <section className="coach-panel"><h3><Sparkles size={17} /> Telling your PIs apart</h3>
      {matrix.length < 2 ? <p className="muted">Shortlist two or more faculty to compare what you are saying to each.</p> : <table className="diff-table"><thead><tr><th>PI</th><th>Their distinctive work</th><th>Your idea for them</th><th>Your draft</th></tr></thead>
        <tbody>{matrix.map(entry => <tr key={entry.id}><td><strong>{entry.name}</strong><small>{entry.school}</small></td><td>{entry.distinctive.slice(0, 5).join(', ')}</td>
          <td>{entry.idea || <span className="muted">No idea written yet</span>}</td>
          <td>{entry.draft ? (entry.twins.length ? <span className="status red">Shares most words with {entry.twins.join(', ')}</span> : <span className="status green">Distinct</span>) : <span className="muted">No email yet</span>}</td></tr>)}</tbody></table>}
    </section>
  </div>;
}
