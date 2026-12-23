import React from 'react';
import { ArrowUpRight, Check, CircleHelp, Clock3, Hourglass, Quote, SearchX, ShieldCheck } from 'lucide-react';
import { daysLeft, eligibleGRE, fitLabels, fitWeights, greLabels, recruitingLabels } from './model.mjs';

export function SourceLink({ url, children }) {
  if (!url) return null;
  let target;
  try { target = new URL(url); } catch { return null; }
  if (target.protocol !== 'https:') return null;
  return <a className="source-link" href={target.href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={13} /></a>;
}

export function statusTone(status) {
  if (eligibleGRE.has(status) || status === 'confirmed') return 'green';
  if (status === 'required' || status === 'closed') return 'red';
  if (status === 'review' || status === 'general') return 'amber';
  return 'neutral';
}

export function Status({ value, kind }) {
  const label = (kind === 'gre' ? greLabels : recruitingLabels)[value] ?? 'Unverified';
  return <span className={`status ${statusTone(value)}`}><span className="status-dot" />{label}</span>;
}

export function Section({ title, children, id }) {
  return <section className="section-card" aria-label={title} id={id}><h3>{title}</h3>{children}</section>;
}

export function Blank({ title, message, children }) {
  return <div className="blank"><span className="empty-icon"><SearchX size={23} /></span><h3>{title}</h3><p>{message}</p>{children}</div>;
}

export function EvidenceItem({ item, hidden, toggle }) {
  const Icon = hidden ? CircleHelp : Check;
  return (
    <article className={`evidence-item ${hidden ? 'excluded' : ''}`}>
      {toggle && <label className="evidence-control" title={hidden ? 'Include evidence' : 'Exclude evidence'}>
        <input type="checkbox" checked={!hidden} onChange={toggle} aria-label={`Include ${item.title}`} />
        <span aria-hidden="true"><Icon size={13} /></span>
      </label>}
      <div><div className="item-meta">{item.kind}{item.year ? ` · ${item.year}` : ''}</div>
        <strong>{item.title}</strong>
        <p>{item.summary}</p>
        <SourceLink url={item.sourceUrl}>Source</SourceLink>
      </div>
    </article>
  );
}

export function formatDate(date) {
  if (!date) return '';
  return new Date(date.length === 10 ? `${date}T12:00:00Z` : date).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York',
  });
}

/** Words from a page, with where and when they were read. `label` says what kind of rule they state. */
export function Quoted({ text, url, date, label }) {
  if (!text) return null;
  return <blockquote className="quote"><Quote size={13} aria-hidden="true" /><span>{label && <strong>{label}: </strong>}{text}</span>
    {(url || date) && <footer>{url && <SourceLink url={url}>Source</SourceLink>}{date && <small>Read {formatDate(date)}</small>}</footer>}</blockquote>;
}

const policyLevels = { prohibited: 'AI-written text not allowed', conditional: 'allowed with limits', allowed: 'allowed' };
const policyUses = { brainstorming: 'Brainstorming', outlining: 'Outlines', drafting: 'Drafting', editing: 'Grammar check' };
const policyRules = { prohibited: ['not allowed', 'red'], conflicting: ['unclear', 'amber'], conditional: ['with limits', 'amber'], allowed: ['allowed', 'green'] };
const quoteLabels = { prohibited: 'Not allowed', required: 'Required', conditional: 'With limits', allowed: 'Allowed' };

/** What the program and the graduate school let applicants do with AI, each rule in the page's own words. */
export function PolicyBlock({ policy }) {
  if (!policy) return null;
  if (!policy.known) return <div className="radar-list"><small>PROGRAM AI POLICY</small><p className="muted">No AI policy was found for this program. Unknown is not permission: check its admissions pages.</p></div>;
  return <div className="radar-list"><small>PROGRAM AI POLICY · {policyLevels[policy.level] ?? policy.level}</small>{policy.sources.map(source => <div key={source.scope} className="policy-source">
    <p><strong>{source.scope}</strong>{source.checkedAt ? ` · checked ${formatDate(source.checkedAt)}` : ''}{source.blocked ? ' · page refuses automated reading' : ''}</p>
    {source.changed && <div className="check-note caution"><CircleHelp size={14} />The page’s wording changed since then. Open it before you rely on these quotes. The stricter reading applies until then.</div>}
    <div className="badges">{Object.entries(source.capabilities ?? {}).map(([key, value]) => <span key={key} className={`status ${policyRules[value]?.[1] ?? 'amber'}`}><span className="status-dot" />{policyUses[key] ?? key}: {policyRules[value]?.[0] ?? value}</span>)}
      {source.disclosure && <span className="status amber"><span className="status-dot" />AI use must be disclosed</span>}{source.attestation && <span className="status amber"><span className="status-dot" />You sign that the text is yours</span>}</div>
    {source.snippets.slice(0, 5).map(item => <Quoted key={item.text} text={item.text} label={quoteLabels[item.rule]} />)}
    <SourceLink url={source.url}>Read the policy</SourceLink></div>)}</div>;
}

export function CheckNote({ check, date }) {
  if (check?.status === 'review') return <div className="check-note caution"><CircleHelp size={14} />{check.message}</div>;
  if (check?.status === 'unreachable') return <div className="check-note caution"><Clock3 size={14} />{check.message}</div>;
  return <div className="check-note"><ShieldCheck size={14} />{check?.checkedAt ? `Source checked ${formatDate(check.checkedAt)}` : date ? `Reviewed ${formatDate(date)}` : 'Check official source'}</div>;
}

export function fitTone(score) {
  return score >= 75 ? 'strong' : score >= 60 ? 'good' : score >= 45 ? 'fair' : 'weak';
}

export function FitBadge({ fit, compact = false }) {
  if (!fit || !Number.isFinite(fit.score)) return null;
  const label = fit.source === 'reviewed' ? 'Researched fit' : 'Estimated fit';
  return <span className={`fit-badge ${fitTone(fit.score)}`} title={`${label}: ${fit.score} of 100`}>
    <strong>{fit.score}</strong>{!compact && <span>fit</span>}
  </span>;
}

export function FitBreakdown({ fit }) {
  if (!fit?.ratings) return null;
  return <div className="fit-bars" role="list" aria-label="Fit by rubric dimension">
    {Object.entries(fitWeights).map(([key, weight]) => <div className="fit-bar" role="listitem" key={key}>
      <span>{fitLabels[key]}<small>{weight}%</small></span>
      <span className="bar-track" aria-hidden="true"><span style={{ width: `${(fit.ratings[key] / 5) * 100}%` }} /></span>
      <strong>{fit.ratings[key].toFixed(1)}</strong>
    </div>)}
  </div>;
}

/** A professor's status: whether they recruit, or where they work now. */
export function RecruitingStatus({ row }) {
  if (!row.faculty.movedTo) return <Status value={row.recruiting} kind="recruiting" />;
  return <span className="status red"><span className="status-dot" />Now at {row.faculty.movedTo}</span>;
}

export function DeadlinePill({ deadline, closed, paused = false, late = false }) {
  const days = daysLeft(deadline);
  if (paused) return <span className="status red"><span className="status-dot" />Admissions paused</span>;
  if (closed) return <span className="status red"><span className="status-dot" />{deadline ? 'Deadline passed' : 'Applications closed'}</span>;
  if (late) return <span className="status amber"><Hourglass size={11} />Late applications considered</span>;
  if (days === null || days < 0 || days > 30) return null;
  const tone = days <= 7 ? 'red' : days <= 14 ? 'amber' : 'neutral';
  return <span className={`status ${tone}`}><Hourglass size={11} />{days === 0 ? 'Due today' : `Due in ${days} ${days === 1 ? 'day' : 'days'}`}</span>;
}
