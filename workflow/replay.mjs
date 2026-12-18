import { readFileSync, writeFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { read, second, combine, cite, requestTag, checkClaim, digest } from '../lab/host.mjs';
import assert from 'node:assert/strict';
const capture = process.argv.includes('--capture');
const names = ['painted', 'stale-title', 'reissued'];
const inputs = names.map((n) => ({
  target: 'JOB-4092',
  control: 'Q-7315',
  bytes: readFileSync('workflow/' + n + '.pdf'),
}));
const independent = second(inputs);
const renders = [],
  report = [];
for (const [i, input] of inputs.entries()) {
  const task = getDocument({
    data: Uint8Array.from(input.bytes),
    useSystemFonts: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const surface = doc.canvasFactory.create(viewport.width, viewport.height);
    try {
      await page.render({ canvasContext: surface.context, viewport }).promise;
      const data = surface.context.getImageData(0, 0, viewport.width, viewport.height).data;
      assert.equal(data.length, 864 * 648 * 4);
      // The entire 152 by 34 point mask must land inside the job field.
      for (let y = 256; y < 324; y++)
        for (let x = 60; x < 364; x++) {
          const at = 4 * (y * 864 + x);
          assert.equal(data[at] + data[at + 1] + data[at + 2], 0);
          assert.equal(data[at + 3], 255);
        }
      renders.push(digest(data));
      if (i === 0 && capture)
        writeFileSync('workflow/preview.png', surface.canvas.toBuffer('image/png'));
    } finally {
      doc.canvasFactory.destroy(surface);
    }
  } finally {
    await task.destroy();
  }
  const observed = combine(await read(input), independent[i]);
  const proof = cite(observed.card);
  assert.equal(observed.controls, 1);
  assert.deepEqual(observed.warnings, []);
  assert.equal(observed.state, i < 2 ? 'FOUND' : 'NOT_FOUND_IN_SCOPE');
  assert.equal(proof.card, ['twins', 'catalog', 'limits'][i]);
  assert.deepEqual(independent[i].channels, [['page'], ['info'], []][i]);
  const claim = { ...observed, proof, request: requestTag(input) };
  await checkClaim(input, claim);
  if (i === 1)
    await assert.rejects(
      checkClaim(input, { ...claim, proof: report[0].proof }),
      /wrong rule receipt/
    );
  report.push({ file: names[i] + '.pdf', ...observed, proof });
  console.log(
    names[i],
    observed.state,
    independent[i].channels.join(', ') || 'no literal hit',
    proof.card
  );
}
assert.equal(new Set(renders).size, 1);
assert.equal(new Set(report.map((x) => x.sha256)).size, 3);
const record =
  JSON.stringify({ width: 864, height: 648, identicalRGBA: true, report }, null, 2) + '\n';
if (capture) writeFileSync('evidence/dispatch.json', record);
else assert.equal(readFileSync('evidence/dispatch.json', 'utf8'), record);
console.log('Three identical renders, three different rule citations. Wrong citation refused.');
