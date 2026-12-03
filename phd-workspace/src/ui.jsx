import React from 'react';
import { ArrowUpRight, Check, CircleHelp, Clock3, SearchX, ShieldCheck } from 'lucide-react';
import { greLabels, recruitingLabels, eligibleGRE } from './model.mjs';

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
