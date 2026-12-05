import React from 'react';
import { ArrowUpRight, Check, CircleHelp, Clock3, Hourglass, SearchX, ShieldCheck } from 'lucide-react';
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

export function DeadlinePill({ deadline, closed }) {
  const days = daysLeft(deadline);
  if (closed) return <span className="status red"><span className="status-dot" />Deadline passed</span>;
  if (days === null || days < 0 || days > 30) return null;
  const tone = days <= 7 ? 'red' : days <= 14 ? 'amber' : 'neutral';
  return <span className={`status ${tone}`}><Hourglass size={11} />{days === 0 ? 'Due today' : `Due in ${days} ${days === 1 ? 'day' : 'days'}`}</span>;
}
