import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight, BookOpen, ChevronDown, CircleStop, FileUser, GraduationCap, LayoutGrid, LockKeyhole, Menu, PencilLine,
  Radar, RefreshCw, X,
} from 'lucide-react';
import { CVTailor } from './cv/editor.jsx';
import { masterTarget } from './cv/tailoring.mjs';
import { Tracker } from './tracker.jsx';
import { Studio, Library } from './studio.jsx';
import { formatDate, Section } from './ui.jsx';
import { useRefresh } from './refresh.jsx';
import { eligibleGRE, matchesFor, starterState, targetName } from './model.mjs';
import { desktop, here, refreshHelp } from './platform.mjs';
import ranking from '../data/ranking.json';
import programs from '../data/programs.json';
import faculty from '../data/faculty.json';
import profile from '../data/profile.json';
import policies from '../data/policies.json';

const data = { ranking, programs, faculty, profile };
const storeKey = 'phd-workspace.state.v1';
const nav = {
  tracker: { label: 'PI & Program Tracker', icon: LayoutGrid },
  cv: { label: 'CV Builder', icon: FileUser },
  studio: { label: 'Application Studio', icon: PencilLine },
  library: { label: 'Evidence Library', icon: BookOpen },
  sources: { label: 'Live Monitoring', icon: Radar },
};

function readState() {
  try {
    return { ...starterState, ...JSON.parse(localStorage.getItem(storeKey) || '{}') };
  } catch { return starterState; }
}
function route() {
  const hash = location.hash.slice(1).split('?')[0];
  return Object.hasOwn(nav, hash) ? hash : 'tracker';
}

function normalizePrivate(value) {
  if (!value || typeof value !== 'object') return null;
  const evidence = (Array.isArray(value.evidence) ? value.evidence : []).filter(item => item?.title && item?.summary)
    .map((item, index) => ({ ...item, id: item.id || `lab-${index + 1}`, kind: item.kind || 'Experience', themeIds: Array.isArray(item.themeIds) ? item.themeIds : [], private: true }));
  const claimAudit = value.claimAudit && typeof value.claimAudit === 'object' && !Array.isArray(value.claimAudit) ? value.claimAudit : null;
  return { evidence, cvReference: value.cvReference, insights: value.insights && typeof value.insights === 'object' ? value.insights : null, claimAudit };
}

function Monitoring({ refresh, monitor, connection, live, refresher, sourceCheck }) {
  const checks = Object.values(monitor?.checks ?? {});
  const findings = Object.values(live?.observations ?? {});
  const toReview = findings.filter(item => item.status === 'review');
  // One admissions page often answers for both the GRE rule and the deadline: it is listed once.
  const unread = findings.filter(item => item.status === 'unreachable' || item.attempt)
    .filter((item, index, all) => all.findIndex(other => other.label === item.label && other.url === item.url) === index);
  const count = checks.filter(item => item.status === 'review').length;
  const candidates = monitor?.discoveries ?? [];
  return <>
    <section className="page-heading"><div><div className="heading-meta"><span className="accent-dot" /> RESEARCH SOURCES</div>
      <h1>Source Monitoring</h1><p>Check admissions and faculty pages for changes that affect your shortlist.</p></div>
      {!desktop ? <button type="button" className="btn outline" onClick={refresh} disabled={connection === 'loading'}><RefreshCw size={15} />{connection === 'loading' ? 'Checking…' : 'Reload results'}</button>
        : monitor?.check?.running ? <button type="button" className="btn outline" onClick={() => sourceCheck.send('DELETE')}><CircleStop size={15} />Stop checking</button>
          : <button type="button" className="btn primary" onClick={() => sourceCheck.send('POST')} disabled={!monitor}><RefreshCw size={15} />Check sources now</button>}</section>
    {sourceCheck.error && <p className="notice" role="alert">{sourceCheck.error}</p>}
    <div className="monitor-grid">
      <Section title={desktop ? 'Source checks' : 'Scheduled checks'}>
        {!desktop && <div className="monitor-line"><span>Connection</span><strong>{connection === 'live' ? 'Source monitor active' : connection === 'loading' ? 'Connecting' : 'Seed research available'}</strong></div>}
        {monitor?.check?.running && <div className="monitor-line" role="status"><span>Reading official pages</span><strong>{monitor.check.done} of {monitor.check.total}</strong></div>}
        <div className="monitor-line"><span>{desktop ? 'Latest check' : 'Latest scheduled run'}</span><strong>{monitor?.lastRun ? formatDate(monitor.lastRun) : desktop ? 'Not run yet' : 'Awaiting first run'}</strong></div>
        <div className="monitor-line"><span>Records checked</span><strong>{checks.length}</strong></div>
        <div className="monitor-line"><span>Changes to review</span><strong>{count}</strong></div>
        {!desktop && monitor?.cadence && <div className="monitor-line"><span>Batch cadence</span><strong>{monitor.cadence}</strong></div>}
        {desktop && <label className="check-field"><input type="checkbox" checked={Boolean(monitor?.hourly)} disabled={!monitor}
          onChange={event => sourceCheck.send('PUT', { hourly: event.target.checked })} /> Check a few sources every hour while the app is open</label>}
        <p className="muted">If a page changes around its admissions or recruiting language, open the official source before relying on the previous finding.</p>
      </Section>
      <Section title="Manual deep refresh">
        <div className="monitor-line"><span>Latest refresh</span><strong>{live?.generatedAt ? formatDate(live.generatedAt) : 'Not run yet'}</strong></div>
        <div className="monitor-line"><span>Depth and scope</span><strong>{live?.run ? `${live.run.mode ?? 'standard'} · ${live.run.scope === 'targets' ? 'selected PIs' : 'all PIs'}` : '—'}</strong></div>
        <div className="monitor-line"><span>Pages read</span><strong>{live?.run?.pagesRead ?? 0}</strong></div>
        <div className="monitor-line"><span>Unreachable · robots.txt skips</span><strong>{live?.run?.failures ?? 0} · {live?.run?.skippedByRobots ?? 0}</strong></div>
        <div className="monitor-line"><span>PI records read</span><strong>{Object.values(live?.pi ?? {}).filter(item => item?.checkedAt).length}</strong></div>
        <div className="monitor-line"><span>Explicit openings for {live?.run?.cycle ?? 'the intake'}</span><strong>{live?.run?.openingsForCycle ?? 0}</strong></div>
        <div className="monitor-line"><span>Faculty with recent papers</span><strong>{Object.keys(live?.works ?? {}).length}</strong></div>
        <div className="monitor-line"><span>New faculty leads</span><strong>{live?.leads?.length ?? 0}</strong></div>
        <p className="muted">{refresher.available ? 'Use Refresh openings on the tracker to read every PI’s own pages, admissions and AI-policy pages, faculty directories and recent papers now.' : refreshHelp}{!desktop && <> The scheduled GitHub workflow is paused; from the terminal, <code>node phd-workspace/scripts/scrape.mjs --deep</code> runs the same refresh.</>}</p>
      </Section>
      {live?.changes && (live.changes.openings?.length > 0 || live.changes.closures?.length > 0 || live.changes.statementChanges?.length > 0) && <Section title="Changed in the latest refresh">
        <div className="alert-list">{[...(live.changes.openings ?? []).map(item => ({ ...item, kind: 'New opening' })), ...(live.changes.closures ?? []).map(item => ({ ...item, kind: 'Closed' })),
          ...(live.changes.statementChanges ?? []).map(item => ({ ...item, text: item.after, kind: 'Wording changed' }))].slice(0, 30).map(item =>
          <article key={`${item.kind}-${item.id}`}><strong>{item.kind}: {item.name}</strong><p className="snippet">“{item.text}”</p>
            <a className="source-link" href={item.url} rel="noreferrer" target="_blank">Open source <ArrowRight size={13} /></a></article>)}</div>
      </Section>}
      {toReview.length > 0 && <Section title="Scraper findings to review">
        <div className="alert-list">{toReview.slice(0, 30).map(item =>
          <article key={item.key}><strong>{item.label}</strong><p>{item.message}</p>{item.snippet && <p className="snippet">“{item.snippet}”</p>}
            <a className="source-link" href={item.url} rel="noreferrer" target="_blank">Open source <ArrowRight size={13} /></a></article>)}</div>
      </Section>}
      {unread.length > 0 && <Section title="Pages the latest refresh could not read">
        <p className="muted">Open these yourself. What was read on them before stays in the tracker.</p>
        <div className="alert-list">{unread.slice(0, 60).map(item =>
          <article key={item.key}><strong>{item.label}</strong><p>{item.attempt ?? item.message}</p>
            <a className="source-link" href={item.url} rel="noreferrer" target="_blank">Open source <ArrowRight size={13} /></a></article>)}</div>
      </Section>}
      <Section title="Review queue">
        {!checks.some(item => item.status === 'review' || item.status === 'unreachable') ? <p className="muted">No alerts in the completed checks.</p> :
          <div className="alert-list">{checks.filter(item => item.status === 'review' || item.status === 'unreachable').map(item =>
            <article key={item.id}><strong>{item.label}</strong><p>{item.message}</p><a className="source-link" href={item.url} rel="noreferrer" target="_blank">Open source <ArrowRight size={13} /></a></article>)}</div>}
      </Section>
      {candidates.length > 0 && <Section title="Faculty directory updates"><div className="alert-list">{candidates.map(item =>
        <article key={item.id}><strong>{item.label}</strong><p>{item.message}</p>
          <a className="source-link" href={item.url} rel="noreferrer" target="_blank">Open faculty directory <ArrowRight size={13} /></a></article>)}</div></Section>}
    </div>
  </>;
}

function cvRoute() {
  return route() === 'tracker' ? new URLSearchParams(location.hash.split('?')[1]).get('cv') : null;
}
// #cv opens the master CV; #cv?for=<target> opens the builder tailored for one professor or program.
function builderRoute() {
  return route() === 'cv' ? new URLSearchParams(location.hash.split('?')[1]).get('for') || 'master' : 'master';
}
const master = masterTarget();

function App() {
  const [cvId, setCvId] = useState(cvRoute);
  const [builderId, setBuilderId] = useState(builderRoute);
  const [state, update] = useState(readState);
  const [tab, setTab] = useState(route);
  const [monitor, setMonitor] = useState(null);
  const [connection, setConnection] = useState('loading');
  const [mobile, setMobile] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [live, setLive] = useState(null);
  const [privateData, setPrivateData] = useState(null);
  const loadLive = useCallback(async () => {
    try {
      const res = await fetch('/api/live', { cache: 'no-store' });
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const value = await res.json();
        setLive(value && typeof value === 'object' ? value : null);
      }
    } catch { /* Optional data: the workspace works without it. */ }
  }, []);
  // When a refresh ends, read its results straight away.
  const refresher = useRefresh(() => { void loadLive(); });
  const usePrivate = Boolean(state.prefs?.usePrivateEvidence);
  // Private lab evidence stays out of tailoring until the user opts in from the Evidence Library.
  const catalog = useMemo(() => ({ ...data, privateEvidence: usePrivate ? privateData?.evidence ?? [] : [] }), [privateData, usePrivate]);
  const trackerState = useMemo(() => ({
    saved: state.saved, localEvidence: state.localEvidence, customTargets: state.customTargets ?? [], preferredCycle: state.preferredCycle,
  }), [state.saved, state.localEvidence, state.customTargets, state.preferredCycle]);
  const rows = useMemo(() => matchesFor(catalog, trackerState, monitor?.checks, new Date(), live ?? {}), [catalog, trackerState, monitor, live]);
  const leads = useMemo(() => {
    const scraped = live?.leads ?? [];
    const known = new Set(scraped.map(lead => lead.url));
    const discovered = (monitor?.discoveries ?? []).filter(item => !known.has(item.url)).map(item => ({
      id: item.id, name: item.label, url: item.url, programId: item.id.split(':')[1], message: item.message, seenAt: monitor.lastRun,
    }));
    return [...scraped, ...discovered];
  }, [live, monitor]);
  const target = rows.find(row => row.id === state.targetId);
  const cvTarget = cvId && rows.find(row => row.id === cvId);
  const builderTarget = (builderId !== 'master' && rows.find(row => row.id === builderId)) || master;
  const eligible = cvTarget ? rows : rows.filter(row => eligibleGRE.has(row.gre));
  const cvEvidence = useMemo(() => [...state.localEvidence, ...catalog.privateEvidence], [state.localEvidence, catalog]);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/updates', { cache: 'no-store' });
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('Source service unavailable');
      const value = await res.json();
      setMonitor(value);
      setConnection(value.configured ? 'live' : 'seed');
    } catch { setConnection('seed'); }
  }, []);
  // The Mac app checks the sources when asked instead of on a server's schedule.
  const [checkError, setCheckError] = useState('');
  const sendCheck = useCallback(async (method, body) => {
    try {
      const res = await fetch('/api/updates', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
      const value = await res.json();
      if (!res.ok) throw new Error(value.error);
      setCheckError('');
      setMonitor(value);
    } catch (reason) { setCheckError(reason.message || 'The sources could not be checked.'); }
  }, []);
  const checking = Boolean(monitor?.check?.running);
  useEffect(() => {
    if (!checking) return undefined;
    const timer = window.setInterval(() => { void refresh(); }, 1000);
    return () => window.clearInterval(timer);
  }, [checking, refresh]);

  useEffect(() => {
    const pending = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(pending);
  }, [refresh]);
  useEffect(() => {
    let active = true;
    const load = async (path, apply) => {
      try {
        const res = await fetch(path, { cache: 'no-store' });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const value = await res.json();
          if (active) apply(value);
        }
      } catch { /* Optional data: the workspace works without it. */ }
    };
    const first = window.setTimeout(() => {
      void loadLive();
      void load('/api/private', value => setPrivateData(normalizePrivate(value)));
    }, 0);
    return () => { active = false; window.clearTimeout(first); };
  }, [loadLive]);
  useEffect(() => {
    try { localStorage.setItem(storeKey, JSON.stringify(state)); }
    catch { queueMicrotask(() => setStorageError(true)); }
  }, [state]);
  useEffect(() => {
    const listener = () => { setTab(route()); setCvId(cvRoute()); setBuilderId(builderRoute()); setMobile(false); };
    window.addEventListener('hashchange', listener);
    queueMicrotask(listener); // The address may have changed since the first render.
    return () => window.removeEventListener('hashchange', listener);
  }, []);

  function go(next) {
    if (tab !== next || cvId) window.scrollTo(0, 0);
    if (cvTarget) update(current => ({ ...current, selectedId: cvTarget.id, targetId: cvTarget.id }));
    setCvId(null);
    location.hash = next;
    setTab(next);
    setMobile(false);
  }
  function toggleSave(id) {
    update(current => {
      const saved = { ...current.saved };
      if (saved[id]) delete saved[id]; else saved[id] = { stage: 'Discover', note: '', savedAt: new Date().toISOString() };
      return { ...current, saved };
    });
  }
  function openCV(id) {
    update(current => ({ ...current, selectedId: id, targetId: id }));
    location.hash = 'tracker?cv=' + encodeURIComponent(id);
    window.scrollTo(0, 0);
    setTab('tracker');
    setCvId(id);
  }
  function openBuilder(id) {
    if (id && id !== 'master') update(current => ({ ...current, selectedId: id, targetId: id }));
    location.hash = id && id !== 'master' ? 'cv?for=' + encodeURIComponent(id) : 'cv';
    window.scrollTo(0, 0);
    setTab('cv');
    setCvId(null);
    setBuilderId(id || 'master');
  }
  function openStudio(id) {
    update(current => ({ ...current, targetId: id, selectedId: id }));
    go('studio');
  }

  return <div className="app-shell">
    <a className="skip" href="#main" onClick={event => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>Skip to content</a>
    <aside className={`sidebar ${mobile ? 'open' : ''}`} aria-label="Workspace">
      <a className="brand" href="#tracker" onClick={() => go('tracker')}><span className="brand-mark"><GraduationCap size={23} /></span><span><strong>PhD Workspace</strong><small>NAMIT SHRIVASTAVA</small></span></a>
      <nav aria-label="Main navigation">
        <p className="nav-label">WORKSPACE</p>
        {Object.entries(nav).slice(0, 3).map(([id, { icon: Icon, label }]) =>
          <a className={tab === id ? 'current' : ''} key={id} href={`#${id}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}><Icon size={18} />{label}</a>)}
        <p className="nav-label utility-label">RESOURCES</p>
        {Object.entries(nav).slice(3).map(([id, { icon: Icon, label }]) =>
          <a className={tab === id ? 'current' : ''} key={id} href={`#${id}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}><Icon size={18} />{label}</a>)}
      </nav>
      <div className="sidebar-bottom"><div className="privacy"><LockKeyhole size={14} /><span>Drafts saved {here}</span></div>
        <div className="user-card"><span className="avatar">NS</span><span><strong>{profile.name}</strong><small>Doctoral applicant</small></span></div></div>
    </aside>
    {mobile && <button type="button" aria-label="Close navigation" className="nav-overlay" onClick={() => setMobile(false)} />}
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumb"><button type="button" className="icon-btn mobile-toggle" onClick={() => setMobile(!mobile)} aria-label={mobile ? 'Close navigation' : 'Open navigation'}>{mobile ? <X size={20} /> : <Menu size={20} />}</button>
        <span>Workspace</span><span className="slash">/</span><strong>{nav[tab].label}</strong></div>
        <label className="target-picker"><span className="target-dot" /><span className="target-caption">ACTIVE TARGET</span>
          <select id="active-target" value={tab === 'cv' ? (builderTarget.master ? '' : builderTarget.id) : cvTarget?.id || state.targetId} onChange={e => {
            const targetId = e.target.value;
            if (tab === 'cv') return openBuilder(targetId || 'master');
            if (cvTarget) return openCV(targetId);
            update(s => ({ ...s, targetId, selectedId: targetId || s.selectedId }));
          }} aria-label="Active target">
            {(!cvTarget || tab === 'cv') && <option value="">{tab === 'cv' ? 'Master CV' : 'Master profile'}</option>}
            {eligible.map(row => <option value={row.id} key={row.id}>{targetName(row)} · {row.school.name}</option>)}
            {target && !eligible.some(row => row.id === target.id) && <option value={target.id}>{targetName(target)} · review needed</option>}
          </select><ChevronDown size={14} /></label>
      </header>
      <main id="main" className="page" tabIndex="-1">
        {storageError && <p role="alert" className="alert">Browser storage is unavailable. Download your work before closing this page.</p>}
        {tab === 'tracker' && cvTarget && <CVTailor key={cvTarget.id + state.preferredCycle} row={cvTarget} rows={rows} profile={profile}
          live={live} policies={policies} state={state} update={update} reference={privateData?.cvReference} library={cvEvidence}
          openCV={openCV} back={() => go('tracker')} claimAudit={privateData?.claimAudit} />}
        {tab === 'cv' && <CVTailor key={'builder-' + builderTarget.id + state.preferredCycle} mode="builder" row={builderTarget} rows={rows}
          profile={profile} live={live} policies={policies} state={state} update={update} reference={privateData?.cvReference}
          library={cvEvidence} openCV={openBuilder} back={() => go('tracker')} claimAudit={privateData?.claimAudit} />}
        <div hidden={tab !== 'tracker' || Boolean(cvTarget)}><Tracker openCV={openCV} openBuilder={openBuilder} data={catalog} rows={rows} leads={leads} live={live} state={state} update={update} openStudio={openStudio}
          toggleSave={toggleSave} refreshInfo={monitor} checkSources={() => go('sources')} policies={policies} refresher={refresher} /></div>
        {tab === 'studio' && <Studio openCV={openCV} key={state.targetId} profile={profile} rows={rows} state={state} update={update} target={target} go={go}
          canPolish={Boolean(monitor?.aiConfigured)} privateData={privateData} live={live} policies={policies} refresher={refresher} />}
        {tab === 'library' && <Library profile={profile} localEvidence={state.localEvidence} update={update} privateData={privateData} usePrivate={usePrivate} />}
        {tab === 'sources' && <Monitoring refresh={() => { setConnection('loading'); void refresh(); void loadLive(); }} monitor={monitor} connection={connection} live={live} refresher={refresher}
          sourceCheck={{ send: sendCheck, error: checkError || monitor?.check?.error }} />}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
