// "Explain my work": every role, paper and project, newest first, with what it was in plain
// words and how it relates to one professor or committee. These are talking points for the
// applicant's own outline, interview or email, so they state facts and never claim a paper was read.
import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, FilePlus2, FileUser, Lightbulb, MessageCircleQuestion } from 'lucide-react';
import { conceptLabel } from './concepts.mjs';
import { bestPairings, matchWork } from './match.mjs';
import { categories, parentOf, storyItems, workDate } from './work.mjs';
import { shorten } from './model.mjs';
import { Blank, SourceLink } from './ui.jsx';
import { composeCV, cvRules, prepareCV } from './cv/tailoring.mjs';
import guidance from '../data/cv-guidance.json';

const levels = {
  reviewed: ['green', 'Reviewed link'],
  lead: ['green', 'Lead with this'],
  related: ['amber', 'Related'],
  background: ['neutral', 'Background'],
};
const paperNotes = {
  reviewed: 'Reviewed link',
  title: 'Matched on its title. Read it before you mention it.',
  abstract: 'Matched on its abstract. Read it before you mention it.',
};

export const workTitle = item => item.name || item.title;
const dateOf = item => workDate(item) || workDate(parentOf(item));

export function nextLine(item, shared = []) {
  const key = shared.find(id => item.next?.[id]);
  return item.next?.[key] ?? item.next?.default ?? '';
}

export function addressee(row) {
  if (!row?.faculty) return 'the committee';
  return 'Professor ' + row.faculty.name.split(' ').at(-1);
}

// Notes to paste into the applicant's own outline. Facts and prompts, written to be rewritten.
export function notesFor(item, match, row) {
  const name = addressee(row);
  const next = nextLine(item, match?.shared);
  const paper = match?.paper;
  return [
    workTitle(item) + (dateOf(item) ? ' (' + dateOf(item) + ')' : ''),
    item.plain,
    item.story,
    match?.reason && 'Link to ' + name + ': ' + match.reason,
    paper?.title && (paper.level === 'reviewed' ? 'Their paper: ' : 'Paper to read first: ') + paper.title + (paper.url ? ' ' + paper.url : ''),
    next && 'Question I would bring: ' + next,
    item.learned && 'What I learned: ' + item.learned,
    item.limit && 'Limit to admit: ' + item.limit,
    item.ask && 'If asked "' + item.ask + '": ' + item.answer,
  ].filter(Boolean).join('\n');
}

export function levelFor(match, pairs, best) {
  if (!match) return 'background';
  if (match.bridge) return 'reviewed';
  if (pairs.includes(match)) return 'lead';
  return match.score >= best * 0.5 && match.shared.length ? 'related' : 'background';
}

function StoryCard({ item, match, level, row, onCV, pin, copy, copied, openBuilder }) {
  const parent = parentOf(item);
  const part = parent !== item;
  const next = nextLine(item, match?.shared);
  const paper = match?.paper;
  const [tone, label] = levels[level];
  const name = addressee(row);
  const category = categories[item.category ?? parent.category];
  return <li className={'explain-card ' + level + (part ? ' part' : '')}>
    <div className="explain-card-head">
      <div>
        <div className="explain-meta">{dateOf(item) && <span>{dateOf(item)}</span>}{category && <span>{category}</span>}
          {item.hidden && <span>Off the CV by default</span>}</div>
        <h3>{workTitle(item)}</h3>
        {part ? <p className="explain-sub">Part of {workTitle(parent)}</p>
          : (item.subtitle || item.credit) && <p className="explain-sub">{[item.subtitle, item.subtitle?.includes(item.credit) ? '' : item.credit].filter(Boolean).join(' · ')}</p>}
      </div>
      <span className={'status ' + tone}>{label}</span>
    </div>
    <p className="explain-plain">{item.plain}</p>
    {match?.reason && level !== 'background' && <div className="explain-why"><small>FOR {name.toUpperCase()}</small>
      <p>{match.reason}{next && <> {next}</>}</p>
      {paper?.title && <p className="explain-paper">{paper.url
        ? <SourceLink url={paper.url}>{match.reason.includes(paper.title) ? 'Open the paper' : shorten(paper.title, 110)}</SourceLink>
        : match.reason.includes(paper.title) ? '' : paper.title}
        {paper.year && !match.reason.includes(paper.title) ? ' (' + paper.year + ')' : ''} <em>{paperNotes[paper.level] ?? ''}</em></p>}
      {match.shared.length > 0 && <div className="theme-list">{match.shared.slice(0, 3).map(id => <span key={id} className="theme">{conceptLabel(id)}</span>)}</div>}
    </div>}
    <details className="explain-more">
      <summary>How to explain it</summary>
      {item.story && <p><strong>What happened.</strong> {item.story}</p>}
      {item.learned && <p><strong>What you learned.</strong> {item.learned}</p>}
      {item.limit && <p><strong>Say the limit.</strong> {item.limit}</p>}
      {item.ask && <p className="explain-ask"><MessageCircleQuestion size={13} /> <span><strong>They may ask:</strong> {item.ask}<br /><strong>A good answer:</strong> {item.answer}</span></p>}
      {item.offer && <p><strong>What you would bring.</strong> {item.offer[0].toUpperCase() + item.offer.slice(1)}.</p>}
      {level === 'background' && next && <p><strong>A question it leaves you with.</strong> {next}</p>}
    </details>
    <div className="explain-actions">
      <button type="button" className="btn blank-btn" onClick={() => copy(item.id, notesFor(item, match, row))}>
        {copied === item.id ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy notes</>}</button>
      {parent.section && (onCV ? <span className="explain-pinned"><Check size={14} /> On your CV for {name}</span>
        : <button type="button" className="btn blank-btn" onClick={() => pin(parent.id)}><FilePlus2 size={14} /> Add to CV for {name}</button>)}
      {onCV && <button type="button" className="btn blank-btn" onClick={() => openBuilder(row.id)}>Open in CV Builder <ArrowRight size={14} /></button>}
    </div>
  </li>;
}

export function ExplainWork({ rows, row, select, state, update, openBuilder, profile }) {
  const [only, setOnly] = useState(false);
  const [order, setOrder] = useState('date');
  const [copied, setCopied] = useState('');
  const result = useMemo(() => row ? matchWork(row) : null, [row]);
  const pairs = useMemo(() => result ? bestPairings(result, 3) : [], [result]);
  const cvSettings = row ? state.cvs?.[state.preferredCycle + '/' + row.id] : undefined;
  // What this target's CV prints right now, so each card can say whether the work is on it.
  const included = useMemo(() => {
    if (!row || !profile) return new Set();
    const rules = cvRules(row, guidance);
    const settings = cvSettings ?? {};
    const plan = prepareCV({ profile, row, rules, settings: { pages: settings.pages, theme: settings.theme, keywords: settings.keywords, prompt: settings.prompt,
      order: settings.order, extra: settings.extra, picks: settings.picks, sort: settings.sort, groups: settings.groups } });
    return composeCV({ plan, settings, profile, row, rules }).included;
  }, [row, profile, cvSettings]);
  if (!row || !result) return <section className="matches-panel"><Blank title="Choose a target" message="Pick a professor or program to see how each piece of your work relates to them." /></section>;
  const name = addressee(row);
  const best = result.items[0]?.score || 1;
  const cvKey = state.preferredCycle + '/' + row.id;
  const cv = state.cvs?.[cvKey] ?? {};
  let list = storyItems().map(item => {
    const match = result.byId.get(item.id);
    return { item, match, level: levelFor(match, pairs, best) };
  });
  const related = list.filter(entry => entry.level !== 'background').length;
  if (only) list = list.filter(entry => entry.level !== 'background');
  if (order === 'match') list = [...list].sort((a, b) => (b.match?.score ?? -9) - (a.match?.score ?? -9));
  function pin(id) {
    update(current => {
      const settings = current.cvs?.[cvKey] ?? {};
      return { ...current, cvs: { ...current.cvs, [cvKey]: { ...settings, visible: { ...settings.visible, [id]: true } } } };
    });
  }
  async function copy(id, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(current => current === id ? '' : current), 1800);
    } catch { setCopied(''); }
  }
  return <section className="matches-panel explain-panel" aria-label="Explain my work">
    <div className="explain-head">
      <label className="field">Explain my work to<select value={row.id} onChange={e => select(e.target.value)}>
        <optgroup label="Professors">{rows.filter(item => item.faculty).map(item => <option key={item.id} value={item.id}>{item.faculty.name} · {item.school.name}</option>)}</optgroup>
        <optgroup label="Admissions committees">{rows.filter(item => !item.faculty).map(item => <option key={item.id} value={item.id}>{item.program.name} · {item.school.name}</option>)}</optgroup>
      </select></label>
      <div className="explain-controls">
        <label className="field">Show<select value={only ? 'related' : 'all'} onChange={e => setOnly(e.target.value === 'related')}>
          <option value="all">All of my work</option><option value="related">Related work only · {related}</option></select></label>
        <label className="field">Order<select value={order} onChange={e => setOrder(e.target.value)}>
          <option value="date">Newest first</option><option value="match">Best match first</option></select></label>
        <button type="button" className="btn outline" onClick={() => openBuilder(row.id)}><FileUser size={15} /> CV for {shorten(name, 28)}</button>
      </div>
    </div>
    <div className="explain-intro">
      <p>Each card says what the work was in one plain sentence, then how it relates to {name}. Copy the notes into your own outline and put them in your words. Read any paper marked "read it before you mention it" before you write about it.</p>
      {result.target.top.length > 0 && <div className="theme-list"><small>{row.faculty ? 'WHAT ' + name.toUpperCase() + ' WORKS ON' : 'WHAT THIS COMMITTEE LOOKS FOR'}</small>
        {result.target.top.slice(0, 6).map(topic => <span key={topic.id} className="theme">{topic.label}</span>)}</div>}
      {pairs.length > 0 && <div className="bridge-list explain-first"><small>TALK ABOUT THESE FIRST</small>
        {pairs.map(match => <p key={match.item.id}><Lightbulb size={13} /> <span><strong>{workTitle(match.item)}</strong> · {shorten(match.reason, 200)}</span></p>)}</div>}
    </div>
    <ol className="explain-list">{list.map(({ item, match, level }) => <StoryCard key={item.id} {...{ item, match, level, row, pin, copy, copied, openBuilder }}
      onCV={included.has(parentOf(item).id) || cv.visible?.[parentOf(item).id] === true} />)}</ol>
  </section>;
}

// The three strongest pairings for the tracker's fit panel.
export function WorkPairs({ row, skip = [], explain }) {
  const pairs = useMemo(() => bestPairings(matchWork(row), 3), [row]);
  const shown = pairs.filter(match => !skip.includes(match.item.id) && !skip.includes(match.bridge?.evidenceId));
  if (!shown.length) return null;
  return <div className="bridge-list"><small>{row.faculty ? 'YOUR WORK, THEIR WORK' : 'WHAT TO LEAD WITH'}</small>
    {shown.map(match => <p key={match.item.id}><Lightbulb size={13} /> <span><strong>{workTitle(match.item)}</strong> · {shorten(match.reason, 190)}
      {match.paper?.url && match.paper.level !== 'reviewed' && <> <SourceLink url={match.paper.url}>{shorten(match.paper.title, 60)}</SourceLink></>}</span></p>)}
    {explain && <button type="button" className="btn blank-btn explain-link" onClick={explain}>Explain all of my work for {addressee(row)} <ArrowRight size={14} /></button>}
  </div>;
}
