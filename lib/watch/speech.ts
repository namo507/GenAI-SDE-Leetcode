/**
 * Narration helpers. Captions are written to be read; speech engines need a few
 * symbols and abbreviations spelled out to say them naturally.
 */

const RULES: readonly (readonly [RegExp, string | ((...m: string[]) => string)])[] = [
  [/\bUSD ([\d,.]+)/g, "$1 dollars"],
  [/(\d)\s?%/g, "$1 percent"],
  [/\bp(50|90|95|99)\b/g, "p $1"],
  [/\bO\(([^)]+)\)/g, (_m, inner) => `O of ${inner}`],
  [/(\d)\s?ms\b/g, "$1 milliseconds"],
  [/\u00d7/g, " times "],
  [/\u00f7/g, " divided by "],
  [/\u2248/g, " about "],
  [/\u2264/g, " at most "],
  [/\u2265/g, " at least "],
  [/\u2192/g, " to "],
  [/\u2212(?=\d)/g, "minus "],
  [/\be\.g\./g, "for example"],
  [/\bi\.e\./g, "that is"],
  [/\bvs\.?(?=\s)/g, "versus"],
];

export function speakable(caption: string): string {
  let out = caption;
  for (const [pattern, replacement] of RULES) out = typeof replacement === "string" ? out.replace(pattern, replacement) : out.replace(pattern, replacement as (...m: string[]) => string);
  return out.replace(/\s{2,}/g, " ").trim();
}

/** Caption words, kept with their punctuation, for the word-by-word highlight. */
export const captionWords = (caption: string) => caption.split(/\s+/).filter(Boolean);

/**
 * English voices that run on the device, best first. On-device voices work
 * offline and never send the narration anywhere; other English voices are kept
 * as a fallback so narration still works where the device has none.
 */
export function pickVoices(all: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const english = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const score = (v: SpeechSynthesisVoice) => (v.localService ? 0 : 10) + (/^en[-_](US|GB)/i.test(v.lang) ? 0 : 2) + (v.default ? -1 : 0);
  return [...english].sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
}

/** How long an utterance should take, generously, so a stalled speech engine cannot freeze the lesson. */
export const speechBudgetMs = (text: string, rate: number) => (captionWords(text).length / (2.2 * rate)) * 1000 + 4000;
