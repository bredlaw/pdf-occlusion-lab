// Three synthetic controls. This writer does not read or redact arbitrary PDFs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { fileURLToPath } from 'node:url';
export { content, pdf };

const ink = '0.08 0.15 0.14';
const green = '0.00 0.40 0.31';
const muted = '0.27 0.34 0.32';
const line = '0.80 0.85 0.83';

function label(x, y, size, color, text) {
  return `${color} rg BT /F1 ${size} Tf ${x} ${y} Td (${text}) Tj ET`;
}

function content(name) {
  // All coordinates are PDF points, measured from the bottom left.
  return (
    [
      `${green} rg 32 249 10 10 re f`,
      label(50, 250, 10, green, 'PDF   /   TEXT LAYER'),
      label(300, 250, 10, muted, 'SYNTHETIC SAMPLE'),
      `${line} rg 32 232 368 1 re f`,
      label(32, 195, 24, ink, 'Can you still find the ID?'),
      label(32, 161, 10, green, 'TARGET ID'),
      label(236, 161, 10, green, 'CONTROL ID'),
      label(236, 122, 22, ink, 'SAFE-117'),
      `${line} rg 32 92 368 1 re f`,
      label(32, 65, 13, ink, 'Search the text layer after reopening this file.'),
      label(32, 44, 11, muted, 'The control ID should appear exactly once in every copy.'),
      ...(name === 'removed' ? [] : [label(40, 122, 22, ink, 'MATCH-8042')]),
      ...(name === 'source' ? [] : ['0 g 32 110 170 40 re f']),
    ].join('\n') + '\n'
  );
}

function pdf(stream) {
  // ASCII-only objects, no metadata or timestamps. Offsets are byte counts.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 432 288] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  let bytes = '%PDF-1.4\n';
  let table = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, i) => {
    table += String(Buffer.byteLength(bytes)).padStart(10, '0') + ' 00000 n \n';
    bytes += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const offset = Buffer.byteLength(bytes);
  bytes +=
    table + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
  return Buffer.from(bytes);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) throw new Error('Usage: node lab/generate.mjs <outdir>');
  mkdirSync(dir, { recursive: true });
  for (const name of ['source', 'overlay', 'removed']) {
    writeFileSync(join(dir, name + '.pdf'), pdf(content(name)));
  }
}
