/**
 * Text measurement without a DOM, so slides wrap the same way at build time,
 * in unit tests and in the browser. Advance widths were measured from the
 * site's own Inter build (thousandths of an em); JetBrains Mono is fixed pitch.
 */
const CHARS = "0123456789 !\"#$%&'()*+,-./:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~→←↑↓≤≥≠≈×·√²³ⁿΣσμπθλαβγδεχρτφω∞−–’‘“”…•½°±∈∑∂∇✓✗₀₁₂₃▲▼⋈⊕";
const REGULAR = [631,407,610,618,646,593,620,566,619,620,281,288,466,633,642,982,644,300,365,365,501,662,288,460,288,360,288,302,662,662,662,511,966,690,654,730,722,601,590,746,743,269,571,672,565,903,753,765,639,765,644,642,646,744,690,985,682,679,629,365,360,365,471,456,323,562,612,571,612,583,370,613,591,242,242,549,242,876,591,600,612,612,376,528,327,591,562,818,546,562,552,426,333,426,662,1071,1071,834,834,588,588,588,588,662,288,588,442,446,391,662,661,617,739,596,536,619,616,536,596,478,562,609,423,695,836,764,662,500,261,261,440,440,864,563,847,456,662,576,764,529,634,866,809,324,237,303,316,1060,1060,772,925];
const SEMIBOLD = [660,423,623,636,666,612,640,576,640,640,252,321,523,644,650,1004,662,326,373,373,540,673,319,465,319,379,319,329,673,673,673,543,999,728,659,737,722,605,588,749,746,277,580,703,565,922,759,769,645,773,652,650,660,736,728,1020,720,714,652,373,379,373,482,469,351,574,624,583,624,591,389,626,612,262,262,570,262,900,612,609,624,624,397,549,353,612,587,839,569,589,566,455,359,455,673,1071,1071,881,881,588,588,588,588,673,319,588,454,463,391,662,661,617,739,596,536,619,616,536,596,478,562,609,423,695,836,764,673,500,294,294,507,501,956,503,870,458,673,576,764,529,665,896,825,353,258,326,340,1060,1060,772,942];

const table = (widths: number[]) => new Map([...CHARS].map((c, i) => [c, widths[i]!]));
const regular = table(REGULAR);
const semibold = table(SEMIBOLD);
/** The stage sets font-variant-numeric: tabular-nums, so every digit takes the same advance (measured in Chromium). */
const TABULAR_DIGIT = { regular: 648, semibold: 647 };
for (const digit of "0123456789") {
  regular.set(digit, TABULAR_DIGIT.regular);
  semibold.set(digit, TABULAR_DIGIT.semibold);
}
const MONO = 600;
/** Glyphs outside the table (accents, rare symbols) get a wide guess, so text is never measured too narrow. */
const UNKNOWN = 700;

export function textWidth(text: string, size: number, weight = 400, mono = false): number {
  if (mono) return ([...text].length * MONO * size) / 1000;
  const widths = weight >= 600 ? semibold : regular;
  let sum = 0;
  for (const ch of text) sum += widths.get(ch) ?? UNKNOWN;
  return (sum * size * (weight === 500 ? 1.012 : weight >= 700 ? 1.015 : 1)) / 1000;
}

/** Greedy word wrap. A newline forces a break; a word wider than the line is split so nothing overflows. */
export function wrapText(text: string, maxWidth: number, size: number, weight = 400, mono = false): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, weight, mono) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      while (textWidth(line, size, weight, mono) > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && textWidth(line.slice(0, cut), size, weight, mono) > maxWidth) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}
