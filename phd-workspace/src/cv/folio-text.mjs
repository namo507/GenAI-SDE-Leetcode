// Folio's metric recognition and text emphasis, shared by all CV formats.
const countUnits = (
  'milliseconds?|ms|seconds?|minutes?|hours?|days?|weeks?|months?|years?|' +
  'patients?|conditions?|students?|questions?|participants?|subjects?|people|users?|visitors?|staff|reviewers?|physicians?|clinicians?|' +
  'surveys?|screenings?|visits?|institutions?|hospitals?|clinics?|sites?|centers?|studies|samples?|scans?|' +
  'sessions?|observations?|measures?|records?|respondents?|cohorts?|datasets?|data sets?|data points?|' +
  'variables?|features?|models?|protocols?|forms?|questionnaires?|projects?|teams?|groups?|vendors?|workflows?|' +
  'dashboards?|reports?|articles?|publications?|analyses|pipelines?|tables?|rows?|lines?|files?|links?|' +
  'sources?|domains?|regions?|channels?|markets?|accounts?|customers?|clients?|services?|entities?|' +
  'releases?|countries|cases?|tickets?|issues?|items?|stores?|products?|assets?|transactions?|events?|' +
  'requests?|categories|versions?|metrics?|queries|systems?|experiments?|documents?|tests?|checkpoints?|' +
  'census tracts?|images?|filings?|points?|scores?|rules?|websites?|bots?|databases?|pages?|artifacts?|' +
  'practices?|technologies|professionals?|variants?|batches?|tasks?|processes?|automations?|responses?|types?'
);

const amount = '\\d[\\d,]*(?:\\.\\d+)?';
const metricAlternatives = [
  '[$€£]\\s*' + amount + '(?:\\s*(?:[kmb]|million|billion))?\\b',
  '\\b' + amount + '\\s*(?:%|×)',
  '\\b' + amount + '\\s*(?:[xkmb]|thousand|million|billion)\\b',
  '(?<![\\p{L}\\p{N}_])[+−-]\\d+\\.\\d+\\b',
  '\\bN\\s*=\\s*' + amount,
  '\\bfrom\\s+[+−-]?' + amount + '\\s+to\\s+[+−-]?' + amount + '\\b',
  '\\b' + amount + '\\+?\\s*[-–]?\\s*(?:(?:candidate|language|verified|distinct|critical|public|daily|weekly|monthly|clinical|remote|longitudinal|standard|study|production|legal|technology|ECG|REDCap|tested|active|successful)\\s+){0,2}(?:' + countUnits + ')\\b'
];
const metricPattern = new RegExp(metricAlternatives.join('|'), 'giu');

// Version names such as "Industry 4.0" or "Web 2.0" are names, not measurements.
const versionName = /\b(?:Industry|Web|HTML|Python)\s$/i;
export function metricTokens(text) {
  const value = String(text || '');
  return Array.from(value.matchAll(metricPattern)).filter(match => !versionName.test(value.slice(Math.max(0, match.index - 9), match.index))).map(match => match[0]);
}
function markTerms(text, terms) {
  const found = new Uint8Array(text.length);
  for (const term of terms || []) {
    if (!term) continue;
    const literal = String(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundary = "[\\p{L}\\p{N}_]";
    const pattern = new RegExp(`(?<!${boundary})${literal}(?!${boundary})`, "giu");
    for (const match of text.matchAll(pattern)) found.fill(1, match.index, match.index + match[0].length);
  }
  return found;
}

export function segments({ text, emphasis }) {
  const marks = markTerms(text, emphasis);
  const parts = [];
  let start = 0;
  for (let end = 1; end <= text.length; end++) {
    if (marks[end] === marks[start]) continue;
    parts.push({ text: text.slice(start, end), matched: Boolean(marks[start]) });
    start = end;
  }
  return parts;
}
