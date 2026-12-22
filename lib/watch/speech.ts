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

/** Old and joke voices macOS still lists. Safari reports every voice as an on-device default, so only the name tells them apart. */
const POOR_VOICE = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Eddy|Flo|Fred|Good News|Grandma|Grandpa|Jester|Junior|Kathy|Organ|Ralph|Reed|Rocko|Sandy|Shelley|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/;
/** Apple puts the size of a voice in its URI, and the larger ones sound better. */
const APPLE_SIZES = [".premium.", ".enhanced.", ".compact.", ".super-compact."];

/**
 * English voices that run on the device, best first and one per name. On-device
 * voices work offline and never send the narration anywhere; other English
 * voices are kept as a fallback so narration still works where the device has
 * none. The lessons are written in US English, so a US voice leads unless the
 * device has a single default of its own.
 */
export function pickVoices(all: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const english = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const oneDefault = english.filter((v) => v.default).length === 1;
  const accent = (lang: string) => (/^en[-_]US/i.test(lang) ? 0 : /^en[-_]GB/i.test(lang) ? 0.5 : 2);
  const size = (v: SpeechSynthesisVoice) => APPLE_SIZES.findIndex((part) => v.voiceURI?.includes(part)) / 10;
  const score = (v: SpeechSynthesisVoice) => (v.localService ? 0 : 10) + (POOR_VOICE.test(v.name) ? 5 : 0) + accent(v.lang) + (oneDefault && v.default ? -1 : 0) + size(v);
  const names = new Set<string>();
  return [...english]
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))
    .filter((v) => !names.has(v.name) && names.add(v.name));
}

/** How long an utterance should take, generously, so a stalled speech engine cannot freeze the lesson. */
export const speechBudgetMs = (text: string, rate: number) => (captionWords(text).length / (2.2 * rate)) * 1000 + 4000;
