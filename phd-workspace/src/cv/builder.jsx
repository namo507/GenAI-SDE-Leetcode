import React, { useState } from 'react';
import {
  ArrowDown, ArrowUp, ChevronRight, CircleAlert, Eye, Layers, PencilLine, RotateCcw, Sparkles, Undo2, Wand2,
} from 'lucide-react';
import { conceptLabel } from '../concepts.mjs';
import { categoryOrder } from '../work.mjs';
import { shorten, targetName } from '../model.mjs';
import { categoryNames } from './record.mjs';

const TWO_LINES = 190;

function move(items, index, delta) {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
}

function Sort({ index, size, label, moveBy }) {
  return <span className="cv-sort">
    <button aria-label={'Move ' + label + ' up'} disabled={index === 0} onClick={() => moveBy(-1)}><ArrowUp size={13} /></button>
    <button aria-label={'Move ' + label + ' down'} disabled={index + 1 === size} onClick={() => moveBy(1)}><ArrowDown size={13} /></button>
  </span>;
}

const entryTitle = entry => entry.title || entry.details?.[0] || entry.bullets?.[0] || 'New entry';

// Picked bullets in the order they will print, then the rest in the order they were written.
function ordered(entry, settings) {
  const chosen = settings.picks?.[entry.id];
  const options = entry.options ?? [];
  if (!Array.isArray(chosen)) return options;
  const first = chosen.map(id => options.find(o => o.id === id)).filter(Boolean);
  return [...first, ...options.filter(o => !first.includes(o))];
}

function EntryCard({ entry, settings, patch, included, edit, faculty }) {
  const { visible = {}, edits = {} } = settings;
  const options = ordered(entry, settings);
  const picked = options.filter(o => o.picked).map(o => o.id);
  const edited = Boolean(edits[entry.id]);
  function setPicks(next) {
    patch({ picks: { ...settings.picks, [entry.id]: next }, visible: next.length && !included ? { ...visible, [entry.id]: true } : visible });
  }
  function toggle(option) {
    setPicks(option.picked ? picked.filter(id => id !== option.id) : [...picked, option.id]);
  }
  const chips = [
    entry.hit && (faculty ? 'Reviewed link to ' + faculty.name.split(' ').at(-1) : 'Reviewed link'),
    ...(entry.matched ?? []).slice(0, 2).map(conceptLabel),
  ].filter(Boolean);
  return <div className={'cvb-entry' + (included ? ' on' : '')}>
    <div className="cvb-entry-head">
      <input type="checkbox" aria-label={'Include ' + entryTitle(entry)} checked={included}
        onChange={() => patch({ visible: { ...visible, [entry.id]: !included } })} />
      <button className="cvb-entry-title" onClick={() => edit(entry.id)} title="Edit this entry">{shorten(entryTitle(entry), 92)}</button>
      {entry.date && <span className="cvb-date">{entry.date}</span>}
    </div>
    {entry.subtitle && <p className="cvb-sub">{entry.subtitle}</p>}
    {(chips.length > 0 || entry.hiddenByDefault || visible[entry.id] != null || edited) && <div className="cvb-chips">
      {chips.map(chip => <span key={chip} className="match">{chip}</span>)}
      {entry.hiddenByDefault && <span className="muted">Off by default</span>}
      {edited && <span>Edited</span>}
      {visible[entry.id] != null && <button className="cv-inline" onClick={() => patch({ visible: { ...visible, [entry.id]: undefined } })}>Restore auto</button>}
    </div>}
    {entry.hiddenByDefault && entry.advice && <p className="cvb-advice">{entry.advice}</p>}
    {edited ? <p className="cvb-note">Bullets come from your edit. <button className="cv-inline" onClick={() => edit(entry.id)}>Open edit</button></p>
      : options.length > 0 && <ol className="cvb-bullets">
        {options.map(option => {
          const index = picked.indexOf(option.id);
          return <li key={option.id} className={option.picked ? 'on' : ''}>
            <label><input type="checkbox" checked={option.picked} onChange={() => toggle(option)} />
              <span>{option.text}</span></label>
            <span className="cvb-tools">
              {option.check && <span className="cvb-flag" title={option.check}><CircleAlert size={12} /> Check first</span>}
              {option.text.length > TWO_LINES && <span className="cvb-flag">Over two lines</span>}
              {option.auto && !option.picked && <span className="cvb-flag soft">Suggested</span>}
              {option.picked && picked.length > 1 && <Sort label="bullet" index={index} size={picked.length}
                moveBy={delta => setPicks(move(picked, index, delta))} />}
            </span>
          </li>;
        })}
      </ol>}
    <div className="cvb-actions">
      {Array.isArray(settings.picks?.[entry.id]) && !edited && <button className="cv-inline" onClick={() => {
        const picks = { ...settings.picks };
        delete picks[entry.id];
        patch({ picks });
      }}><RotateCcw size={12} /> Automatic bullets</button>}
      <button className="cv-inline" onClick={() => edit(entry.id)}><PencilLine size={12} /> Write my own</button>
    </div>
  </div>;
}

function SectionBlock({ section, index, count, settings, patch, result, edit, order, faculty }) {
  const [showAll, setShowAll] = useState(false);
  const entries = section.entries.filter(entry => !entry.id.startsWith('library-') || result.included.has(entry.id));
  const quiet = entries.filter(entry => entry.optional && entry.hiddenByDefault && !result.included.has(entry.id));
  const listed = showAll ? entries : entries.filter(entry => !quiet.includes(entry));
  const included = entries.filter(entry => result.included.has(entry.id)).length;
  const groups = section.id === 'projects'
    ? categoryOrder.map(id => [id, listed.filter(entry => entry.category === id)]).concat([['other', listed.filter(entry => !entry.category)]]).filter(([, list]) => list.length)
    : [['all', listed]];
  return <details className="cvb-section" open={index < 2 || section.entries.some(e => e.hit)}>
    <summary>
      <span>{section.title}</span><small>{included} of {entries.length}</small>
      <Sort label={section.title} index={index} size={count} moveBy={delta => patch({ order: move(order, index, delta) })} />
    </summary>
    {groups.map(([id, list]) => <div key={id}>
      {section.id === 'projects' && <h4 className="cvb-group"><Layers size={12} /> {categoryNames[id] ?? 'Other projects'}</h4>}
      {list.map(entry => <EntryCard key={entry.id} {...{ entry, settings, patch, edit, faculty }} included={result.included.has(entry.id)} />)}
    </div>)}
    {quiet.length > 0 && <button className="cv-inline cvb-more" onClick={() => setShowAll(!showAll)}>
      <Eye size={12} /> {showAll ? 'Hide' : 'Show'} {quiet.length} older or smaller {quiet.length === 1 ? 'item' : 'items'}</button>}
  </details>;
}

export function Recommendation({ row, rows, recommendation, recTarget, setRecTarget, apply, create, undo, master, startFromMaster }) {
  const rec = recommendation;
  const choices = rows.filter(r => r.faculty || !r.custom);
  const name = rec ? targetName(rec.row) : '';
  const changes = rec ? rec.add.length + rec.drop.length + rec.swaps.length : 0;
  return <div className="cv-block cvb-rec">
    <h3><Sparkles size={15} /> {row.master ? 'Instant recommendation' : 'Recommended for ' + name}</h3>
    {row.master && <label className="field">Tailor for a professor or program
      <select value={recTarget} onChange={e => setRecTarget(e.target.value)}>
        <option value="">Choose a target…</option>
        {choices.filter(r => r.faculty).map(r => <option key={r.id} value={r.id}>{r.faculty.name} · {r.school.name}</option>)}
        {choices.filter(r => !r.faculty).map(r => <option key={r.id} value={r.id}>Committee · {r.program.name}, {r.school.name}</option>)}
      </select></label>}
    {!rec ? <p className="muted">Pick a target to see what your CV should lead with, add and leave out for them.</p> : <>
      {rec.topics.length > 0 && <div className="cvb-topics"><small>{rec.row.faculty ? 'What ' + name + ' works on' : 'What this committee looks for'}</small>
        <div className="cvb-chips">{rec.topics.map(topic => <span key={topic.id} className="match">{topic.label}</span>)}</div></div>}
      {rec.lead && <p className="cvb-lead"><strong>Lead with</strong> {shorten(rec.lead.title, 80)}. {rec.lead.reason}
        {rec.lead.paper?.url && <> <a href={rec.lead.paper.url} target="_blank" rel="noreferrer">{rec.lead.reason?.includes(rec.lead.paper.title) ? 'Open the paper'
          : shorten(rec.lead.paper.title, 70) + (rec.lead.paper.year ? ' (' + rec.lead.paper.year + ')' : '')}</a></>}</p>}
      {changes === 0 ? <p className="muted">{row.master ? 'Your master CV already holds this selection.' : 'This CV already follows the recommendation.'}</p> : <>
        {rec.add.length > 0 && <><h4>Adds · {rec.add.length}</h4><ul>{rec.add.map(item => <li key={item.id}><strong>{shorten(item.title, 70)}</strong>{item.reason && <small>{shorten(item.reason, 170)}</small>}</li>)}</ul></>}
        {rec.drop.length > 0 && <><h4>Leaves out · {rec.drop.length}</h4><ul className="cvb-quiet">{rec.drop.map(item => <li key={item.id}>{shorten(item.title, 80)}</li>)}</ul></>}
        {rec.swaps.length > 0 && <><h4>Different bullets · {rec.swaps.length}</h4><ul>{rec.swaps.map(item => <li key={item.id}><strong>{shorten(item.title, 60)}</strong><small>Leads with: {shorten(item.lead, 150)}</small></li>)}</ul></>}
      </>}
      {rec.consider.length > 0 && <><h4>Also matches, off by default</h4><ul className="cvb-quiet">{rec.consider.map(item => <li key={item.id}>{item.title}{item.reason && <small>{shorten(item.reason, 140)}</small>}</li>)}</ul></>}
      <div className="cv-sources">
        {row.master ? <button className="btn primary" onClick={create}><Wand2 size={14} /> Create tailored CV for {shorten(name, 40)}</button>
          : changes > 0 && <button className="btn primary" onClick={apply}><Wand2 size={14} /> Apply recommendation</button>}
        {!row.master && master && <button className="btn outline" onClick={startFromMaster}>Start from my master CV</button>}
        {undo && <button className="cv-inline" onClick={undo}><Undo2 size={13} /> Undo</button>}
      </div>
      <small>{row.master ? 'Creates a separate CV for this target from your master choices. Your master CV does not change.' : 'Changes only which entries and bullets appear. Undo or Reset restores them.'}</small>
    </>}
  </div>;
}

export function BuildPanel({ plan, result, settings, patch, edit, row, recommendationCard, rules }) {
  const order = plan.sections.map(section => section.id);
  const cap = rules.maxPages;
  return <>
    {recommendationCard}
    <div className="cv-block">
      <h3><Layers size={15} /> Sections</h3>
      <div className="cv-pair">
        <label className="field">Page target<select aria-label="Build page target" value={settings.pages ?? 0} onChange={e => patch({ pages: Number(e.target.value) })}>
          <option value={0}>Auto · {plan.autoPages} {plan.autoPages === 1 ? 'page' : 'pages'}</option>
          {[1, 2, 3, 4, 5, 6, 7].filter(n => !cap || n <= cap).map(n => <option key={n} value={n}>{n} page{n === 1 ? '' : 's'}</option>)}
        </select></label>
        <label className="field">Project order<select value={settings.sort ?? 'date'} onChange={e => patch({ sort: e.target.value })}>
          <option value="date">Newest first</option><option value="match">Best match first</option>
        </select></label>
      </div>
      <label className="field">Project headings<select value={settings.groups ?? 'auto'} onChange={e => patch({ groups: e.target.value })}>
        <option value="auto">By category once there are five or more</option><option value="on">Always by category</option><option value="off">No category headings</option>
      </select></label>
      <small>Tick an entry to keep it, untick to leave it out. Under each entry, choose the bullets to print; the first ones are suggested for this target. Dated sections read newest first.</small>
      <button className="btn blank-btn" onClick={() => patch({ order: undefined, entryOrder: undefined, sort: undefined })}><RotateCcw size={13} /> Restore automatic order</button>
    </div>
    <button className="cv-list-line cv-label cvb-header" onClick={() => edit('header')}>Heading and research interests <ChevronRight size={15} /></button>
    {plan.sections.map((section, index) => <SectionBlock key={section.id} {...{ section, index, settings, patch, result, edit, order }}
      count={plan.sections.length} faculty={row.faculty} />)}
  </>;
}
