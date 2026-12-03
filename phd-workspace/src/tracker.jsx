import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp, ArrowRight, Bookmark, Building2, CalendarDays, Check, ChevronDown, ChevronRight,
  ClipboardList, GraduationCap, ListFilter, Microscope, PencilLine, Radar, Search, ShieldCheck,
} from 'lucide-react';
import { eligibleGRE, shorten, stages } from './model.mjs';
import { Blank, CheckNote, EvidenceItem, formatDate, Section, SourceLink, Status } from './ui.jsx';

const viewLabels = { matches: 'Faculty & programs', saved: 'Shortlist', schools: 'Top 50 universities' };
const scopes = { eligible: 'GRE eligible', any: 'All GRE statuses', 'needs-review': 'GRE needs review' };

function Metrics({ rows, ranking }) {
  const eligible = rows.filter(row => eligibleGRE.has(row.gre));
  const stats = [
    { icon: Building2, label: 'Universities watched', value: ranking.universities.length, color: 'indigo' },
    { icon: ShieldCheck, label: 'GRE-eligible programs', value: new Set(eligible.map(row => row.program.id)).size, color: 'mint' },
    { icon: Radar, label: 'Confirmed recruiting', value: new Set(eligible.filter(row => row.recruiting === 'confirmed' && !row.deadlineClosed).map(row => row.faculty?.name)).size, color: 'lilac' },
    { icon: Bookmark, label: 'On your shortlist', value: rows.filter(row => row.saved).length, color: 'sand' },
  ];
  return <div className="stats">{stats.map(({ icon: Icon, label, value, color }) =>
    <div className="stat" key={label}><span className={`stat-icon ${color}`}><Icon size={19} strokeWidth={1.8} /></span>
      <div><span className="stat-label">{label}</span><strong>{value}</strong></div>
    </div>
  )}</div>;
}

function SelectControl({ label, icon: Icon, value, change, options }) {
  return <label className="select-control">
    {Icon && <Icon size={15} />}
    <select value={value} onChange={e => change(e.target.value)} aria-label={label}>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
    <ChevronDown size={13} aria-hidden="true" />
  </label>;
}

function SchoolList({ data, rows, openSchool }) {
  const list = data.ranking.universities;
  const programCounts = new Map();
  for (const row of rows) {
    const map = programCounts.get(row.school.id) ?? new Set();
    map.add(row.program.id);
    programCounts.set(row.school.id, map);
  }
  return <Section title="Ranking coverage">
    <div className="coverage-intro"><p>{data.ranking.name} · {data.ranking.edition}. Counts show doctoral routes researched for each institution.</p><SourceLink url={data.ranking.url}>Ranking methodology</SourceLink></div>
    <div className="school-grid">{list.map(school => {
      const count = programCounts.get(school.id)?.size ?? 0;
      return <button className="school-row" type="button" key={school.id} onClick={() => openSchool(school.name)}>
        <span className="school-rank">{school.rank}</span><strong>{school.name}</strong>
        <span>{count ? `${count} ${count === 1 ? 'route' : 'routes'}` : 'Research pending'}</span><ChevronRight size={15} />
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
      <button className={`icon-btn ${row.saved ? 'bookmarked' : ''}`} type="button" onClick={toggleSave}
        aria-label={row.saved ? `Remove ${name} from shortlist` : `Save ${name} to shortlist`} aria-pressed={Boolean(row.saved)}>
        <Bookmark size={17} fill={row.saved ? 'currentColor' : 'none'} />
      </button>
    </div>
    <p className="result-summary">{shorten(row.faculty?.research ?? `Explore the ${row.program.field} doctoral route and review its application requirements.`, 169)}</p>
    <div className="badges"><Status value={row.gre} kind="gre" />{row.faculty && <Status value={row.recruiting} kind="recruiting" />}
      {row.deadlineClosed && <span className="status red"><span className="status-dot" />Deadline passed</span>}</div>
  </article>;
}

function Panel({ row, state, openStudio, setStage, setNote, toggleSave }) {
  if (!row) return <aside className="dossier"><Blank title="Select a match" message="Open a faculty member or doctoral program to review the sources and tailor your documents." /></aside>;
  const { faculty, program, school } = row;
  const title = faculty?.name ?? program.name;
  return <aside className="dossier" aria-label="Target details" id="target-details">
    <div className="dossier-top">
      <span className="overline"><span className="accent-dot" /> TARGET DETAILS</span>
      <h2>{title}</h2>
      <p>{school.name} <span>·</span> {program.name}</p>
      {faculty?.title && <p className="faculty-title">{faculty.title}</p>}
      <div className="dossier-actions">
        {eligibleGRE.has(row.gre) && <button type="button" className="btn primary" onClick={() => openStudio(row.id)}><PencilLine size={16} /> Tailor application <ArrowRight size={16} /></button>}
        <button type="button" className="btn outline" onClick={toggleSave} aria-label={row.saved ? 'Remove from shortlist' : 'Save to shortlist'}>
          {row.saved ? <Check size={16} /> : <Bookmark size={16} />}{row.saved ? 'Saved' : 'Save'}
        </button>
      </div>
    </div>
    <div className="dossier-body">
      <div className="dossier-section"><h3><ShieldCheck size={16} /> Admissions</h3>
        <div className="badges"><Status value={row.gre} kind="gre" /></div>
        <p>{program.greEvidence || 'No applicable GRE policy has been verified for this route.'}</p>
        <SourceLink url={program.greEvidenceUrl || program.url}>Official admissions source</SourceLink>
        <CheckNote check={row.greCheck} date={program.checkedAt} />
        {row.deadlineClosed && <p className="check-note caution">This program’s application deadline has passed for the displayed cycle.</p>}
        <div className="detail-grid"><div><CalendarDays size={15} /><div><small>Cycle</small><strong>{program.cycle || 'Confirm with program'}</strong></div></div>
          <div><CalendarDays size={15} /><div><small>Deadline</small><strong>{program.deadline ? formatDate(program.deadline) : 'Confirm with program'}</strong></div></div></div>
      </div>
      {program.applicationNotes && <div className="dossier-section"><h3><ClipboardList size={16} /> Application materials</h3>
        <p>{program.applicationNotes}</p><SourceLink url={program.applicationNotesUrl || program.url}>Program instructions</SourceLink>
      </div>}
      {faculty && <div className="dossier-section"><h3><Radar size={16} /> Recruiting</h3>
        <div className="badges"><Status value={row.recruiting} kind="recruiting" /></div>
        <p>{faculty.recruitingEvidence || 'No cycle-specific opening was found on the reviewed public pages.'}</p>
        <SourceLink url={faculty.recruitingUrl || faculty.url}>Faculty recruiting source</SourceLink>
        <CheckNote check={row.recruitingCheck} date={faculty.checkedAt} />
      </div>}
      {faculty && <div className="dossier-section"><h3><Microscope size={16} /> Research fit</h3><p>{faculty.research}</p>
        <div className="theme-list">{row.overlap.map(theme => <span className="theme" key={theme.id}>{theme.label}</span>)}</div>
        <SourceLink url={faculty.url}>Faculty profile</SourceLink>
        {row.evidence.some(item => item.overlap > 0) && <details className="expand"><summary>Why this match <ChevronDown size={14} /></summary>
          {row.evidence.filter(item => item.overlap > 0).slice(0, 3).map(item => <EvidenceItem key={item.id} item={item} />)}
        </details>}
      </div>}
      {row.saved && <div className="dossier-section"><h3><ClipboardList size={16} /> Application progress</h3>
        <label className="field">Stage<select value={row.saved.stage} onChange={e => setStage(row.id, e.target.value)}>
          {stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>
        <label className="field">Next action or note<textarea rows={3} value={state.saved[row.id]?.note ?? ''} onChange={e => setNote(row.id, e.target.value)} /></label>
      </div>}
    </div>
  </aside>;
}

export function Tracker({ data, rows, state, update, toggleSave, openStudio, refreshInfo, checkSources }) {
  const [view, setView] = useState('matches');
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState('eligible');
  const [sort, setSort] = useState('fit');
  const [recruiting, setRecruiting] = useState('any');
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(row => {
      if (view === 'saved' && !row.saved) return false;
      if (view === 'matches' && scope === 'eligible' && !eligibleGRE.has(row.gre)) return false;
      if (view === 'matches' && scope === 'needs-review' && !['review', 'unknown'].includes(row.gre)) return false;
      if (recruiting !== 'any' && (!row.faculty || row.recruiting !== recruiting || (recruiting === 'confirmed' && row.deadlineClosed))) return false;
      return !query || [row.faculty?.name, row.program.name, row.program.department, row.school.name,
        row.faculty?.research, ...row.overlap.map(theme => theme.label)].some(text => text?.toLowerCase().includes(query));
    }).sort((a, b) => {
      if (sort === 'rank') return a.school.rank - b.school.rank || b.score - a.score;
      if (sort === 'deadline') return (a.program.deadline || '9999').localeCompare(b.program.deadline || '9999') || b.score - a.score;
      const order = { confirmed: 0, general: 1, unknown: 2, review: 3, closed: 4 };
      return Number(a.deadlineClosed) - Number(b.deadlineClosed) || order[a.recruiting] - order[b.recruiting] || b.score - a.score || a.school.rank - b.school.rank;
    });
  }, [rows, view, scope, recruiting, search, sort]);
  const selected = shown.find(row => row.id === state.selectedId) ?? shown[0];
  const totalPages = Math.ceil(shown.length / pageSize);
  const activePage = Math.min(page, Math.max(1, totalPages));
  function filter(change) {
    return value => { change(value); setPage(1); };
  }

  function openSchool(name) {
    setSearch(name);
    setScope('any');
    setRecruiting('any');
    setView('matches');
    setPage(1);
  }

  return <>
    <section className="page-heading">
      <div><div className="heading-meta"><span className="accent-dot" /> DOCTORAL APPLICATIONS</div>
        <h1>PI &amp; Program Tracker</h1><p>Find faculty who fit your research and verify the PhD route before you apply.</p></div>
      <div className="heading-actions">
        <SelectControl label="Admission cycle" icon={CalendarDays} value={state.preferredCycle}
          change={preferredCycle => update(current => ({ ...current, preferredCycle }))}
          options={['Fall 2027', 'Fall 2028', 'Fall 2029'].map(cycle => [cycle, cycle])} />
        <button className="btn outline refresh-btn" type="button" onClick={checkSources} title="View source monitoring"><Radar size={17} /> Source checks</button>
      </div>
    </section>
    <Metrics rows={rows} ranking={data.ranking} />
    <div className="tracker-heading"><div role="group" aria-label="Tracker views" className="view-tabs">
      {Object.entries(viewLabels).map(([id, label]) => <button type="button" key={id} className={view === id ? 'active' : ''}
        aria-pressed={view === id} onClick={() => { setView(id); setSearch(''); setRecruiting('any'); setPage(1); }}>{label}
        {id === 'saved' && <span className="tab-count">{rows.filter(row => row.saved).length}</span>}</button>)}
    </div><span className="source-indicator"><span className={refreshInfo?.lastRun ? 'live-dot' : 'accent-dot'} />
      {refreshInfo?.lastRun ? `Checked ${formatDate(refreshInfo.lastRun)}` : `Research checked ${formatDate(data.ranking.checkedAt)}`}</span></div>
    {view === 'schools' ? <SchoolList data={data} rows={rows} openSchool={openSchool} /> : <div className="tracker-grid">
      <section className="matches-panel" aria-label="Research matches">
        <div className="match-controls">
          <label className="search-field"><Search size={17} /><input value={search} onChange={e => filter(setSearch)(e.target.value)}
            placeholder="Search faculty, university, or topic…" aria-label="Search matches" /></label>
          <div className="match-filters">
            {view === 'matches' && <SelectControl label="GRE eligibility" icon={ListFilter} value={scope} change={filter(setScope)} options={Object.entries(scopes)} />}
            <SelectControl label="Recruiting status" value={recruiting} change={filter(setRecruiting)}
              options={[[ 'any', 'Any recruiting status'], ['confirmed', 'Confirmed recruiting'], ['general', 'General invitation'], ['unknown', 'Unverified'], ['closed', 'Closed']]} />
          </div>
        </div>
        <div className="list-meta"><span>{shown.length} {shown.length === 1 ? 'result' : 'results'}</span>
          <SelectControl label="Sort matches" icon={ArrowDownUp} value={sort} change={filter(setSort)}
            options={[[ 'fit', 'Recruiting & fit'], ['rank', 'University rank'], ['deadline', 'Deadline']]} /></div>
        {shown.length ? <div className="results">{shown.slice((activePage - 1) * pageSize, activePage * pageSize).map(row =>
          <Card key={row.id} row={row} active={selected?.id === row.id} toggleSave={() => toggleSave(row.id)} select={() => {
            update(current => ({ ...current, selectedId: row.id }));
            if (matchMedia('(max-width: 820px)').matches) document.getElementById('target-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }} />)}</div>
          : <Blank title={view === 'saved' && !search ? 'Your shortlist is empty' : 'No matches for these filters'}
            message={view === 'saved' && !search ? 'Use the bookmark on any faculty or program result to save it here.' : 'Try another keyword or broaden the GRE and recruiting filters.'} />}
        {totalPages > 1 && <div className="pagination"><button type="button" className="btn outline" disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>Previous</button>
          <span>Page {activePage} of {totalPages}</span>
          <button type="button" className="btn outline" disabled={activePage === totalPages} onClick={() => setPage(activePage + 1)}>Next</button></div>}
      </section>
      <Panel row={selected} state={state} openStudio={openStudio} toggleSave={() => toggleSave(selected.id)}
        setStage={(id, stage) => update(s => ({ ...s, saved: { ...s.saved, [id]: { ...s.saved[id], stage } } }))}
        setNote={(id, note) => update(s => ({ ...s, saved: { ...s.saved, [id]: { ...s.saved[id], note } } }))} />
    </div>}
  </>;
}
