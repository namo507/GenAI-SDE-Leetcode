import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleStop, Loader2, Radar, RefreshCw, X } from 'lucide-react';
import { refreshHelp } from './platform.mjs';
import { formatDate } from './ui.jsx';

const modes = {
  quick: { label: 'Quick', hint: 'Confirmed openings and 12 admissions pages. About a minute.' },
  standard: { label: 'Standard', hint: 'Every PI page with one linked “join us” page, directories and papers. Several minutes.' },
  deep: { label: 'Deep', hint: 'Every PI page, up to three linked pages each, all admissions and AI-policy pages, directories, new leads and recent papers with abstracts. About five to ten minutes.' },
};

/** The local refresh job: start, follow progress, cancel, and reload live data when it ends. */
export function useRefresh(onFinished) {
  const [status, setStatus] = useState({ available: null, running: false, job: null });
  const [error, setError] = useState('');
  const finished = useRef(onFinished);
  useEffect(() => { finished.current = onFinished; }, [onFinished]);
  const watching = useRef('');

  const read = useCallback(async () => {
    try {
      const response = await fetch('/api/refresh', { cache: 'no-store' });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error();
      const value = await response.json();
      setStatus(value);
      // Reload live data once, when a job this page watched comes to an end.
      if (value.job?.state === 'running') watching.current = value.job.id;
      else if (value.job && watching.current === value.job.id) {
        watching.current = '';
        finished.current?.(value.job);
      }
      return value;
    } catch {
      setStatus(current => ({ ...current, available: false }));
      return null;
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => { void read(); }, 0);
    return () => window.clearTimeout(first);
  }, [read]);
  useEffect(() => {
    if (!status.running) return undefined;
    const timer = window.setInterval(() => { void read(); }, 1000);
    return () => window.clearInterval(timer);
  }, [status.running, read]);

  const start = useCallback(async options => {
    setError('');
    try {
      const response = await fetch('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'The refresh could not start.');
      watching.current = value.job?.id ?? '';
      setStatus(value);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The refresh could not start.'); }
  }, []);
  const cancel = useCallback(async () => {
    try {
      await fetch('/api/refresh', { method: 'DELETE' });
      void read();
    } catch { setError('The refresh could not be cancelled.'); }
  }, [read]);
  return { ...status, error, start, cancel };
}

function seconds(ms) {
  const total = Math.round((ms ?? 0) / 1000);
  return total >= 60 ? `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s` : `${total}s`;
}

/** Progress and result of the current or latest refresh. */
export function RefreshProgress({ refresher, onClose, onShowOpenings }) {
  const job = refresher.job;
  if (!job) return null;
  const progress = job.progress ?? {};
  const percent = progress.total ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : null;
  const running = job.state === 'running';
  const summary = job.summary;
  return <div className={`refresh-progress ${running ? 'running' : job.state}`} role="status" aria-live="polite">
    <div className="refresh-progress-head">
      {running ? <Loader2 size={16} className="spin" /> : <Radar size={16} />}
      <strong>{running ? `${modes[job.mode]?.label ?? ''} refresh: ${progress.label ?? 'starting'}` : job.state === 'done' ? 'Refresh finished' : job.state === 'cancelled' ? 'Refresh cancelled' : 'Refresh stopped'}</strong>
      <span className="muted">{running ? `${progress.pagesRead ?? 0} pages read · ${seconds(progress.elapsedMs)}` : job.finishedAt ? formatDate(job.finishedAt) : ''}</span>
      {running ? <button type="button" className="btn blank-btn" onClick={refresher.cancel}><CircleStop size={15} /> Cancel</button>
        : <button type="button" className="icon-btn" aria-label="Close refresh summary" onClick={onClose}><X size={16} /></button>}
    </div>
    {running && <>
      <div className="progress-track" aria-hidden="true"><span style={{ width: `${percent ?? 8}%` }} className={percent == null ? 'indeterminate' : ''} /></div>
      <p className="muted refresh-line">{progress.message}{progress.total ? ` · ${progress.done} of ${progress.total}` : ''}{progress.failures ? ` · ${progress.failures} unreachable` : ''}</p>
    </>}
    {!running && job.error && <p className="notice">{job.error}</p>}
    {!running && summary && <div className="refresh-summary">
      <span><strong>{summary.openingsForCycle}</strong> PIs with an explicit {summary.cycle} opening</span>
      <span><strong>{summary.newOpenings}</strong> new openings</span>
      <span><strong>{summary.closures}</strong> closures</span>
      <span><strong>{summary.piProfiles}</strong> PI records refreshed</span>
      <span><strong>{summary.pagesRead}</strong> pages read</span>
      <span><strong>{summary.failures}</strong> unreachable</span>
      <span><strong>{summary.skippedByRobots}</strong> skipped by robots.txt</span>
      <span><strong>{summary.newLeads}</strong> new leads</span>
      <span><strong>{summary.newPapers}</strong> new papers</span>
      {summary.worksCurrent > 0 && <span><strong>{summary.worksCurrent}</strong> paper lists already current</span>}
      {onShowOpenings && <button type="button" className="btn outline" onClick={onShowOpenings}>View openings</button>}
    </div>}
  </div>;
}

/** The tracker's Refresh button with its settings. */
export function RefreshControl({ refresher, cycle, shortlist = [], selected, onShowOpenings }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('deep');
  const [scope, setScope] = useState('all');
  const [closed, setClosed] = useState('');
  const custom = selected?.custom && selected.faculty?.url ? [{ id: selected.id, name: selected.faculty.name, url: selected.faculty.url, labUrl: selected.faculty.labUrl, programId: selected.program.id }] : [];
  if (refresher.available === false) {
    return <button className="btn outline refresh-btn" type="button" disabled title={refreshHelp}><RefreshCw size={16} /> Refresh openings</button>;
  }
  function begin() {
    const ids = scope === 'shortlist' ? shortlist.filter(row => !row.custom).map(row => row.id) : scope === 'selected' && selected && !selected.custom ? [selected.id] : [];
    const people = scope === 'shortlist' ? shortlist.filter(row => row.custom && row.faculty?.url).map(row => ({ id: row.id, name: row.faculty.name, url: row.faculty.url, labUrl: row.faculty.labUrl, programId: row.program.id }))
      : scope === 'selected' ? custom : [];
    void refresher.start({ mode, scope: scope === 'all' ? 'all' : 'targets', ids, cycle, custom: people });
    setOpen(false);
  }
  const running = refresher.running;
  return <div className="refresh-control">
    <button className="btn primary refresh-btn" type="button" onClick={() => setOpen(!open)} aria-expanded={open} disabled={refresher.available === null}>
      {running ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}{running ? 'Refreshing…' : 'Refresh openings'}
    </button>
    {open && <div className="refresh-menu" role="dialog" aria-label="Refresh settings">
      <p className="refresh-menu-title">Read official pages now</p>
      <fieldset><legend>Depth</legend>{Object.entries(modes).map(([id, value]) => <label key={id} className={`radio-card ${mode === id ? 'active' : ''}`}>
        <input type="radio" name="refresh-mode" value={id} checked={mode === id} onChange={() => setMode(id)} /><span><strong>{value.label}</strong><small>{value.hint}</small></span></label>)}</fieldset>
      <fieldset><legend>Which PIs</legend>
        <label className="check-field"><input type="radio" name="refresh-scope" checked={scope === 'all'} onChange={() => setScope('all')} /> All universities and PIs</label>
        <label className="check-field"><input type="radio" name="refresh-scope" checked={scope === 'shortlist'} disabled={!shortlist.length} onChange={() => setScope('shortlist')} /> My shortlist ({shortlist.length})</label>
        <label className="check-field"><input type="radio" name="refresh-scope" checked={scope === 'selected'} disabled={!selected?.faculty || (selected.custom && !selected.faculty.url)} onChange={() => setScope('selected')} /> Only {selected?.faculty?.name ?? 'the selected PI'}</label>
      </fieldset>
      <p className="field-hint">Intake: {cycle}. Pages are read politely (robots.txt, one request at a time per site). A failed page never overwrites what was verified before.</p>
      <div className="heading-actions"><button type="button" className="btn primary" onClick={begin} disabled={running}><RefreshCw size={15} /> Start {modes[mode].label.toLowerCase()} refresh</button>
        <button type="button" className="btn blank-btn" onClick={() => setOpen(false)}>Close</button></div>
    </div>}
    {refresher.error && <p className="notice" role="alert">{refresher.error}</p>}
    {refresher.job && closed !== refresher.job.id && <RefreshProgress refresher={refresher} onClose={() => setClosed(refresher.job.id)} onShowOpenings={onShowOpenings} />}
  </div>;
}
