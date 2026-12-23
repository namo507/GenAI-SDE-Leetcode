import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp, ArrowRight, BadgeCheck, Bookmark, Bot, Building2, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList,
  FileText, GraduationCap, Hourglass, Lightbulb, ListFilter, Mail, Microscope, PencilLine, Plus, Radar, RefreshCw, Search, ShieldCheck, Sparkles,
  Telescope, Trash2, UserPlus, X,
} from 'lucide-react';
import { expectationsFor, policyFor } from './coach.mjs';
import { aiTextWarning, contactLabel, contactQuote } from './expectations.mjs';
import { computeFit } from './fit.mjs';
import { families, familyFor } from './lexicon.mjs';
import { buildBrief, daysLeft, eligibleGRE, migrateStage, peersFor, shorten, stages, topicPhrase } from './model.mjs';
import { desktop, refreshHelp } from './platform.mjs';
import { RefreshControl } from './refresh.jsx';
import { ExplainWork, WorkPairs } from './explain.jsx';
import {
  Blank, CheckNote, DeadlinePill, FitBadge, FitBreakdown, formatDate, PolicyBlock, Quoted, RecruitingStatus, Section, SourceLink, Status,
} from './ui.jsx';

const viewLabels = { matches: 'Faculty & programs', explain: 'Explain my work', openings: 'Openings', saved: 'Shortlist', leads: 'New leads', schools: 'Top 50 universities' };
const contactTone = { welcome: 'green', conditional: 'amber', discouraged: 'red', limited: 'amber', unknown: 'neutral' };
const aiLabels = { strict: 'Strict on AI-written text', conditional: 'AI only for language help', permissive: 'AI use stated as fine', unknown: 'No AI stance stated' };
const aiTone = { strict: 'red', conditional: 'amber', permissive: 'green', unknown: 'neutral' };
const pageLabels = { read: 'Read', notNamed: 'Not named there', thin: 'Opens only in a browser', unreachable: 'Unreachable' };
const scopes = { eligible: 'GRE eligible', any: 'All GRE statuses', 'needs-review': 'GRE needs review' };
const sorts = [['fit', 'Best fit'], ['recruiting', 'Recruiting & fit'], ['deadline', 'Deadline'], ['rank', 'University rank']];
const slug = text => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

function Metrics({ rows, ranking }) {
  const eligible = rows.filter(row => eligibleGRE.has(row.gre));
  const soon = new Set(eligible.filter(row => {
    const days = daysLeft(row.program.deadline);
    return !row.deadlineClosed && days !== null && days >= 0 && days <= 14;
  }).map(row => row.program.id));
  const stats = [
    { icon: Building2, label: 'Universities watched', value: ranking.universities.length, color: 'indigo' },
    { icon: ShieldCheck, label: 'GRE-eligible routes', value: new Set(eligible.map(row => row.program.id)).size, color: 'mint' },
    { icon: Radar, label: 'Confirmed recruiting', value: new Set(eligible.filter(row => row.recruiting === 'confirmed' && !row.deadlineClosed).map(row => row.faculty?.name)).size, color: 'lilac' },
    { icon: Hourglass, label: 'Deadlines in 14 days', value: soon.size, color: 'sand' },
  ];
  return <div className="stats">{stats.map(({ icon: Icon, label, value, color }) =>
    <div className="stat" key={label}><span className={`stat-icon ${color}`}><Icon size={19} strokeWidth={1.8} /></span>
      <div><span className="stat-label">{label}</span><strong>{value}</strong></div>
    </div>)}</div>;
}

function SelectControl({ label, icon: Icon, value, change, options }) {
  return <label className="select-control">
    {Icon && <Icon size={15} />}
    <select value={value} onChange={e => change(e.target.value)} aria-label={label}>
      {options.map(([optionValue, text]) => <option key={optionValue} value={optionValue}>{text}</option>)}
    </select>
    <ChevronDown size={13} aria-hidden="true" />
  </label>;
}

function DeadlineRadar({ rows, focus }) {
  const upcoming = [...new Map(rows.filter(row => !row.faculty && eligibleGRE.has(row.gre) && !row.deadlineClosed)
    .map(row => [row.program.id, { row, days: daysLeft(row.program.deadline) }])).values()]
    .filter(item => item.days !== null && item.days >= 0 && item.days <= 21)
    .sort((a, b) => a.days - b.days || b.row.score - a.row.score).slice(0, 6);
  if (!upcoming.length) return null;
  return <div className="radar-strip" aria-label="Upcoming deadlines">
    <span className="radar-title"><Hourglass size={14} /> Next deadlines</span>
    {upcoming.map(({ row, days }) => <button type="button" key={row.program.id} className={`radar-chip ${days <= 7 ? 'urgent' : ''}`}
      onClick={() => focus(row)} title={`${row.school.name} · ${row.program.name}`}>
      <strong>{days === 0 ? 'Today' : `${days}d`}</strong>{shorten(`${row.school.name.replace(/^University of /, 'U ')} · ${row.program.field}`, 46)}
    </button>)}
  </div>;
}

function SchoolList({ data, rows, openSchool }) {
  const programCounts = new Map();
  const best = new Map();
  for (const row of rows) {
    programCounts.set(row.school.id, (programCounts.get(row.school.id) ?? new Set()).add(row.program.id));
    if (row.faculty) best.set(row.school.id, Math.max(best.get(row.school.id) ?? 0, row.score));
  }
  return <Section title="Ranking coverage">
    <div className="coverage-intro"><p>{data.ranking.name} · {data.ranking.edition}. Counts show doctoral routes researched for each institution, with the best faculty fit found so far.</p><SourceLink url={data.ranking.url}>Ranking methodology</SourceLink></div>
    <div className="school-grid">{data.ranking.universities.map(school => {
      const count = programCounts.get(school.id)?.size ?? 0;
      return <button className="school-row" type="button" key={school.id} onClick={() => openSchool(school.name)}>
        <span className="school-rank">{school.rank}</span><strong>{school.name}</strong>
        <span>{count ? `${count} ${count === 1 ? 'route' : 'routes'}${best.has(school.id) ? ` · best fit ${best.get(school.id)}` : ''}` : 'Research pending'}</span><ChevronRight size={15} />
      </button>;
    })}</div>
  </Section>;
}

function Card({ row, active, select, toggleSave }) {
  const name = row.faculty?.name ?? row.program.name;
  const Mark = row.faculty ? Microscope : GraduationCap;
  return <article className={`result-card ${active ? 'active' : ''}`}>
    <div className="result-head">
      <span className="result-mark"><Mark size={19} strokeWidth={1.8} /></span>
      <div className="result-title"><button type="button" onClick={select} aria-pressed={active}>{name}</button>
        <p>{row.school.name} <span>·</span> {row.faculty ? row.program.department : row.program.field}</p>
      </div>
      <FitBadge fit={row.fit} />
      <button className={`icon-btn ${row.saved ? 'bookmarked' : ''}`} type="button" onClick={toggleSave}
        aria-label={row.saved ? `Remove ${name} from shortlist` : `Save ${name} to shortlist`} aria-pressed={Boolean(row.saved)}>
        <Bookmark size={17} fill={row.saved ? 'currentColor' : 'none'} />
      </button>
    </div>
    <p className="result-summary">{shorten(row.faculty?.research ?? `Explore the ${row.program.field} doctoral route and review its application requirements.`, 169)}</p>
    <div className="badges"><Status value={row.gre} kind="gre" />{row.faculty && <RecruitingStatus row={row} />}
      <DeadlinePill deadline={row.program.deadline} closed={row.deadlineClosed} paused={row.paused} late={row.late} />
      <span className="status neutral family-tag">{row.family}</span>
      {row.custom && <span className="status amber"><span className="status-dot" />Your target</span>}</div>
  </article>;
}

function FitSection({ row, data, peers, explain }) {
  const brief = useMemo(() => buildBrief({ profile: data.profile, target: row, context: { peers } }), [row, data.profile, peers]);
  const works = brief.works.slice(0, 4);
  return <div className="dossier-section"><h3><Sparkles size={16} /> Fit analysis</h3>
    <div className="fit-head"><FitBadge fit={row.fit} /><p>{row.fit.source === 'reviewed' ? 'Rated from researched notes on their pages and recent papers.' : `Estimated from ${row.fit.coverage} public text. Read recent papers before relying on it.`}</p></div>
    <FitBreakdown fit={row.fit} />
    {row.faculty?.fitRationale && <div className="rationale"><small>WHY THIS MATCH</small><p>{row.faculty.fitRationale}</p></div>}
    <div className="theme-list">{row.overlap.map(theme => <span className="theme" key={theme.id}>{theme.label}</span>)}</div>
    {brief.bridges.length > 0 && <div className="bridge-list"><small>WHY YOU FIT</small>
      {brief.bridges.slice(0, 3).map((bridge, index) => <p key={index}><Lightbulb size={13} /> <span><strong>{bridge.evidence.title}</strong> → {bridge.question?.short ?? bridge.angle}</span></p>)}</div>}
    <WorkPairs row={row} skip={brief.bridges.slice(0, 3).map(bridge => bridge.evidence.id)} explain={explain} />
    {works.length > 0 && <div className="works-list"><small>RECENT WORK</small>
      {works.map(work => <p key={work.title}>{work.url ? <SourceLink url={work.url}>{work.title}</SourceLink> : work.title}{work.year ? ` (${work.year})` : ''}</p>)}</div>}
    {row.faculty?.seeking && <p className="seeking"><strong>They look for:</strong> {row.faculty.seeking}</p>}
  </div>;
}

function ScanNote({ scan }) {
  if (!scan || (!['review', 'unreachable'].includes(scan.status) && !scan.attempt)) return null;
  return <div className="scan-note"><strong><Radar size={13} /> Latest refresh, {formatDate(scan.attempt ? scan.lastAttemptAt : scan.checkedAt)}</strong>
    {scan.attempt && <p>{scan.attempt} What was read there on {formatDate(scan.checkedAt)} still stands:</p>}
    <p>{scan.message}</p>{scan.snippet && <p>“{scan.snippet}”</p>}<SourceLink url={scan.url}>Open the checked page</SourceLink></div>;
}

/** What a refresh found on the PI's own pages, quoted with its source and the time it was read. */
function LiveEvidence({ row, live, policies, cycle, refresher }) {
  const expectations = useMemo(() => expectationsFor(row, live ?? {}, policies, cycle), [row, live, policies, cycle]);
  const { recruiting, contact, ai } = expectations;
  const canRefresh = refresher?.available && !refresher.running && (!row.custom || row.faculty?.url);
  const refreshOne = () => refresher.start({
    mode: 'deep', scope: 'targets', cycle, ids: row.custom ? [] : [row.id],
    custom: row.custom ? [{ id: row.id, name: row.faculty.name, url: row.faculty.url, labUrl: row.faculty.labUrl, programId: row.program.id }] : [],
  });
  return <div className="dossier-section live-evidence"><h3><BadgeCheck size={16} /> From their pages</h3>
    {!expectations.hasRecord ? <p className="muted">{expectations.lastAttempt === 'unreachable' ? `Their pages could not be read on ${formatDate(expectations.lastAttemptAt)}. Open them directly.` : 'Not read yet. Run a refresh to read their profile, lab and “join us” pages.'}</p> : <>
      <p className="muted">Read {formatDate(expectations.verifiedAt)} from {expectations.sources.filter(page => page.status === 'read').length} page{expectations.sources.filter(page => page.status === 'read').length === 1 ? '' : 's'}{expectations.lastAttempt === 'unreachable' ? `; the latest attempt (${formatDate(expectations.lastAttemptAt)}) could not reach them, so these are the last verified findings` : ''}.</p>
      <div className="badges">
        <span className={`status ${recruiting.state === 'current' && !recruiting.limited ? 'green' : ['closed', 'closedUndated', 'moved'].includes(recruiting.state) ? 'red' : recruiting.state === 'none' ? 'neutral' : 'amber'}`}><span className="status-dot" />{recruiting.label}{recruiting.inferred ? ' (cycle inferred)' : ''}</span>
        <span className={`status ${contactTone[contact.policy]}`}><Mail size={11} />{contactLabel(contact)}</span>
        <span className={`status ${aiTone[ai.level]}`}><Bot size={11} />{aiLabels[ai.level]}</span>
      </div>
      {recruiting.statement && <Quoted text={recruiting.statement.text} url={recruiting.statement.url} date={recruiting.checkedAt} />}
      {recruiting.statement?.listed && <p className="field-hint">Listed as: {recruiting.statement.listed}</p>}
      {recruiting.inferred && <p className="field-hint">The page names the “{recruiting.statement.cycleText}”, not a term. It is read as {cycle}; confirm on the page.</p>}
      {(recruiting.deadline || recruiting.posted || recruiting.statement?.count) && <p className="field-hint">{[recruiting.statement?.count && `${recruiting.statement.count} position${recruiting.statement.count === '1' ? '' : 's'}`, recruiting.deadline && `deadline ${recruiting.deadline}`, recruiting.posted && `posted ${recruiting.posted}`].filter(Boolean).join(' · ')}</p>}
      {contactQuote(contact) && <Quoted text={contactQuote(contact).text} url={contactQuote(contact).url} />}
      {contact.policy === 'welcome' && contact.noReply?.[0] && <Quoted text={contact.noReply[0].text} url={contact.noReply[0].url} />}
      {ai.snippets?.[0] && <Quoted text={ai.snippets[0].text} url={ai.snippets[0].url} />}
      {ai.directives > 0 && <p className="field-hint">{aiTextWarning}</p>}
      {expectations.rules.length > 0 && <div className="rule-list"><small>THEIR INSTRUCTIONS</small>{expectations.rules.slice(0, 5).map(rule =>
        <p key={`${rule.id}-${rule.text}`}><strong>{rule.label}.</strong> {shorten(rule.text, 180)}</p>)}</div>}
      {!expectations.usesGeneral.steps && <div className="rule-list"><small>STEPS THEY LIST</small><ol>{expectations.steps.map(step => <li key={step.text}>{step.text}</li>)}</ol></div>}
      <details className="expand"><summary>Pages read <ChevronDown size={14} /></summary>
        <ul className="page-list">{expectations.sources.map(page => <li key={page.url}><span className={`status ${page.status === 'read' ? 'green' : page.status === 'unreachable' ? 'red' : 'amber'}`}><span className="status-dot" />{pageLabels[page.status] ?? pageLabels.unreachable}</span> <SourceLink url={page.url}>{page.kind}</SourceLink>{page.message ? <small> {page.message}</small> : null}</li>)}</ul>
      </details>
    </>}
    {refresher?.available && <button type="button" className="btn outline" disabled={!canRefresh} onClick={refreshOne}><RefreshCw size={15} /> {refresher.running ? 'Refresh running…' : `Re-read ${row.faculty.name.split(' ')[0]}’s pages`}</button>}
  </div>;
}

/** PIs whose own pages state an opening for the chosen intake, with the exact sentence and where it was read. */
function Openings({ rows, live, policies, cycle, openCV, openStudio, select, refresher }) {
  const withRecord = rows.filter(row => row.faculty && row.opening);
  const current = withRecord.filter(row => row.opening.state === 'current').sort((a, b) => Number(a.deadlineClosed) - Number(b.deadlineClosed) || b.score - a.score);
  const other = withRecord.filter(row => ['undated', 'general'].includes(row.opening.state)).sort((a, b) => b.score - a.score);
  const closed = withRecord.filter(row => ['closed', 'closedUndated'].includes(row.opening.state));
  if (!withRecord.length) {
    return <Blank title="No refreshed PI pages yet" message={refresher?.available ? 'Use Refresh openings to read every PI’s own pages. Openings appear here with the exact sentence and its source.' : desktop ? refreshHelp : 'Run the workspace locally (npm run dev) and use Refresh openings to read PI pages.'} />;
  }
  const card = row => {
    const expectations = expectationsFor(row, live ?? {}, policies, cycle);
    const statement = row.opening.statement;
    return <article className="result-card opening-card" key={row.id}>
      <div className="result-head"><span className="result-mark"><Microscope size={19} strokeWidth={1.8} /></span>
        <div className="result-title"><button type="button" onClick={() => select(row)}>{row.faculty.name}</button>
          <p>{row.school.name} <span>·</span> {row.program.name}</p></div>
        <FitBadge fit={row.fit} /></div>
      {statement && <Quoted text={statement.text} url={statement.url} date={row.live?.checkedAt} />}
      {statement?.listed && <p className="field-hint">Listed as: {statement.listed}</p>}
      <div className="badges">
        {row.opening.limited && <span className="status amber"><span className="status-dot" />Possible, not certain</span>}
        {row.opening.inferred && <span className="status amber"><span className="status-dot" />Cycle inferred from “{statement.cycleText}”</span>}
        {statement?.count && <span className="status neutral">{statement.count} position{statement.count === '1' ? '' : 's'}</span>}
        {statement?.funded && <span className="status green"><span className="status-dot" />Funding mentioned</span>}
        {row.live?.recruiting?.deadline && <span className="status neutral"><CalendarDays size={11} />PI deadline {row.live.recruiting.deadline}</span>}
        <DeadlinePill deadline={row.program.deadline} closed={row.deadlineClosed} paused={row.paused} late={row.late} />
        <Status value={row.gre} kind="gre" />
        <span className={`status ${contactTone[expectations.contact.policy]}`}><Mail size={11} />{contactLabel(expectations.contact)}</span>
        {expectations.ai.level !== 'unknown' && <span className={`status ${aiTone[expectations.ai.level]}`}><Bot size={11} />{aiLabels[expectations.ai.level]}</span>}
      </div>
      <div className="heading-actions lead-actions">
        <button type="button" className="btn outline" onClick={() => openCV(row.id)}><FileText size={15} /> Tailor CV</button>
        {eligibleGRE.has(row.gre) && <button type="button" className="btn outline" onClick={() => openStudio(row.id)}><PencilLine size={15} /> Prepare for {row.faculty.name.split(' ')[0]}</button>}
        <button type="button" className="btn blank-btn" onClick={() => select(row)}>Details <ArrowRight size={14} /></button>
      </div>
    </article>;
  };
  // A PI listed under two programs gets a card per application route but counts once.
  const people = new Set(current.map(row => row.faculty.name)).size;
  return <div className="openings">
    <p className="muted leads-intro">{people} PI{people === 1 ? '' : 's'} state an opening for {cycle}{current.length > people ? ` (${current.length} program routes)` : ''}, on their own pages or a program’s recruiting roster, read {formatDate(live?.generatedAt)}. Each card quotes the sentence the refresh found. Check the page before you rely on it.</p>
    <div className="results">{current.map(card)}</div>
    {other.length > 0 && <><h3 className="openings-subhead">Open to students, intake not stated ({other.length})</h3><div className="results">{other.map(card)}</div></>}
    {closed.length > 0 && <><h3 className="openings-subhead">Say they are not recruiting ({closed.length})</h3><div className="results">{closed.map(card)}</div></>}
  </div>;
}

function Panel({ row, rows, data, state, openCV, openStudio, setStage, setNote, toggleSave, removeCustom, live, policies, refresher, explain }) {
  if (!row) return <aside className="dossier"><Blank title="Select a match" message="Open a faculty member or doctoral program to review the sources and tailor your documents." /></aside>;
  const { faculty, program, school } = row;
  const title = faculty?.name ?? program.name;
  const peers = peersFor(rows, row);
  return <aside className="dossier" aria-label="Target details" id="target-details">
    <div className="dossier-top">
      <span className="overline"><span className="accent-dot" /> TARGET DETAILS</span>
      <h2>{title}</h2>
      <p>{school.name} <span>·</span> {program.name}</p>
      {faculty?.title && <p className="faculty-title">{faculty.title}</p>}
      <div className="dossier-actions">
        <button type="button" className="btn primary" onClick={() => openCV(row.id)}><FileText size={16} /> Tailor CV</button>
        {eligibleGRE.has(row.gre) && <button type="button" className="btn outline" onClick={() => openStudio(row.id)}><PencilLine size={16} /> Tailor all documents <ArrowRight size={16} /></button>}
        <button type="button" className="btn outline" onClick={toggleSave} aria-label={row.saved ? 'Remove from shortlist' : 'Save to shortlist'}>
          {row.saved ? <Check size={16} /> : <Bookmark size={16} />}{row.saved ? 'Saved' : 'Save'}
        </button>
        {row.custom && <button type="button" className="btn blank-btn" onClick={() => removeCustom(row.id)}><Trash2 size={15} /> Remove</button>}
      </div>
    </div>
    <div className="dossier-body">
      {faculty && <FitSection row={row} data={data} peers={peers} explain={explain} />}
      {!faculty && <div className="dossier-section"><h3><Lightbulb size={16} /> Your work for this committee</h3>
        <WorkPairs row={row} explain={explain} /></div>}
      <div className="dossier-section"><h3><ShieldCheck size={16} /> Admissions</h3>
        <div className="badges"><Status value={row.gre} kind="gre" /><DeadlinePill deadline={program.deadline} closed={row.deadlineClosed} paused={row.paused} late={row.late} /></div>
        <p>{program.greEvidence || 'No applicable GRE policy has been verified for this route.'}</p>
        <SourceLink url={program.greEvidenceUrl || program.url}>Official admissions source</SourceLink>
        <CheckNote check={row.greCheck} date={program.checkedAt} />
        <ScanNote scan={row.greScan} />
        <ScanNote scan={row.deadlineScan} />
        <div className="detail-grid"><div><CalendarDays size={15} /><div><small>Cycle</small><strong>{program.cycle || 'Confirm with program'}</strong></div></div>
          <div><CalendarDays size={15} /><div><small>Deadline</small><strong>{program.deadline ? formatDate(program.deadline) : 'Confirm with program'}</strong></div></div></div>
        {(program.deadlineNotes || program.lateNotes) && <p>{[program.deadlineNotes, program.lateNotes].filter(Boolean).join(' ')}</p>}
        {program.deadlineUrl && <SourceLink url={program.deadlineUrl}>Deadline source</SourceLink>}
      </div>
      {program.applicationNotes && <div className="dossier-section"><h3><ClipboardList size={16} /> Application materials</h3>
        <p>{program.applicationNotes}</p><SourceLink url={program.applicationNotesUrl || program.url}>Program instructions</SourceLink>
      </div>}
      <div className="dossier-section"><h3><Bot size={16} /> AI in your application</h3>
        <PolicyBlock policy={policyFor(program, live ?? {}, policies)} /></div>
      {faculty && <div className="dossier-section"><h3><Radar size={16} /> Recruiting</h3>
        <div className="badges"><RecruitingStatus row={row} /></div>
        <p>{faculty.recruitingEvidence || 'No cycle-specific opening was found on the reviewed public pages.'}</p>
        <SourceLink url={faculty.recruitingUrl || faculty.url}>Faculty recruiting source</SourceLink>
        <SourceLink url={faculty.url}>Faculty profile</SourceLink>
        {faculty.labUrl && faculty.labUrl !== faculty.url && <SourceLink url={faculty.labUrl}>Lab page</SourceLink>}
        <CheckNote check={row.recruitingCheck} date={faculty.checkedAt} />
        <ScanNote scan={row.recruitingScan} />
        {row.recruitingSource === 'live' && <p className="field-hint">Status set by the latest refresh of their own pages.</p>}
      </div>}
      {faculty && <LiveEvidence row={row} live={live} policies={policies} cycle={state.preferredCycle} refresher={refresher} />}
      {!faculty && peers.length > 0 && <div className="dossier-section"><h3><Microscope size={16} /> Advisers in this route</h3>
        {peers.slice(0, 5).map(peer => <p key={peer.id}><strong>{peer.faculty.name}</strong> · fit {peer.score} · {shorten(topicPhrase(peer.faculty), 70)}</p>)}
      </div>}
      {row.saved && <div className="dossier-section"><h3><ClipboardList size={16} /> Application progress</h3>
        <label className="field">Stage<select value={migrateStage(row.saved.stage)} onChange={e => setStage(row.id, e.target.value)}>
          {stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>
        <label className="field">Next action or note<textarea rows={3} value={state.saved[row.id]?.note ?? ''} onChange={e => setNote(row.id, e.target.value)} /></label>
      </div>}
    </div>
  </aside>;
}

function AddTarget({ data, close, add, preset }) {
  const [error, setError] = useState('');
  const schools = new Map(data.ranking.universities.map(school => [school.id, school]));
  const programs = [...data.programs].sort((a, b) => schools.get(a.universityId).rank - schools.get(b.universityId).rank || a.name.localeCompare(b.name));
  return <Section title={preset ? 'Add a discovered lead to the tracker' : 'Add a professor you want to target'}>
    <form className="library-form add-target" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = String(form.get('name') ?? '').trim();
      const research = String(form.get('research') ?? '').trim();
      const url = String(form.get('url') ?? '').trim();
      if (!name || research.length < 40) return setError('Add a name and at least a sentence describing their research.');
      if (url && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(url)) return setError('Use a full https:// profile link.');
      const works = String(form.get('works') ?? '').split('\n').map(line => line.trim()).filter(Boolean).slice(0, 8)
        .map(line => ({ title: line.replace(/\s*\((\d{4})\)\s*$/, ''), year: Number(line.match(/\((\d{4})\)\s*$/)?.[1]) || null }));
      add({
        id: `custom-${slug(name)}`, programId: String(form.get('programId')), name, title: String(form.get('title') ?? '').trim(),
        url: url || undefined, research, keywords: String(form.get('keywords') ?? '').split(',').map(word => word.trim()).filter(Boolean).slice(0, 10),
        recentWorks: works, recruiting: String(form.get('recruiting')), recruitingUrl: url || undefined,
        recruitingEvidence: String(form.get('recruitingNote') ?? '').trim() || 'Added manually. Recruiting has not been verified.',
        checkedAt: new Date().toISOString().slice(0, 10), source: preset ? 'lead' : 'manual',
      });
    }}>
      <div className="control-grid"><label className="field">Name<input name="name" required maxLength={90} defaultValue={preset?.name ?? ''} /></label>
        <label className="field">Title<input name="title" maxLength={160} defaultValue={preset?.title ?? ''} placeholder="Assistant Professor, …" /></label></div>
      <label className="field">Admissions route<select name="programId" defaultValue={preset?.programId ?? programs[0].id}>{programs.map(program =>
        <option key={program.id} value={program.id}>{schools.get(program.universityId).name} · {program.name}</option>)}</select></label>
      <label className="field">Profile or lab page<input name="url" type="url" defaultValue={preset?.url ?? ''} placeholder="https://" /></label>
      <label className="field">Research description<textarea name="research" rows={3} required defaultValue={preset?.research ?? ''} placeholder="Paste two or three sentences from their profile or lab page." /></label>
      <div className="control-grid"><label className="field">Keywords<input name="keywords" defaultValue={(preset?.keywords ?? []).join(', ')} placeholder="survey methodology, LLM evaluation" /></label>
        <label className="field">Recruiting<select name="recruiting" defaultValue="unknown"><option value="unknown">Not verified</option><option value="general">General invitation</option><option value="confirmed">Confirmed for Fall 2027</option><option value="closed">Not recruiting</option></select></label></div>
      <label className="field">Recruiting note<input name="recruitingNote" maxLength={300} placeholder="Quote the lab page, with the cycle it names" /></label>
      <label className="field">Recent papers (one per line, optional year in parentheses)<textarea name="works" rows={3} defaultValue={(preset?.recentWorks ?? []).map(work => `${work.title}${work.year ? ` (${work.year})` : ''}`).join('\n')} /></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="heading-actions"><button className="btn primary" type="submit"><Plus size={15} /> Add target</button>
        <button className="btn outline" type="button" onClick={close}>Cancel</button></div>
    </form>
  </Section>;
}

function Leads({ data, leads, promote, dismiss }) {
  const evidence = data.profile.evidence;
  const programs = new Map(data.programs.map(program => [program.id, program]));
  const schools = new Map(data.ranking.universities.map(school => [school.id, school]));
  const scored = leads.map(lead => {
    const program = programs.get(lead.programId);
    const fit = lead.research ? computeFit({
      themes: data.profile.themes, evidence, faculty: { id: lead.id, research: lead.research, keywords: lead.keywords, recentWorks: lead.recentWorks }, program,
    }) : null;
    return { ...lead, program, school: program && schools.get(program.universityId), fit };
  }).sort((a, b) => (b.fit?.score ?? -1) - (a.fit?.score ?? -1));
  if (!scored.length) {
    return <Blank title="No new leads yet" message="A standard or deep refresh scans official faculty directories and adds newly listed people here, scored against your profile." />;
  }
  return <div className="results">{scored.map(lead => <article className="result-card" key={lead.id}>
    <div className="result-head"><span className="result-mark"><Telescope size={19} strokeWidth={1.8} /></span>
      <div className="result-title"><strong className="lead-name">{lead.name}</strong>
        <p>{lead.title ? <>{lead.title} <span>·</span> </> : null}{lead.school?.name ?? 'Unknown university'}{lead.program ? <> <span>·</span> {lead.program.department}</> : null}</p></div>
      {lead.fit && <FitBadge fit={lead.fit} />}</div>
    <p className="result-summary">{lead.research ? shorten(lead.research, 220) : lead.message}</p>
    <div className="badges">
      {lead.recruitingSignal && <span className={`status ${lead.recruitingSignal === 'open' ? 'green' : lead.recruitingSignal === 'closed' ? 'red' : 'amber'}`}><span className="status-dot" />{
        lead.recruitingSignal === 'open' ? 'Recruiting language found' : lead.recruitingSignal === 'closed' ? 'Not recruiting language' : 'Prospective-student note'}</span>}
      {lead.program && <span className="status neutral family-tag">{familyFor(lead.program)}</span>}
      <span className="status neutral">Seen {formatDate(lead.seenAt)}</span>
    </div>
    <div className="heading-actions lead-actions">
      <SourceLink url={lead.url}>Open profile</SourceLink>
      {lead.program && <button type="button" className="btn outline" onClick={() => promote(lead)}><UserPlus size={15} /> Add to tracker</button>}
      <button type="button" className="btn blank-btn" onClick={() => dismiss(lead.id)}><X size={15} /> Dismiss</button>
    </div>
  </article>)}</div>;
}

export function Tracker({ data, rows, leads, state, update, toggleSave, openCV, openBuilder, openStudio, refreshInfo, live, checkSources, policies, refresher }) {
  const [view, setView] = useState('matches');
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('eligible');
  const [sort, setSort] = useState('fit');
  const [family, setFamily] = useState('all');
  const [recruiting, setRecruiting] = useState('any');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(null);
  const pageSize = 8;
  const familyOptions = useMemo(() => [['all', 'All departments'], ...families.filter(name => rows.some(row => row.family === name)).map(name => [name, name])], [rows]);
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(row => {
      if (view === 'saved' && !row.saved) return false;
      if (view === 'matches' && scope === 'eligible' && !eligibleGRE.has(row.gre)) return false;
      if (view === 'matches' && scope === 'needs-review' && !['review', 'unknown'].includes(row.gre)) return false;
      if (family !== 'all' && row.family !== family) return false;
      if (recruiting !== 'any' && (!row.faculty || row.recruiting !== recruiting || (recruiting === 'confirmed' && row.deadlineClosed))) return false;
      return !query || [row.faculty?.name, row.program.name, row.program.department, row.school.name, row.family,
        row.faculty?.research, ...(row.faculty?.keywords ?? []), ...row.overlap.map(theme => theme.label)].some(text => text?.toLowerCase().includes(query));
    }).sort((a, b) => {
      if (sort === 'rank') return a.school.rank - b.school.rank || b.score - a.score;
      if (sort === 'deadline') return (a.program.deadline || '9999').localeCompare(b.program.deadline || '9999') || b.score - a.score;
      if (sort === 'fit') return Number(a.deadlineClosed) - Number(b.deadlineClosed) || b.score - a.score || a.school.rank - b.school.rank;
      const order = { confirmed: 0, general: 1, unknown: 2, review: 3, closed: 4 };
      return Number(a.deadlineClosed) - Number(b.deadlineClosed) || order[a.recruiting] - order[b.recruiting] || b.score - a.score || a.school.rank - b.school.rank;
    });
  }, [rows, view, scope, recruiting, family, search, sort]);
  const selected = shown.find(row => row.id === state.selectedId) ?? shown[0];
  const explainRow = rows.find(row => row.id === state.selectedId) ?? rows.find(row => row.id === state.targetId) ?? rows[0];
  const totalPages = Math.ceil(shown.length / pageSize);
  const activePage = Math.min(page, Math.max(1, totalPages));
  const visibleLeads = leads.filter(lead => !state.dismissedLeads?.includes(lead.id));
  const openingsCount = new Set(rows.filter(row => row.faculty && row.opening?.state === 'current').map(row => row.faculty.name)).size;
  const filter = change => value => { change(value); setPage(1); };

  function openSchool(name) {
    setSearch(name); setScope('any'); setRecruiting('any'); setFamily('all'); setView('matches'); setPage(1);
  }
  function addTarget(person) {
    update(current => {
      const existing = current.customTargets ?? [];
      let id = person.id;
      for (let index = 2; existing.some(item => item.id === id) || rows.some(row => row.id === id && !row.custom); index++) id = `${person.id}-${index}`;
      return { ...current, customTargets: [...existing, { ...person, id }], selectedId: id };
    });
    setAdding(null); setView('matches'); setSearch(person.name); setScope('any'); setFamily('all'); setRecruiting('any'); setPage(1);
  }

  return <>
    <section className="page-heading">
      <div><div className="heading-meta"><span className="accent-dot" /> DOCTORAL APPLICATIONS</div>
        <h1>PI &amp; Program Tracker</h1><p>Find faculty who fit your research, verify the no-GRE route, and tailor every document in one step.</p></div>
      <div className="heading-actions">
        <SelectControl label="Admission cycle" icon={CalendarDays} value={state.preferredCycle}
          change={preferredCycle => update(current => ({ ...current, preferredCycle }))}
          options={['Fall 2027', 'Fall 2028', 'Fall 2029'].map(cycle => [cycle, cycle])} />
        <button className="btn outline" type="button" onClick={() => setAdding(adding ? null : {})}><UserPlus size={16} /> Add target</button>
        <button className="btn outline" type="button" onClick={checkSources} title="View source monitoring"><Radar size={17} /> Source checks</button>
        <RefreshControl refresher={refresher} cycle={state.preferredCycle} shortlist={rows.filter(row => row.saved && row.faculty)} selected={selected}
          onShowOpenings={() => { setView('openings'); setPage(1); }} />
      </div>
    </section>
    <Metrics rows={rows} ranking={data.ranking} />
    {adding && <AddTarget data={data} preset={adding.name ? adding : null} close={() => setAdding(null)} add={addTarget} />}
    <DeadlineRadar rows={rows} focus={row => {
      openSchool(row.school.name);
      update(current => ({ ...current, selectedId: row.id }));
    }} />
    <div className="tracker-heading"><div role="group" aria-label="Tracker views" className="view-tabs">
      {Object.entries(viewLabels).map(([id, label]) => <button type="button" key={id} className={view === id ? 'active' : ''}
        aria-pressed={view === id} onClick={() => { setView(id); setSearch(''); setRecruiting('any'); setPage(1); }}>{label}
        {id === 'openings' && openingsCount > 0 && <span className="tab-count">{openingsCount}</span>}
        {id === 'saved' && <span className="tab-count">{rows.filter(row => row.saved).length}</span>}
        {id === 'leads' && visibleLeads.length > 0 && <span className="tab-count">{visibleLeads.length}</span>}</button>)}
      <button type="button" className="cv-tab" onClick={() => openCV(selected?.id || state.targetId || rows[0].id)}><FileText size={15} /> CV tailoring</button>
    </div><span className="source-indicator"><span className={refreshInfo?.lastRun || live?.generatedAt ? 'live-dot' : 'accent-dot'} />
      {live?.generatedAt ? `Pages read ${formatDate(live.generatedAt)}` : refreshInfo?.lastRun ? `Checked ${formatDate(refreshInfo.lastRun)}` : `Research checked ${formatDate(data.ranking.checkedAt)}`}</span></div>
    {view === 'schools' ? <SchoolList data={data} rows={rows} openSchool={openSchool} />
      : view === 'explain' ? <ExplainWork rows={rows} row={explainRow} state={state} update={update} openBuilder={openBuilder} profile={data.profile}
        select={id => update(current => ({ ...current, selectedId: id }))} />
      : view === 'openings' ? <section className="matches-panel leads-panel" aria-label={`Openings for ${state.preferredCycle}`}>
        <Openings rows={rows} live={live} policies={policies} cycle={state.preferredCycle} openCV={openCV} openStudio={openStudio} refresher={refresher}
          select={row => { update(current => ({ ...current, selectedId: row.id })); setView('matches'); setSearch(row.faculty.name); setScope('any'); setRecruiting('any'); setFamily('all'); setPage(1); }} />
      </section>
      : view === 'leads' ? <section className="matches-panel leads-panel" aria-label="New faculty leads">
        <p className="muted leads-intro">Faculty newly found on official directories by a refresh or a source check. Scores are estimates from their public description: check the profile, then add strong leads to the tracker to tailor documents for them.</p>
        <Leads data={data} leads={visibleLeads} promote={lead => setAdding({ ...lead })}
          dismiss={id => update(current => ({ ...current, dismissedLeads: [...(current.dismissedLeads ?? []), id] }))} />
      </section>
        : <div className="tracker-grid">
          <section className="matches-panel" aria-label="Research matches">
            <div className="match-controls">
              <label className="search-field"><Search size={17} /><input value={search} onChange={e => filter(setSearch)(e.target.value)}
                placeholder="Search faculty, university, department, or topic…" aria-label="Search matches" /></label>
              <div className="match-filters">
                {view === 'matches' && <SelectControl label="GRE eligibility" icon={ListFilter} value={scope} change={filter(setScope)} options={Object.entries(scopes)} />}
                <SelectControl label="Department family" value={family} change={filter(setFamily)} options={familyOptions} />
                <SelectControl label="Recruiting status" value={recruiting} change={filter(setRecruiting)}
                  options={[['any', 'Any recruiting status'], ['confirmed', 'Confirmed recruiting'], ['general', 'General invitation'], ['unknown', 'Unverified'], ['closed', 'Closed']]} />
              </div>
            </div>
            <div className="list-meta"><span>{shown.length} {shown.length === 1 ? 'result' : 'results'}</span>
              <SelectControl label="Sort matches" icon={ArrowDownUp} value={sort} change={filter(setSort)} options={sorts} /></div>
            {shown.length ? <div className="results">{shown.slice((activePage - 1) * pageSize, activePage * pageSize).map(row =>
              <Card key={row.id} row={row} active={selected?.id === row.id} toggleSave={() => toggleSave(row.id)} select={() => {
                update(current => ({ ...current, selectedId: row.id }));
                if (matchMedia('(max-width: 820px)').matches) document.getElementById('target-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }} />)}</div>
              : <Blank title={view === 'saved' && !search ? 'Your shortlist is empty' : 'No matches for these filters'}
                message={view === 'saved' && !search ? 'Use the bookmark on any faculty or program result to save it here.' : 'Try another keyword or broaden the GRE, department, and recruiting filters.'} />}
            {totalPages > 1 && <div className="pagination"><button type="button" className="btn outline" disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>Previous</button>
              <span>Page {activePage} of {totalPages}</span>
              <button type="button" className="btn outline" disabled={activePage === totalPages} onClick={() => setPage(activePage + 1)}>Next</button></div>}
          </section>
          <Panel row={selected} rows={rows} data={data} state={state} openCV={openCV} openStudio={openStudio} toggleSave={() => toggleSave(selected.id)} live={live} policies={policies} refresher={refresher}
            explain={() => { if (selected) update(current => ({ ...current, selectedId: selected.id })); setView('explain'); window.scrollTo(0, 0); }}
            removeCustom={id => update(current => ({ ...current, customTargets: (current.customTargets ?? []).filter(item => item.id !== id), targetId: current.targetId === id ? '' : current.targetId }))}
            setStage={(id, stage) => update(s => ({ ...s, saved: { ...s.saved, [id]: { ...s.saved[id], stage } } }))}
            setNote={(id, note) => update(s => ({ ...s, saved: { ...s.saved, [id]: { ...s.saved[id], note } } }))} />
        </div>}
  </>;
}
