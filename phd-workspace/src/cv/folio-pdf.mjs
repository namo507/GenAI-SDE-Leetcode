// Adapted from Folio.html's offline PDF writer. The preview and file use the same
// measured rows, including link rectangles, page breaks and the selected type size.
import { segments } from './folio-text.mjs';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 72;
const TOP_MARGIN = 72;
const BOTTOM_MARGIN = 90;
const CONTENT_HEIGHT = PAGE_HEIGHT - TOP_MARGIN - BOTTOM_MARGIN;
const TEXT_WIDTH = PAGE_WIDTH - 2 * MARGIN_X;
const NAVY = "0.082 0.188 0.247";
const BLACK = "0 0 0";
const SYMBOLS = {
  32: " ", 34: "∀", 36: "∃", 39: "∋", 42: "∗", 64: "≅", 163: "≤", 165: "∞", 172: "←",
  173: "↑", 174: "→", 175: "↓", 179: "≥", 185: "≠", 187: "≈", 214: "√", 229: "∑", 242: "∫"
};

for (const [start, alphabet] of [[65, "ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ"], [97, "αβχδεφγηιϕκλμνοπθρστυϖωξψζ"]]) {
  Array.from(alphabet).forEach((letter, index) => { SYMBOLS[start + index] = letter; });
}


// Standard Times faces and Symbol, in units per em.
const REGULAR_WIDTHS = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444,
  921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722,
  556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500,
  333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500,
  500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541, 0,
  500, 564, 333, 500, 444, 1000, 500, 500, 333, 1000, 556, 333, 889, 0, 611, 0,
  0, 333, 333, 444, 444, 350, 500, 1000, 333, 980, 389, 333, 722, 0, 444, 722,
  250, 333, 500, 500, 500, 500, 200, 500, 333, 760, 276, 500, 564, 333, 760, 333,
  400, 564, 300, 300, 333, 500, 453, 250, 333, 300, 310, 500, 750, 750, 750, 444,
  722, 722, 722, 722, 722, 722, 889, 667, 611, 611, 611, 611, 333, 333, 333, 333,
  722, 722, 722, 722, 722, 722, 722, 564, 722, 722, 722, 722, 722, 722, 556, 500,
  444, 444, 444, 444, 444, 444, 667, 444, 444, 444, 444, 444, 278, 278, 278, 278,
  500, 500, 500, 500, 500, 500, 500, 564, 500, 500, 500, 500, 500, 500, 500, 500,
];
const BOLD_WIDTHS = [
  250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570, 570, 500,
  930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667, 944, 722, 778,
  611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333, 278, 333, 581, 500,
  333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333, 556, 278, 833, 556, 500,
  556, 556, 444, 389, 333, 556, 500, 722, 500, 500, 444, 394, 220, 394, 520, 0,
  500, 570, 333, 500, 500, 1000, 500, 500, 333, 1000, 556, 333, 1000, 0, 667, 0,
  0, 333, 333, 500, 500, 350, 500, 1000, 333, 1000, 389, 333, 722, 0, 444, 722,
  250, 333, 500, 500, 500, 500, 220, 500, 333, 747, 300, 500, 570, 333, 747, 333,
  400, 570, 300, 300, 333, 556, 540, 250, 333, 300, 330, 500, 750, 750, 750, 500,
  722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 389, 389, 389, 389,
  722, 722, 778, 778, 778, 778, 778, 570, 778, 722, 722, 722, 722, 722, 611, 556,
  500, 500, 500, 500, 500, 500, 722, 444, 444, 444, 444, 444, 278, 278, 278, 278,
  500, 556, 500, 500, 500, 500, 500, 570, 500, 556, 556, 556, 556, 500, 556, 500,
];
const ITALIC_WIDTHS = [
  250, 333, 420, 500, 500, 833, 778, 214, 333, 333, 500, 675, 250, 333, 250, 278,
  500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 675, 675, 675, 500,
  920, 611, 611, 667, 722, 611, 611, 722, 722, 333, 444, 667, 556, 833, 667, 722,
  611, 722, 611, 500, 556, 722, 611, 833, 611, 556, 556, 389, 278, 389, 422, 500,
  333, 500, 500, 444, 500, 444, 278, 500, 500, 278, 278, 444, 278, 722, 500, 500,
  500, 500, 389, 389, 278, 500, 444, 667, 444, 444, 389, 400, 275, 400, 541, 0,
  500, 675, 333, 500, 556, 889, 500, 500, 333, 1000, 500, 333, 944, 0, 556, 0,
  0, 333, 333, 556, 556, 350, 500, 889, 333, 980, 389, 333, 667, 0, 389, 556,
  250, 389, 500, 500, 500, 500, 275, 500, 333, 760, 276, 500, 675, 333, 760, 333,
  400, 675, 300, 300, 333, 500, 523, 250, 333, 300, 310, 500, 750, 750, 750, 500,
  611, 611, 611, 611, 611, 611, 889, 667, 611, 611, 611, 611, 333, 333, 333, 333,
  722, 667, 722, 722, 722, 722, 722, 675, 722, 722, 722, 722, 722, 556, 611, 500,
  500, 500, 500, 500, 500, 500, 667, 444, 444, 444, 444, 444, 278, 278, 278, 278,
  500, 500, 500, 500, 500, 500, 500, 675, 500, 500, 500, 500, 500, 444, 500, 444,
];
const SYMBOL_WIDTHS = {
  34: 713, 36: 549, 39: 439, 42: 500, 64: 549, 65: 722, 66: 667, 67: 722,
  68: 612, 69: 611, 70: 763, 71: 603, 72: 722, 73: 333, 74: 631, 75: 722,
  76: 686, 77: 889, 78: 722, 79: 722, 80: 768, 81: 741, 82: 556, 83: 592,
  84: 611, 85: 690, 86: 439, 87: 768, 88: 645, 89: 795, 90: 611, 97: 631,
  98: 549, 99: 549, 100: 494, 101: 439, 102: 521, 103: 411, 104: 603, 105: 329,
  106: 603, 107: 549, 108: 549, 109: 576, 110: 521, 111: 549, 112: 549, 113: 521,
  114: 549, 115: 603, 116: 439, 117: 576, 118: 713, 119: 686, 120: 493, 121: 686,
  122: 494, 163: 549, 165: 713, 172: 987, 173: 603, 174: 987, 175: 603, 179: 549,
  185: 549, 187: 549, 214: 549, 229: 713, 242: 274,
};

const WIN_ANSI = {};
const decoder = new TextDecoder("windows-1252");
for (let code = 32; code <= 255; code += 1) {
  const letter = decoder.decode(Uint8Array.of(code));
  if (!/[\u007f-\u009f]/u.test(letter)) WIN_ANSI[code] = letter;
}
WIN_ANSI[129] = "−";

const winAnsiCodes = new Map(Object.entries(WIN_ANSI).map(([code, letter]) => [letter, Number(code)]));
const symbolCodes = new Map(Object.entries(SYMBOLS).map(([code, letter]) => [letter, Number(code)]));
const widths = { F1: REGULAR_WIDTHS, F2: BOLD_WIDTHS, F3: ITALIC_WIDTHS };
const asciiBytes = new TextEncoder();

function clean(value) {
  return String(value ?? "").normalize("NFC").replace(/[\ufb00-\ufb06]/gu, (ligature) => ligature.normalize("NFKC"))
    .replace(/\u00ad/g, "").replace(/\s+/gu, " ").trim();
}

function uri(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function unsupported(char) {
  const error = new Error(`The PDF font cannot display the character ${char}.`);
  error.code = "PDF_UNSUPPORTED_CHARACTERS";
  return error;
}

function glyphs(text, font = "F1", href = "") {
  return Array.from(text, (char) => {
    const code = winAnsiCodes.get(char);
    if (code !== undefined) return { char, code, font, width: widths[font][code - 32], href };
    const symbolCode = symbolCodes.get(char);
    if (symbolCode !== undefined) return { char, code: symbolCode, font: "F4", width: SYMBOL_WIDTHS[symbolCode], href };
    throw unsupported(char);
  });
}
function glyphWidth(items, size) {
  return items.reduce((sum, item) => sum + item.width, 0) * size / 1000;
}

function wrap(items, size, available) {
  const lines = [];
  const capacity = available * 1000 / size;
  let start = 0;
  while (start < items.length) {
    let end = start;
    let units = 0;
    let lastSpace = -1;
    let lastSeparator = -1;
    while (end < items.length && (units + items[end].width <= capacity || end === start)) {
      const item = items[end];
      if (item.char === " ") lastSpace = end;
      if (/[\/\-_.@]/u.test(item.char)) lastSeparator = end + 1;
      units += item.width;
      end += 1;
    }
    if (end < items.length) {
      if (items[end].char === " ") {
        lastSpace = end;
      }
      if (lastSpace > start) {
        end = lastSpace;
      } else if (lastSeparator > start && lastSeparator - start > (end - start) / 2) {
        end = lastSeparator;
      }
    }
    lines.push(items.slice(start, end));
    start = end;
    while (items[start]?.char === " ") start += 1;
  }
  return lines;
}

function row(parts, size, height, color = BLACK) {
  return { parts, size, height, color };
}

function paragraph(items, config) {
  const { size, leading, x = MARGIN_X, width = TEXT_WIDTH, center = false, color = BLACK } = config;
  return wrap(items, size, width).map((line) => {
    const left = center ? x + (width - glyphWidth(line, size)) / 2 : x;
    return row([{ x: left, glyphs: line }], size, leading, color);
  });
}

function joinParts(left, right, { size, leading }) {
  const rightWidth = glyphWidth(right, size);
  if (left.length && right.length && glyphWidth(left, size) + 10 + rightWidth <= TEXT_WIDTH) {
    return [row([{ x: MARGIN_X, glyphs: left }, { x: PAGE_WIDTH - MARGIN_X - rightWidth, glyphs: right }], size, leading)];
  }
  return [
    ...paragraph(left, { size, leading }),
    ...paragraph(right, { size, leading })
  ];
}


function draftBlocks(profile, size) {
  const leading = size * 1.21;
  const config = { size, leading };
  const blocks = [];
  function add(rows, id, gap = 0, keepNext = false) {
    if (!rows.length) return;
    for (const row of rows) row.id = id;
    blocks.push({ rows, gap, keepNext, height: rows.reduce((sum, line) => sum + line.height, 0) });
  }
  function heading(title, id) {
    const rows = paragraph(glyphs(clean(title).toUpperCase(), "F2"), { size: size + 0.5, leading, color: NAVY });
    if (!rows.length) return;
    rows.at(-1).rule = true;
    rows.at(-1).height += 3.5;
    add(rows, id, 10, true);
  }

  add(paragraph(glyphs(clean(profile.name), "F2"), { size: 20, leading: 25, center: true, color: NAVY }), "header", 0, true);
  add(paragraph(glyphs(clean(profile.headline), "F2"), { size, leading, center: true }), "header");
  const contact = [];
  for (const item of profile.contact) {
    if (!clean(item)) continue;
    if (contact.length) contact.push(...glyphs(" | "));
    contact.push(...glyphs(clean(item), "F1", uri(profile.contactLinks[item])));
  }
  add(paragraph(contact, { size: 10, leading: 12, center: true }), "header");
  if (clean(profile.summary)) {
    heading(profile.summaryLabel, "header");
    add(paragraph(glyphs(clean(profile.summary)), config), "header", 2);
  }
  for (const section of profile.sections) {
    if (!section.entries.length) continue;
    heading(section.title, section.id);
    section.entries.forEach((entry, index) => {
      const rows = joinParts(glyphs(clean(entry.title), "F2", uri(entry.href)), glyphs(clean(entry.date), "F3"), config);
      // A category label sits in the same block as its first entry, so it never ends a page alone.
      if (entry.groupStart) {
        const label = paragraph(glyphs(clean(entry.groupStart), "F3"), { size, leading, color: NAVY });
        if (label.length) label.at(-1).height += 1.5;
        rows.unshift(...label);
      }
      if (entry.subtitle) rows.push(...paragraph(glyphs(clean(entry.subtitle), "F3"), config));
      for (const detail of entry.details) rows.push(...paragraph(glyphs(clean(detail), "F1", uri(entry.detailHref)), config));
      for (const bullet of entry.bullets) {
        const content = segments({ ...bullet, text: clean(bullet.text) }).flatMap(part => glyphs(part.text, part.matched ? "F2" : "F1"));
        const bulletRows = paragraph(content, { size, leading, x: MARGIN_X + 12, width: TEXT_WIDTH - 12 });
        if (!bulletRows.length) continue;
        bulletRows[0].parts.unshift({ x: MARGIN_X + 2, glyphs: glyphs("•") });
        bulletRows.at(-1).height += 1;
        rows.push(...bulletRows);
      }
      add(rows, entry.id, section.id === "skills" ? 2 : entry.groupStart && index ? 8 : 4);
    });
  }
  return blocks;
}

function paginate(blocks) {
  const pages = [{ height: 0, rows: [] }];
  function newPage() {
    const page = { height: 0, rows: [] };
    pages.push(page);
    return page;
  }

  let page = pages[0];
  blocks.forEach((block, index) => {
    let groupHeight = block.height;
    for (let next = index + 1; blocks[next] && blocks[next - 1].keepNext; next += 1) {
      groupHeight += blocks[next].gap + blocks[next].height;
    }
    let gap = page.rows.length ? block.gap : 0;
    if (page.rows.length && page.height + gap + Math.min(CONTENT_HEIGHT, groupHeight) > CONTENT_HEIGHT) {
      page = newPage();
      gap = 0;
    }
    page.height += gap;
    for (const line of block.rows) {
      if (page.rows.length && page.height + line.height > CONTENT_HEIGHT) page = newPage();
      page.rows.push({ ...line, top: TOP_MARGIN + page.height });
      page.height += line.height;
    }
  });
  return pages;
}

export function layout(profile, maxPages = 2) {
  let result;
  for (const fontSize of [11, 10.5, 10]) {
    const pages = paginate(draftBlocks(profile, fontSize));
    result = { pages, fontSize, fits: pages.length <= maxPages };
    if (result.fits) break;
  }
  if (result.pages.length > 1) result.pages.forEach((page, index) => {
    const footer = clean(profile.name).slice(0, 56) + "    /    " + (index + 1) + " of " + result.pages.length;
    const items = glyphs(footer, "F3");
    page.rows.push({ ...row([{ x: PAGE_WIDTH - MARGIN_X - glyphWidth(items, 9), glyphs: items }], 9, 11, NAVY), top: PAGE_HEIGHT - 82 });
  });
  return result;
}

const number = (numeric) => Number(numeric.toFixed(3));
const hexByte = (value) => value.toString(16).padStart(2, "0").toUpperCase();
function utf16(value, bom = false) {
  let result = bom ? "FEFF" : "";
  for (let index = 0; index < value.length; index += 1) result += value.charCodeAt(index).toString(16).padStart(4, "0").toUpperCase();
  return result;
}

function toUnicode(mapping, name) {
  const rows = Object.entries(mapping);
  const blocks = [];
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    blocks.push(`${batch.length} beginbfchar\n${batch.map(([code, char]) => `<${hexByte(Number(code))}> <${utf16(char)}>`).join("\n")}\nendbfchar`);
  }
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    `/CMapName /${name} def`,
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<00> <FF>",
    "endcodespacerange",
    ...blocks,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end"
  ].join("\n");
}

function linkAnnotations(items, x, y, size) {
  const links = [];
  let start = 0;
  let left = x;
  for (let end = 1; end <= items.length; end += 1) {
    if (items[end]?.href === items[start].href) continue;
    const width = glyphWidth(items.slice(start, end), size);
    if (items[start].href) {
      const rect = [left, y - size * 0.22, left + width, y + size * 0.77].map(number).join(" ");
      const url = Array.from(asciiBytes.encode(items[start].href), hexByte).join("");
      links.push(`<< /Type /Annot /Subtype /Link /Rect [${rect}] /Border [0 0 0] /A << /S /URI /URI <${url}> >> >>`);
    }
    left += width;
    start = end;
  }
  return links;
}

function renderPage(page) {
  const instructions = [];
  const links = [];
  for (const line of page.rows) {
    const { size, color } = line;
    const y = number(PAGE_HEIGHT - line.top - size * 0.83);
    instructions.push(`${color} rg`);
    for (const part of line.parts) {
      instructions.push(`BT 1 0 0 1 ${number(part.x)} ${y} Tm`);
      let start = 0;
      for (let end = 1; end <= part.glyphs.length; end += 1) {
        const font = part.glyphs[start].font;
        if (part.glyphs[end]?.font === font) continue;
        const run = part.glyphs.slice(start, end).map((item) => hexByte(item.code)).join("");
        // Keep a word boundary even in parsers that ignore spacing between positioned text blocks.
        const text = end === part.glyphs.length ? `${run}20` : run;
        instructions.push(`/${font} ${size} Tf <${text}> Tj`);
        start = end;
      }
      instructions.push("ET");
      links.push(...linkAnnotations(part.glyphs, part.x, y, size));
    }
    if (line.rule) {
      const ruleY = number(PAGE_HEIGHT - line.top - line.height + 1.8);
      instructions.push(`${NAVY} RG 0.5 w ${MARGIN_X} ${ruleY} m ${PAGE_WIDTH - MARGIN_X} ${ruleY} l S`);
    }
  }
  return { content: instructions.join("\n"), links };
}


export function pdf(profile, maxPages = 2) {
  const { pages, fits } = layout(profile, maxPages);
  if (!fits) throw new Error("This CV exceeds the selected page limit.");
  const objects = [null];
  const addObject = (value = "") => objects.push(value) - 1;
  const addStream = (value) => addObject(`<< /Length ${value.length} >>\nstream\n${value}\nendstream`);
  const catalog = addObject();
  const pageTree = addObject();
  const unicode = addStream(toUnicode(WIN_ANSI, "FolioUnicode"));
  const symbolUnicode = addStream(toUnicode(SYMBOLS, "FolioSymbols"));
  const encoding = addObject("<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [129 /minus] >>");
  const fonts = ["Times-Roman", "Times-Bold", "Times-Italic"].map((font) => {
    return addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding ${encoding} 0 R /ToUnicode ${unicode} 0 R >>`);
  });
  fonts.push(addObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Symbol /ToUnicode ${symbolUnicode} 0 R >>`));
  const fontReferences = fonts.map((font, index) => `/F${index + 1} ${font} 0 R`).join(" ");

  const pageIds = pages.map(item => {
    const { content, links } = renderPage(item);
    const stream = addStream(content);
    const refs = links.map((link) => `${addObject(link)} 0 R`);
    const annotations = refs.length ? ` /Annots [${refs.join(" ")}]` : "";
    const page = addObject(`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << ${fontReferences} >> >> /Contents ${stream} 0 R${annotations} >>`);
    return page + ' 0 R';
  });
  objects[catalog] = `<< /Type /Catalog /Pages ${pageTree} 0 R /Lang (en-US) >>`;
  objects[pageTree] = `<< /Type /Pages /Kids [${pageIds.join(" ")}] /Count ${pages.length} >>`;
  const name = clean(profile.name);
  const info = addObject(`<< /Title <${utf16(`${name} - Academic CV`, true)}> /Author <${utf16(name, true)}> /Creator (Folio Academic CV) >>`);

  let document = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  for (let id = 1; id < objects.length; id += 1) {
    offsets.push(`${String(document.length).padStart(10, "0")} 00000 n \n`);
    document += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = document.length;
  document += `xref\n0 ${objects.length}\n${offsets.join("")}trailer\n<< /Size ${objects.length} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return asciiBytes.encode(document);
}
