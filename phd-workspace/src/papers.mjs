// Whose papers are these? Pure functions for the OpenAlex results the refresh reads (scripts/scraper.mjs).
// OpenAlex sometimes joins people with similar names into one author, or splits one person into several. A wrong paper
// in an email to a professor does more harm than a missing one, so a paper is kept only when it can be tied to them.

const fold = text => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/ß/g, 'ss');
const SUFFIX = /^(?:jr|sr|ii|iii|iv|phd|md|mph|dr|prof)$/;

/** The parts of a name in reading order: "Daumé III, Hal" → hal, daume. `hyphen` joins "Jae-kwang" or splits it. */
function partsOf(name, hyphen) {
  // "CK Enders" and "NH Shah" are initials, unless the whole name is in capitals.
  const text = /[a-z]/.test(String(name)) ? String(name).replace(/\b([A-Z])([A-Z])\b/g, '$1 $2') : String(name ?? '');
  const plain = fold(text).replace(/[-‐-―]/g, hyphen).replace(/['’‘ʼ`]/g, '').replace(/\./g, ' ');
  const [last, first] = plain.split(',').map(part => part.trim());
  const ordered = first && !SUFFIX.test(first.replace(/\W/g, '')) ? `${first} ${last}` : plain.replace(/,/g, ' ');
  return ordered.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(part => part && !SUFFIX.test(part));
}

// An initial fits a name that starts with it, and a short form fits the long one: Dan, Daniel.
const fits = (a, b) => a === b || (a.length === 1 || b.length === 1 ? a[0] === b[0] : Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));

function fitsName(found, known) {
  if (found.length < 2 || known.length < 2) return false;
  if (found.join('') === known.join('')) return true;
  // "Nigam H. Shah A": a letter after the surname is an affiliation mark.
  if (found.length > 2 && found.at(-1).length === 1 && found.at(-2) === known.at(-1)) return fitsName(found.slice(0, -1), known);
  if (found.at(-1) !== known.at(-1)) return false;
  const given = found.slice(0, -1);
  const own = known.slice(0, -1);
  // "Joyce Yan-Ran Wang" publishes as "Yan-Ran Wang": any of their given names may come first. After it, a second
  // spelled-out name must not contradict a known one.
  return own.some(part => fits(given[0], part)) && given.slice(1).every(part => part.length === 1 || own.length === 1 || own.some(item => fits(part, item)));
}

/**
 * Whether an author's name can be this person: the same surname, and given names that do not contradict each other.
 * "L. H. Ungar" fits Lyle Ungar; "Li Luo" does not fit Lan Luo. `anyOrder` also accepts the surname first ("Shah Nigam").
 */
export function sameName(display, names, { anyOrder = false } = {}) {
  return [names].flat().filter(Boolean).some(name => ['', ' '].some(hyphen => ['', ' '].some(other => {
    const [found, known] = [partsOf(display, hyphen), partsOf(name, other)];
    return fitsName(found, known) || (anyOrder && fitsName([...found.slice(1), found[0] ?? ''], known));
  })));
}

const idOf = value => String(value ?? '').replace('https://openalex.org/', '');
const institutionsOf = author => [...(author.last_known_institutions ?? []), ...(author.affiliations ?? []).map(item => item.institution)].map(item => idOf(item?.id)).filter(Boolean);

/**
 * The author records that are this person: a matching name at their university. Several can be right, because one
 * person's record is sometimes split; the one with the most work comes first.
 */
export function pickAuthors(results, { names, institutions }) {
  const wanted = new Set(institutions);
  const matches = (results ?? []).filter(author => sameName(author.display_name, names) && institutionsOf(author).some(id => wanted.has(id)));
  const current = author => (author.last_known_institutions ?? []).some(item => wanted.has(idOf(item?.id)));
  // Someone who left years ago is less likely than someone who is there now.
  const best = matches.some(current) ? matches.filter(current) : matches;
  return best.sort((a, b) => (b.works_count ?? 0) - (a.works_count ?? 0)).slice(0, 3).map(author => idOf(author.id));
}

/**
 * Keep the papers that are this person's. A paper counts when it lists them at their university, or when it shares a
 * co-author with one that does (their papers from before they moved there). `verified` records were checked by hand,
 * so when none of their recent papers names the university yet, all of them stand.
 */
export function theirWorks(works, { authorIds, names, institutions, verified = false }) {
  const ids = new Set(authorIds);
  const wanted = new Set(institutions);
  const listed = (works ?? []).flatMap(work => {
    const own = (work.authorships ?? []).find(item => ids.has(idOf(item.author?.id)));
    if (!own || !sameName(own.raw_author_name || own.author?.display_name, names, { anyOrder: true })) return [];
    // A paper with a hundred authors ties nobody together.
    const others = work.authorships.length <= 40 ? work.authorships.filter(item => item !== own).map(item => idOf(item.author?.id)).filter(Boolean) : [];
    return [{ work, others, here: (own.institutions ?? []).some(item => wanted.has(idOf(item.id)) || (item.lineage ?? []).some(id => wanted.has(idOf(id)))) }];
  });
  if (!listed.some(item => item.here)) return verified ? listed.map(item => item.work) : [];
  const circle = new Set(listed.filter(item => item.here).flatMap(item => item.others));
  const kept = new Set(listed.filter(item => item.here));
  for (let grew = true; grew;) {
    grew = false;
    for (const item of listed) {
      if (kept.has(item) || !item.others.some(id => circle.has(id))) continue;
      kept.add(item);
      item.others.forEach(id => circle.add(id));
      grew = true;
    }
  }
  return listed.filter(item => kept.has(item)).map(item => item.work);
}

const SKIP_TYPES = new Set(['paratext', 'erratum', 'retraction', 'editorial', 'letter', 'peer-review', 'other', 'dataset', 'supplementary-materials', 'grant']);
// "Reproducibility package for …" accompanies a paper and is not one; nor is a journal issue's editorial or a filed comment.
const COMPANION = /^(?:reproducibility|replication|supplement\w*|supporting|code|data|dataset|software|correction|corrigendum|erratum)\b.{0,30}\b(?:packages?|materials?|data|code|information|for|to)\b/i;
const CORRESPONDENCE = /^(?:comments? on|reply to|authors?[’']? (?:reply|response)|editorial)\b|\beditorial$/i;
const PREPRINT = /\b(?:arxiv|biorxiv|medrxiv|ssrn|preprint|research square|zenodo|osf|openreview)\b/i;
const titleKey = title => fold(title).replace(/[^a-z0-9]+/g, ' ').trim();

function abstractFrom(index, max = 1_100) {
  if (!index || typeof index !== 'object') return '';
  const positions = [];
  for (const [word, places] of Object.entries(index)) for (const place of places) positions[place] = word;
  const text = positions.filter(Boolean).join(' ').replace(/^abstract[\s.:]+/i, '');
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** The newest papers for the tracker. A preprint and its published version are one paper, and the published one is cited. */
export function recentPapers(works, limit = 8) {
  const papers = new Map();
  for (const work of works) {
    const title = String(work.display_name ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!title || SKIP_TYPES.has(work.type) || COMPANION.test(title) || CORRESPONDENCE.test(title) || title.split(' ').length < 4) continue;
    const venue = work.primary_location?.source?.display_name || undefined;
    const paper = {
      title, year: work.publication_year, date: work.publication_date || undefined, venue,
      url: work.doi?.startsWith('https://') ? work.doi : work.id,
      abstract: abstractFrom(work.abstract_inverted_index) || undefined,
      topics: (work.topics ?? []).slice(0, 3).map(topic => topic.display_name).filter(Boolean),
      cited: Number.isFinite(work.cited_by_count) ? work.cited_by_count : undefined,
    };
    const published = item => Boolean(item.venue) && !PREPRINT.test(`${item.venue} ${item.url}`);
    const before = papers.get(titleKey(title));
    if (!before) papers.set(titleKey(title), paper);
    else if (published(paper) && !published(before)) papers.set(titleKey(title), { ...paper, abstract: paper.abstract ?? before.abstract });
    else if (!before.abstract && paper.abstract) before.abstract = paper.abstract;
  }
  return [...papers.values()].sort((a, b) => String(b.date ?? b.year).localeCompare(String(a.date ?? a.year))).slice(0, limit);
}

const NEWS_DAYS = 180;
/** Papers that were not listed at the last check and came out around then or since. An older one only surfaced because the list got better. */
export function newPapers(papers = [], before = [], checkedAt = null) {
  if (!before.length) return [];
  const listed = new Set(before.map(work => titleKey(work.title)));
  const since = new Date((checkedAt ? Date.parse(checkedAt) : Date.now()) - NEWS_DAYS * 86_400_000).toISOString().slice(0, 10);
  return papers.filter(work => !listed.has(titleKey(work.title)) && (work.date ?? `${work.year}-12-31`) >= since);
}
