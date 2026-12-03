import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight, BookOpen, ChevronDown, GraduationCap, LayoutGrid, LockKeyhole, Menu, PencilLine,
  Radar, RefreshCw, X,
} from 'lucide-react';
import { Tracker } from './tracker.jsx';
import { Studio, Library } from './studio.jsx';
import { formatDate, Section } from './ui.jsx';
import { eligibleGRE, matchesFor, starterState, targetName } from './model.mjs';
import ranking from '../data/ranking.json';
import programs from '../data/programs.json';
import faculty from '../data/faculty.json';
import profile from '../data/profile.json';

const data = { ranking, programs, faculty, profile };
const storeKey = 'phd-workspace.state.v1';
const nav = {
  tracker: { label: 'PI & Program Tracker', icon: LayoutGrid },
  studio: { label: 'Application Studio', icon: PencilLine },
  library: { label: 'Evidence Library', icon: BookOpen },
  sources: { label: 'Source Monitoring', icon: Radar },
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

function Monitoring({ refresh, monitor, connection }) {
  const checks = Object.values(monitor?.checks ?? {});
  const count = checks.filter(item => item.status === 'review').length;
  const candidates = monitor?.discoveries ?? [];
  return <>
    <section className="page-heading"><div><div className="heading-meta"><span className="accent-dot" /> RESEARCH SOURCES</div>
      <h1>Source Monitoring</h1><p>Check admissions and faculty pages for changes that affect your shortlist.</p></div>
      <button type="button" className="btn outline" onClick={refresh} disabled={connection === 'loading'}><RefreshCw size={15} />{connection === 'loading' ? 'Checking…' : 'Reload results'}</button></section>
    <div className="monitor-grid">
      <Section title="Scheduled checks">
        <div className="monitor-line"><span>Connection</span><strong>{connection === 'live' ? 'Connected to Cloudflare' : connection === 'loading' ? 'Connecting' : 'Seed research available'}</strong></div>
        <div className="monitor-line"><span>Latest scheduled run</span><strong>{monitor?.lastRun ? formatDate(monitor.lastRun) : 'Awaiting first run'}</strong></div>
        <div className="monitor-line"><span>Records checked</span><strong>{checks.length}</strong></div>
        <div className="monitor-line"><span>Changes to review</span><strong>{count}</strong></div>
        {monitor?.cadence && <div className="monitor-line"><span>Batch cadence</span><strong>{monitor.cadence}</strong></div>}
        <p className="muted">If a page changes around its admissions or recruiting language, open the official source before relying on the previous finding.</p>
      </Section>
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

function App() {
  const [state, update] = useState(readState);
  const [tab, setTab] = useState(route);
  const [monitor, setMonitor] = useState(null);
  const [connection, setConnection] = useState('loading');
  const [mobile, setMobile] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const rows = useMemo(() => matchesFor(data, state, monitor?.checks), [state, monitor]);
  const target = rows.find(row => row.id === state.targetId);
  const eligible = rows.filter(row => eligibleGRE.has(row.gre));
  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/updates', { cache: 'no-store' });
      if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('Source service unavailable');
      const value = await res.json();
      setMonitor(value);
      setConnection(value.configured ? 'live' : 'seed');
    } catch { setConnection('seed'); }
  }, []);

  useEffect(() => {
    const pending = window.setTimeout(() => { void refresh(); }, 0);
    return () => window.clearTimeout(pending);
  }, [refresh]);
  useEffect(() => {
    try { localStorage.setItem(storeKey, JSON.stringify(state)); }
    catch { queueMicrotask(() => setStorageError(true)); }
  }, [state]);
  useEffect(() => {
    const listener = () => { setTab(route()); setMobile(false); };
    window.addEventListener('hashchange', listener);
    return () => window.removeEventListener('hashchange', listener);
  }, []);

  function go(next) {
    if (tab !== next) window.scrollTo(0, 0);
    location.hash = next;
    setTab(next);
    setMobile(false);
  }
  function toggleSave(id) {
    update(current => {
      const saved = { ...current.saved };
      if (saved[id]) delete saved[id]; else saved[id] = { stage: 'Researching', note: '' };
      return { ...current, saved };
    });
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
        {Object.entries(nav).slice(0, 2).map(([id, { icon: Icon, label }]) =>
          <a className={tab === id ? 'current' : ''} key={id} href={`#${id}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}><Icon size={18} />{label}</a>)}
        <p className="nav-label utility-label">RESOURCES</p>
        {Object.entries(nav).slice(2).map(([id, { icon: Icon, label }]) =>
          <a className={tab === id ? 'current' : ''} key={id} href={`#${id}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}><Icon size={18} />{label}</a>)}
      </nav>
      <div className="sidebar-bottom"><div className="privacy"><LockKeyhole size={14} /><span>Drafts saved in this browser</span></div>
        <div className="user-card"><span className="avatar">NS</span><span><strong>{profile.name}</strong><small>Doctoral applicant</small></span></div></div>
    </aside>
    {mobile && <button type="button" aria-label="Close navigation" className="nav-overlay" onClick={() => setMobile(false)} />}
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumb"><button type="button" className="icon-btn mobile-toggle" onClick={() => setMobile(!mobile)} aria-label={mobile ? 'Close navigation' : 'Open navigation'}>{mobile ? <X size={20} /> : <Menu size={20} />}</button>
        <span>Workspace</span><span className="slash">/</span><strong>{nav[tab].label}</strong></div>
        <label className="target-picker"><span className="target-dot" /><span className="target-caption">ACTIVE TARGET</span>
          <select id="active-target" value={state.targetId} onChange={e => {
            const targetId = e.target.value;
            update(s => ({ ...s, targetId, selectedId: targetId || s.selectedId }));
          }} aria-label="Active target">
            <option value="">Master profile</option>
            {eligible.map(row => <option value={row.id} key={row.id}>{targetName(row)} · {row.school.name}</option>)}
            {target && !eligible.some(row => row.id === target.id) && <option value={target.id}>{targetName(target)} · review needed</option>}
          </select><ChevronDown size={14} /></label>
      </header>
      <main id="main" className="page" tabIndex="-1">
        {storageError && <p role="alert" className="alert">Browser storage is unavailable. Download your work before closing this page.</p>}
        <div hidden={tab !== 'tracker'}><Tracker data={data} rows={rows} state={state} update={update} openStudio={openStudio}
          toggleSave={toggleSave} refreshInfo={monitor} checkSources={() => go('sources')} /></div>
        {tab === 'studio' && <Studio key={state.targetId} profile={profile} state={state} update={update} target={target} go={go} canPolish={Boolean(monitor?.aiConfigured)} />}
        {tab === 'library' && <Library profile={profile} localEvidence={state.localEvidence} update={update} />}
        {tab === 'sources' && <Monitoring refresh={() => { setConnection('loading'); void refresh(); }} monitor={monitor} connection={connection} />}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
