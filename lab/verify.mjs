// Independent readback of the three fixed fixtures. No network or system fonts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument, version } from 'pdfjs-dist/legacy/build/pdf.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Usage: node lab/verify.mjs <outdir>');
const library = import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs');
const standardFontDataUrl = fileURLToPath(new URL('../../standard_fonts/', library));
const scale = 2;
const width = 432 * scale;
const height = 288 * scale;
const left = 32 * scale;
const top = height - (110 + 40) * scale;
const right = left + 170 * scale;
const bottom = top + 40 * scale;
const maskPixels = (right - left) * (bottom - top);

// Capture the three actual rendered pages for the README when requested.
const preview = process.argv[3];
let strip;
async function inspect(name, index) {
  const bytes = readFileSync(join(dir, name));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const job = getDocument({
    data: new Uint8Array(bytes),
    standardFontDataUrl,
    useSystemFonts: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const doc = await job.promise;
    assert.equal(doc.numPages, 1, name);
    const page = await doc.getPage(1);
    const text = (await page.getTextContent()).items.map((item) => item.str).join(' ');
    const targetHits = text.match(/\bMATCH-8042\b/g)?.length ?? 0;
    const controlHits = text.match(/\bSAFE-117\b/g)?.length ?? 0;
    assert.equal(controlHits, 1, name + ' control count');
    assert.equal(targetHits, name === 'removed.pdf' ? 0 : 1, name + ' target count');

    const viewport = page.getViewport({ scale });
    assert.deepEqual([viewport.width, viewport.height], [width, height], name);
    const surface = doc.canvasFactory.create(width, height);
    try {
      await page.render({ canvasContext: surface.context, viewport }).promise;
      if (preview) {
        if (!strip) {
          strip = doc.canvasFactory.create(width * 3 + 32, height);
          strip.context.fillStyle = '#d6dfdc';
          strip.context.fillRect(0, 0, width * 3 + 32, height);
        }
        strip.context.drawImage(surface.canvas, index * (width + 16), 0);
      }
      const rgba = surface.context.getImageData(0, 0, width, height).data;
      let blackPixels = 0;
      let inkPixels = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const p = (y * width + x) * 4;
          const max = Math.max(rgba[p], rgba[p + 1], rgba[p + 2]);
          if (max === 0 && rgba[p + 3] === 255) blackPixels++;
          if (max < 128 && rgba[p + 3] === 255) inkPixels++;
        }
      }
      if (name === 'source.pdf') {
        assert.ok(inkPixels > 100 && inkPixels < maskPixels / 2, 'Expected visible source ink');
      } else {
        assert.equal(blackPixels, maskPixels, name + ' incomplete opaque black coverage');
      }
      return { summary: { name, sha256, targetHits, controlHits, blackPixels }, rgba };
    } finally {
      doc.canvasFactory.destroy(surface);
    }
  } finally {
    await job.destroy();
  }
}

const source = await inspect('source.pdf', 0);
const overlay = await inspect('overlay.pdf', 1);
const removed = await inspect('removed.pdf', 2);
let overlayRemovedPixelDifferences = 0;
let outsideMaskDifferences = 0;
for (let pixel = 0; pixel < width * height; pixel++) {
  const x = pixel % width;
  const y = Math.floor(pixel / width);
  const offset = pixel * 4;
  const same = (a, b) =>
    a[offset] === b[offset] &&
    a[offset + 1] === b[offset + 1] &&
    a[offset + 2] === b[offset + 2] &&
    a[offset + 3] === b[offset + 3];
  if (!same(overlay.rgba, removed.rgba)) overlayRemovedPixelDifferences++;
  if ((x < left || x >= right || y < top || y >= bottom) && !same(source.rgba, overlay.rgba)) {
    outsideMaskDifferences++;
  }
}
assert.equal(overlayRemovedPixelDifferences, 0, 'Masked pages differ');
assert.equal(outsideMaskDifferences, 0, 'Mask changed unrelated content');
if (preview) writeFileSync(preview, strip.canvas.toBuffer('image/png'));
const files = [source.summary, overlay.summary, removed.summary];
console.log(
  JSON.stringify(
    { pdfjs: version, scale, maskPixels, files, overlayRemovedPixelDifferences },
    null,
    2
  )
);
