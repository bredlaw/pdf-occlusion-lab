import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { fileURLToPath } from 'node:url';
import { corpus } from './cases.mjs';
import { digest } from './host.mjs';
import { readFileSync } from 'node:fs';
test('offline desk builds from tracked templates without a previous generated file', async () => {
  const { source } = await import('./desk.mjs');
  assert.match(source, /id="form"/);
  assert.match(source, /connect-src 'none'/);
  assert.doesNotMatch(source, /\/\*(?:ASSETS|DECISION)\*\//);
  const ignore = readFileSync('.gitignore', 'utf8').split(/\r?\n/);
  assert(!ignore.includes('desk.html'), 'a bare desk.html excludes the source template in lab/');
  assert(ignore.includes('/desk.html'));
});
const font = fileURLToPath(
  new URL('../../standard_fonts/', import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'))
);
test('five different files have the same 497664 RGBA pixels and four possible decisions', async () => {
  const set = corpus().filter((x) =>
    ['overlay', 'removed', 'title', 'two-lines', 'double-control'].includes(x.name)
  );
  assert.equal(set.length, 5);
  assert.equal(new Set(set.map((c) => c.expected)).size, 4);
  const fingerprints = [];
  for (const c of set) {
    const task = getDocument({
      data: Uint8Array.from(c.bytes),
      standardFontDataUrl: font,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
    });
    try {
      const doc = await task.promise,
        p = await doc.getPage(1),
        viewport = p.getViewport({ scale: 2 });
      const surface = doc.canvasFactory.create(viewport.width, viewport.height);
      try {
        await p.render({ canvasContext: surface.context, viewport }).promise;
        const pixels = surface.context.getImageData(0, 0, viewport.width, viewport.height).data;
        assert.equal(pixels.length, 864 * 576 * 4);
        fingerprints.push(digest(pixels));
      } finally {
        doc.canvasFactory.destroy(surface);
      }
    } finally {
      await task.destroy();
    }
  }
  assert.equal(new Set(fingerprints).size, 1, JSON.stringify(fingerprints));
  for (const name of ['overlay', 'removed'])
    assert.deepEqual(
      set.find((x) => x.name === name).bytes,
      readFileSync('samples/' + name + '.pdf')
    );
});
