// Editable exports adapted from Folio.html. Each format reads the same selected CV entries.
import { segments } from './folio-text.mjs';

const cleanText = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
const joinLine = (parts) => parts.map(cleanText).filter(Boolean).join(" | ");

function documentRows(profile) {
  const rows = [];
  const add = (kind, value, { emphasis, right } = {}) => {
    const text = cleanText(value);
    if (text || right) rows.push({ kind, text, emphasis, right });
  };

  add("name", profile.name);
  add("headline", profile.headline);
  add("contact", joinLine(profile.contact));

  if (cleanText(profile.summary)) {
    add("heading", profile.summaryLabel);
    add("body", profile.summary);
  }
  for (const section of profile.sections) {
    if (!section.entries.length) continue;
    add("heading", section.title);
    for (const entry of section.entries) {
      if (entry.groupStart) add("subheading", entry.groupStart);
      add("entry", entry.title, { right: entry.date });
      add("meta", entry.subtitle);
      for (const detail of entry.details) add("body", detail);
      for (const bullet of entry.bullets) add("bullet", bullet.text, { emphasis: bullet.emphasis });
    }
  }
  return rows;
}

export function plainText(profile) {
  const lines = documentRows(profile).map(({ kind, text, right }, index) => {
    if (kind === "bullet") return `- ${text}`;
    if (kind === "heading" && index > 0) return `\n${text}`;
    if (right) return joinLine([text, right]);
    return text;
  });
  return `${lines.join("\n")}\n`;
}

const TEX_ESCAPE = {
  "\\": "\\textbackslash{}", "{": "\\{", "}": "\\}", "&": "\\&", "%": "\\%",
  "$": "\\$", "#": "\\#", "_": "\\_", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}",
  "|": "\\textbar{}", "<": "\\textless{}", ">": "\\textgreater{}", "±": "\\textpm{}",
  "−": "\\textminus{}", "\u00a0": " ", "\u2009": "\\thinspace{}", "\u202f": "\\thinspace{}",
};

function latexEscape(value) {
  return value.normalize("NFC").replace(/[\\{}&%$#_^~|<>±−\u00a0\u2009\u202f]/gu, (character) => TEX_ESCAPE[character]);
}

const LATEX_HEADER = String.raw`\documentclass[10pt,letterpaper]{article}
\usepackage{iftex}
\ifPDFTeX
  \usepackage[T1]{fontenc}
  \usepackage{lmodern}
  \input{glyphtounicode}
  \pdfgentounicode=1
  \ifdefined\pdfinterwordspaceon
    \pdfinterwordspaceon
  \fi
\else
  \usepackage{fontspec}
  \setsansfont{Latin Modern Sans}
\fi
\usepackage[margin=1in,includefoot]{geometry}
\usepackage{enumitem}
\usepackage{titlesec}

\setlength{\parindent}{0pt}
\setlength{\parskip}{0.2pt}
\setlength{\emergencystretch}{1em}
\linespread{0.96}
\titleformat{\section}{\fontsize{10.5}{11.6}\selectfont\bfseries}{}{0pt}{}[\titlerule]
\titlespacing*{\section}{0pt}{5pt}{2pt}
\setlist[itemize]{leftmargin=1.2em,topsep=1pt,itemsep=0.5pt,parsep=0pt,partopsep=0pt}
\newlength{\resumetitlewidth}
\newlength{\resumemetawidth}
\newcommand{\resumeentry}[2]{%
  \addvspace{1.7pt}%
  \settowidth{\resumetitlewidth}{\textbf{#1}}%
  \settowidth{\resumemetawidth}{\small\itshape #2}%
  \ifdim\dimexpr\resumetitlewidth+\resumemetawidth+1em\relax>\linewidth
    \textbf{#1}\par\nopagebreak[4]{\small\itshape #2\par}%
  \else
    \textbf{#1}\hfill\mbox{\small\itshape #2}\par
  \fi
  \nopagebreak[4]%
}
\pagestyle{plain}
\begin{document}
\fontsize{10.5}{12.5}\selectfont
\raggedright`;

function latexInline(row) {
  return segments(row).map(({ text, matched }) => {
    const escaped = latexEscape(text);
    return matched ? `\\textbf{${escaped}}` : escaped;
  }).join("");
}

export function latex(profile) {
  const lines = [LATEX_HEADER];
  let insideList = false;

  for (const row of documentRows(profile)) {
    if (row.kind === "bullet") {
      if (!insideList) lines.push("\\begin{itemize}");
      insideList = true;
      lines.push(`  \\item ${latexInline(row)}`);
      continue;
    }

    if (insideList) lines.push("\\end{itemize}");
    insideList = false;
    const escaped = latexEscape(row.text);
    switch (row.kind) {
      case "name": lines.push(`{\\centering\\fontsize{20}{22}\\selectfont\\bfseries ${escaped}\\par}`); break;
      case "headline": lines.push(`{\\centering\\normalsize\\bfseries ${escaped}\\par}`); break;
      case "contact": lines.push(`{\\centering\\small ${escaped}\\par}`); break;
      case "heading": lines.push(`\\section*{${escaped}}`); break;
      case "entry": {
        if (row.right) lines.push(`\\resumeentry{${escaped}}{${latexEscape(row.right)}}`);
        else lines.push(`\\addvspace{1.7pt}\\textbf{${escaped}}\\par\\nopagebreak[4]`);
        break;
      }
      case "meta": lines.push(`{\\small\\itshape ${escaped}}\\par\\nopagebreak[3]`); break;
      case "subheading": lines.push(`\\addvspace{4pt}{\\bfseries\\itshape ${escaped}}\\par\\nopagebreak[4]`); break;
      default: lines.push(`${latexInline(row)}\\par`);
    }
  }

  if (insideList) lines.push("\\end{itemize}");
  lines.push("\\end{document}", "");
  return lines.join("\n");
}

const XML_ESCAPE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const xmlEscape = (value) => value.replace(/[\ufffe\uffff]/g, "").replace(/[&<>"']/g, (character) => XML_ESCAPE[character]);
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const CONTENT_TYPES_NS = "http://schemas.openxmlformats.org/package/2006/content-types";
const RELATIONSHIP_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const OFFICE_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const WORD_STYLES = {
  name: ["Name", "Candidate name", 40, 0, 24, "<w:b/>", true],
  headline: ["Headline", "Professional headline", 21, 0, 20, "<w:b/>", true],
  contact: ["Contact", "Contact details", 18, 0, 0, "", true],
  heading: ["Heading1", "heading 1", 23, 106, 24, "<w:b/>", true],
  entry: ["Entry", "Role or qualification", 21, 44, 0, "<w:b/>", true],
  meta: ["EntryDetails", "Employer and dates", 18, 0, 18, "<w:i/>", true],
  subheading: ["Subheading", "Group heading", 20, 80, 10, "<w:b/><w:i/>", true],
  body: ["Normal", "Normal", 21, 0, 16, ""],
  bullet: ["ResumeBullet", "Resume bullet", 21, 0, 15, ""],
};
const WORD_PAGE_WIDTH = 12240;
const WORD_SIDE_MARGIN = 1440;
const WORD_VERTICAL_MARGIN = 1440;

function styleXML() {
  return Object.entries(WORD_STYLES).map(([kind, [id, name, size, before, after, emphasis, keepNext]]) => {
    const isNormal = kind === "body";
    const styleType = isNormal ? ' w:default="1"' : "";
    const baseStyle = isNormal ? "" : '<w:basedOn w:val="Normal"/>';
    const outlineLevel = kind === "heading" ? '<w:outlineLvl w:val="0"/>' : "";
    const sectionRule = kind === "heading" ? '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="000000"/></w:pBdr>' : "";
    const tab = kind === "entry" ? `<w:tabs><w:tab w:val="right" w:pos="${WORD_PAGE_WIDTH - 2 * WORD_SIDE_MARGIN}"/></w:tabs>` : "";
    const justification = ["name", "headline", "contact"].includes(kind) ? '<w:jc w:val="center"/>' : "";
    const lineSpacing = 240;
    return `<w:style w:type="paragraph" w:styleId="${id}"${styleType}><w:name w:val="${name}"/>${baseStyle}`
      + `<w:pPr>${keepNext ? "<w:keepNext/>" : ""}${sectionRule}${tab}<w:spacing w:before="${before}" w:after="${after}" w:line="${lineSpacing}" w:lineRule="auto"/>${justification}${outlineLevel}</w:pPr>`
      + `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>${emphasis}<w:sz w:val="${size}"/></w:rPr></w:style>`;
  }).join("");
}

function wordParagraph(row) {
  const numbering = row.kind === "bullet" ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : "";
  const style = WORD_STYLES[row.kind][0];
  const runs = segments(row).map(({ text, matched }) => (
    `<w:r>${matched ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`
  )).join("");
  const right = row.right
    ? `<w:r><w:tab/></w:r><w:r><w:rPr><w:b w:val="0"/><w:i/><w:sz w:val="18"/></w:rPr><w:t>${xmlEscape(row.right)}</w:t></w:r>`
    : "";
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/>${numbering}</w:pPr>${runs}${right}</w:p>`;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let checksum = index;
  for (let bit = 0; bit < 8; bit += 1) {
    checksum = (checksum >>> 1) ^ ((checksum & 1) ? 0xedb88320 : 0);
  }
  return checksum;
});

function crc32(bytes) {
  let checksum = 0xffffffff;
  for (const byte of bytes) checksum = CRC_TABLE[(checksum ^ byte) & 0xff] ^ (checksum >>> 8);
  return (checksum ^ 0xffffffff) >>> 0;
}

// A DOCX package is a ZIP of XML parts. Store entries without compression so the export works offline.
function zipXML(xmlFiles) {
  const encoder = new TextEncoder();
  const entries = Object.entries(xmlFiles).map(([name, source]) => ({
    name: encoder.encode(name),
    data: encoder.encode(source),
  }));
  const fileBytes = entries.reduce((length, entry) => length + 30 + entry.name.length + entry.data.length, 0);
  const directoryBytes = entries.reduce((length, entry) => length + 46 + entry.name.length, 0);
  const bytes = new Uint8Array(fileBytes + directoryBytes + 22);
  const view = new DataView(bytes.buffer);
  let offset = 0;
  let directoryOffset = fileBytes;
  const u16 = (position, value) => view.setUint16(position, value, true);
  const u32 = (position, value) => view.setUint32(position, value, true);

  for (const { name, data } of entries) {
    const checksum = crc32(data);
    // The local file header precedes the actual XML bytes.
    u32(offset, 0x04034b50);
    u16(offset + 4, 20);
    u16(offset + 12, 33);
    u32(offset + 14, checksum);
    u32(offset + 18, data.length);
    u32(offset + 22, data.length);
    u16(offset + 26, name.length);
    bytes.set(name, offset + 30);
    bytes.set(data, offset + 30 + name.length);

    // The central directory duplicates metadata and points back to each local header.
    u32(directoryOffset, 0x02014b50);
    u16(directoryOffset + 4, 20);
    u16(directoryOffset + 6, 20);
    u16(directoryOffset + 14, 33);
    u32(directoryOffset + 16, checksum);
    u32(directoryOffset + 20, data.length);
    u32(directoryOffset + 24, data.length);
    u16(directoryOffset + 28, name.length);
    u32(directoryOffset + 42, offset);
    bytes.set(name, directoryOffset + 46);

    offset += 30 + name.length + data.length;
    directoryOffset += 46 + name.length;
  }

  u32(directoryOffset, 0x06054b50);
  u16(directoryOffset + 8, entries.length);
  u16(directoryOffset + 10, entries.length);
  u32(directoryOffset + 12, directoryBytes);
  u32(directoryOffset + 16, fileBytes);
  return bytes;
}

export function docx(profile) {
  const paragraphs = documentRows(profile).map((row) => wordParagraph(row)).join("");
  const contentOverrides = [
    ["document", "document.main"], ["styles", "styles"], ["numbering", "numbering"],
  ].map(([part, contentType]) => `<Override PartName="/word/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${contentType}+xml"/>`).join("");
  return zipXML({
    "[Content_Types].xml": `${XML_HEADER}<Types xmlns="${CONTENT_TYPES_NS}">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>' + contentOverrides + "</Types>",
    "_rels/.rels": `${XML_HEADER}<Relationships xmlns="${RELATIONSHIP_NS}">`
      + `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIP}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${XML_HEADER}<Relationships xmlns="${RELATIONSHIP_NS}">`
      + `<Relationship Id="rId1" Type="${OFFICE_RELATIONSHIP}/styles" Target="styles.xml"/>`
      + `<Relationship Id="rId2" Type="${OFFICE_RELATIONSHIP}/numbering" Target="numbering.xml"/></Relationships>`,
    "word/document.xml": `${XML_HEADER}<w:document xmlns:w="${WORD_NS}"><w:body>${paragraphs}<w:sectPr>`
      + `<w:pgSz w:w="${WORD_PAGE_WIDTH}" w:h="15840"/><w:pgMar w:top="${WORD_VERTICAL_MARGIN}" w:right="${WORD_SIDE_MARGIN}" w:bottom="${WORD_VERTICAL_MARGIN}" w:left="${WORD_SIDE_MARGIN}" w:header="400" w:footer="400" w:gutter="0"/>`
      + "</w:sectPr></w:body></w:document>",
    "word/styles.xml": `${XML_HEADER}<w:styles xmlns:w="${WORD_NS}">${styleXML()}</w:styles>`,
    "word/numbering.xml": `${XML_HEADER}<w:numbering xmlns:w="${WORD_NS}">`
      + '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/>'
      + '<w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="225"/>'
      + '</w:tabs><w:ind w:left="225" w:hanging="225"/></w:pPr></w:lvl></w:abstractNum>'
      + '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>',
  });
}

