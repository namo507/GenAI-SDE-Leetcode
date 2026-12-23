// The applicant's work as one dated record per role, paper and project (data/work.json).
// The CV builder, the matcher and the tracker's "Explain my work" view all read it here,
// so every surface shows the same dates, categories and wording.
import work from '../data/work.json' with { type: 'json' };

export const categories = work.categories;
export const categoryOrder = Object.keys(work.categories);
export const workItems = work.items;
export const workById = new Map(work.items.map(item => [item.id, item]));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'YYYY-MM' as a sortable number. 'present' sorts after every real date.
export function monthKey(value) {
  if (value === 'present') return 999999;
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 12 + Number(match[2]) : 0;
}

// The same style as the CV's existing dates: "May 2026 – present", "Jan – May 2026", "Mar 2026".
export function formatRange(start, end) {
  const [sy, sm] = (start ?? '').split('-').map(Number);
  if (!sy) return '';
  const first = MONTHS[sm - 1];
  if (end === 'present') return `${first} ${sy} – present`;
  const [ey, em] = (end ?? start).split('-').map(Number);
  if (sy === ey && sm === em) return `${first} ${sy}`;
  if (sy === ey) return `${first} – ${MONTHS[em - 1]} ${ey}`;
  return `${first} ${sy} – ${MONTHS[em - 1]} ${ey}`;
}

export const workDate = item => item.date || formatRange(item.start, item.end);

// Newest first: by end date, then start date. Current roles come first.
export function byRecency(a, b) {
  return monthKey(b.end) - monthKey(a.end) || monthKey(b.start) - monthKey(a.start);
}

export const parentOf = item => (item?.entry ? workById.get(item.entry) : item);
export const isCurrent = item => parentOf(item)?.end === 'present';

// Stories worth explaining to a professor, newest first, with each role's parts after it.
export function storyItems() {
  const top = workItems.filter(item => !item.entry && item.plain && item.section !== 'certifications').sort(byRecency);
  return top.flatMap(item => [item, ...workItems.filter(part => part.entry === item.id)]);
}
