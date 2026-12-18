// Build a single, fully local file. The npm-pinned PDF.js bundles retain their license headers.
import { readFileSync, writeFileSync } from 'node:fs';
import { corpus } from './cases.mjs';
import { fileURLToPath } from 'node:url';
const read = (p) => readFileSync(p, 'utf8');
const encode = (p) => readFileSync(p).toString('base64');
const cards = JSON.parse(read('evidence/cards.json'));
const names = ['overlay', 'removed', 'title', 'two-lines', 'double-control'];
const records = JSON.parse(read('evidence/cases.json'));
const samples = names.map((name) => ({
  name,
  bytes: corpus()
    .find((x) => x.name === name)
    .bytes.toString('base64'),
  secondary: records.find((x) => x.name === name).independent,
}));
const assets = {
  cards,
  samples,
  guides: Object.fromEntries(Object.keys(cards).map((k) => [k, read('guides/' + k + '.md')])),
  library: encode('node_modules/pdfjs-dist/build/pdf.min.mjs'),
  worker: encode('node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
  preview: encode('samples/strip.png'),
};
export const source = read('lab/desk.html')
  .replace('/*DECISION*/', () => read('lab/decision.mjs'))
  .replace('/*ASSETS*/', () => JSON.stringify(assets).replaceAll('<', '\\u003c'));
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync('desk.html', source);
  console.log('Open desk.html locally in a modern browser. No server is needed.');
}
