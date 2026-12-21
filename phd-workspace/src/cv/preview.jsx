import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Minus, Plus } from 'lucide-react';
import { docx, latex, plainText } from './folio-exports.mjs';
import { pdf } from './folio-pdf.mjs';

const formats = {
  pdf: ['PDF', 'application/pdf', pdf],
  docx: ['Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx],
  tex: ['LaTeX', 'application/x-tex;charset=utf-8', latex],
  txt: ['Plain text', 'text/plain;charset=utf-8', plainText],
};

export function Exports({ result, row, pages, cycle }) {
  const [format, setFormat] = useState('pdf');
  const [error, setError] = useState('');
  const cv = result.document;
  const disabled = !cv.name.trim() || !result.included.size || (format === 'pdf' && !result.preview?.fits);
  function download() {
    const [, mime, generate] = formats[format];
    try {
      const file = new Blob([generate(cv, pages)], { type: mime });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      const slug = [cv.name, 'CV', row.program.id, row.faculty?.name, cycle].filter(Boolean).join('-').replace(/[^\p{L}\p{N}-]+/gu, '-');
      link.download = (row.program.id === 'msu-cmse' ? cv.name.trim().split(/\s+/).at(-1) + '_CV' : slug) + '.' + format;
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      setError('');
    } catch (err) { setError(err.message); }
  }
  return <div className="cv-export">
    <div><select value={format} onChange={e => { setFormat(e.target.value); setError(''); }} aria-label="Export format">
      {Object.entries(formats).map(([ext, [label]]) => <option key={ext} value={ext}>{label}</option>)}
    </select><button className="btn primary" onClick={download} disabled={disabled}><Download size={16} /> Download {formats[format][0]}</button></div>
    {format !== 'pdf' && <small>Editable files can reflow. Check pagination before uploading.</small>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

// Draw the actual PDF rows. Each run has its measured width even if the browser
// substitutes a different serif font. Selecting text opens its source entry.
function TextLine({ line, edit }) {
  const color = line.color === '0 0 0' ? '#151720' : '#15303f';
  return <g onClick={() => line.id && edit(line.id)} className={line.id ? 'cv-line' : ''}>
    {line.id && <rect x="65" y={line.top - 1} width="482" height={line.height + 1} fill="transparent" />}
    {line.parts.map((part, i) => {
      const runs = [];
      for (const item of part.glyphs) {
        if (runs.at(-1)?.font !== item.font) runs.push({ font: item.font, text: '', width: 0 });
        const run = runs.at(-1);
        run.text += item.char;
        run.width += item.width * line.size / 1000;
      }
      let x = part.x;
      return runs.map(({ font, text, width }, j) => {
        const start = x;
        x += width;
        return <text key={i + '-' + j} x={start} y={line.top + line.size * 0.83} textLength={width}
          lengthAdjust="spacingAndGlyphs" fill={color} fontFamily="Times New Roman, Times, serif"
          fontSize={line.size} fontWeight={font === 'F2' ? 700 : 400} fontStyle={font === 'F3' ? 'italic' : undefined}
          xmlSpace="preserve">{text}</text>;
      });
    })}
    {line.rule && <path d={'M72 ' + (line.top + line.height - 1.8) + ' h468'} stroke={color} strokeWidth=".5" />}
  </g>;
}

export function Preview({ result, pages, edit, page, setPage }) {
  const [zoom, setZoom] = useState(100);
  const { preview, error, included } = result;
  const count = preview?.pages.length ?? 0;
  const current = Math.min(page, count - 1);
  return <section className="cv-preview" aria-label="CV preview">
    <div className="cv-toolbar">
      <span><strong>PDF preview</strong>{preview && <small>Letter · {preview.fontSize} pt</small>}</span>
      {count > 0 && <div className="cv-page-nav">
        <button disabled={!current} onClick={() => setPage(current - 1)} aria-label="Previous CV page"><ChevronLeft size={16} /></button>
        <span aria-live="polite">{current + 1} / {count}</span>
        <button disabled={current >= count - 1} onClick={() => setPage(current + 1)} aria-label="Next CV page"><ChevronRight size={16} /></button>
      </div>}
      <div className="cv-page-nav">
        <button disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)} aria-label="Zoom out"><Minus size={14} /></button>
        <button onClick={() => setZoom(100)} title="Fit width">{zoom}%</button>
        <button disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)} aria-label="Zoom in"><Plus size={14} /></button>
      </div>
    </div>
    {error ? <p className="alert" role="alert">{error} Edit that character or use an editable export.</p>
      : !included.size || !result.document.name.trim() ? <p className="alert">Add your name and at least one entry.</p>
      : !preview.fits && <p className="alert" role="alert">Your pinned entries need {count} pages. Shorten an edit, unpin an entry or change the {pages}-page target to enable PDF export.</p>}
    {preview && <div className="cv-canvas">
      <svg role="img" aria-label={'Academic CV, page ' + (current + 1) + ' of ' + count} style={{ width: zoom + '%' }} viewBox="0 0 612 792">
        {preview.pages[current].rows.map((line, i) => <TextLine key={i} line={line} edit={edit} />)}
      </svg>
    </div>}
    <p className="cv-caption">Select a line to edit it. Only the paper goes into your file.</p>
  </section>;
}
