import { countWords } from '../../phd-workspace/src/model.mjs';

/** Short, and one sentence at a time, because the model on the Mac is small. `keepsFacts` checks what comes back. */
const INSTRUCTIONS = 'You are a careful copy editor for academic applications. The user gives you one sentence. Make small changes that make it clearer or shorter. '
  + 'Keep the technical terms, names, numbers and the verbs that say what the writer did. Return only the sentence. If it is already clear, return it unchanged.';

const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);
const sorted = (text, pattern) => (text.match(pattern) ?? []).sort();
const numbers = (text) => sorted(text, /\d[\d,.]*\d|\d/g);
const placeholders = (text) => sorted(text, /\[[^\]]*\]/g);
const links = (text) => sorted(text, /https?:\/\/\S+|\S+@\S+/g);
/** Capitalized words inside sentences and words with several capitals: people, places, methods and institutions. */
const names = (text) => new Set(text.match(/(?<=[\p{Ll}\d,;:)–—-] )\p{Lu}[\p{L}\d-]+|\b\p{L}*\p{Lu}\p{L}*\p{Lu}\p{L}*\b/gu) ?? []);

/** Words that say how much someone did or how sure they are. "Helped build" must not become "built". */
const claims = (text) => sorted(text.toLowerCase(), /\b(?:help|assist|support|contribut|collaborat|team|led\b|lead|sole|co-|may\b|might\b|can(?:not)?\b|could\b|would\b|will\b|must\b|not\b|never\b|no\b|only\b|all\b|most\b|some\b|significant)/g);
const firstPerson = (text) => (text.match(/\b(?:I|[Mm]e|[Mm]y|[Ww]e|[Oo]ur|[Uu]s)\b/g) ?? []).length;
const questions = (text) => text.split('?').length;
/** "Approach:", "Fit." or "2." in front of a paragraph. */
const label = (text) => /^(?:\d+\.|\p{Lu}[\p{L} ]{1,28}[:.])(?= )/u.exec(text)?.[0] ?? '';

/**
 * True when an edit says the same things: no number, name, link or placeholder is lost or new, nobody did more or less
 * than before, and nothing is more or less certain.
 */
export function keepsFacts(before, after) {
  const known = before.toLowerCase();
  const kept = after.toLowerCase();
  return [numbers, placeholders, links, claims].every((list) => same(list(before), list(after)))
    && [firstPerson, questions, label].every((value) => value(before) === value(after))
    && [...names(after)].every((name) => known.includes(name.toLowerCase())) && [...names(before)].every((name) => kept.includes(name.toLowerCase()));
}

function usable(before, after) {
  const change = countWords(after) / countWords(before);
  return after !== before && !after.includes('\n') && change > 0.75 && change < 1.2 && keepsFacts(before, after);
}

/** The answer without quotation marks around it or the dashes this model likes to add. */
function tidy(before, answer) {
  const text = answer.trim().replace(/^["“](.*)["”]$/s, '$1');
  return before.includes('—') ? text : text.replace(/\s*—\s*/g, ', ');
}

/** A paragraph's sentences, each with the space after it. Labels such as "Fit." and titles such as "Dr." end none. */
function sentences(paragraph) {
  const list = [];
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(paragraph)) {
    const last = list.at(-1);
    if (last && (countWords(last) < 4 || /\b(?:Dr|Prof|St|vs|e\.g|i\.e)\.\s*$/.test(last))) list[list.length - 1] += segment;
    else list.push(segment);
  }
  return list;
}

/**
 * Copy-edits a draft one sentence at a time. `compose(prompt, instructions)` asks the model. A sentence stays as it was
 * when the model changes a fact in it. Returns '' when no sentence was improved.
 */
export async function polishDraft({ draft, tone, wordLimit }, compose) {
  // Greetings, headings, sign-offs and sentences with a gap to fill are left alone.
  const parts = draft.split(/(\n+)/).flatMap((part) => (countWords(part) < 12 ? part : sentences(part)));
  const edits = [];
  for (const [index, part] of parts.entries()) {
    const before = part.trim();
    if (countWords(before) < 8 || before.includes('[')) continue;
    const after = tidy(before, await compose(`Tone: ${tone.toLowerCase()}. Edit this sentence:\n\n${before}`, INSTRUCTIONS).catch(() => ''));
    if (usable(before, after)) edits.push({ index, text: part.replace(before, () => after), growth: countWords(after) - countWords(before) });
  }
  // Over the limit, the edits that added most go first.
  edits.sort((a, b) => a.growth - b.growth);
  while (edits.length) {
    const text = parts.map((part, index) => edits.find((edit) => edit.index === index)?.text ?? part).join('');
    if (!wordLimit || countWords(text) <= wordLimit) return text;
    edits.pop();
  }
  return '';
}
