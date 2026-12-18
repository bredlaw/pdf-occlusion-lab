// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { inspect, MAX_BYTES } from './decision.mjs';
const path = (s) => fileURLToPath(new URL('../' + s, import.meta.url));
const font = fileURLToPath(
  new URL('../../standard_fonts/', import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'))
);
const parse = (p) => JSON.parse(readFileSync(path(p), 'utf8'));
export const cards = parse('evidence/cards.json');
const pin = parse('pack/pin.json');
export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export async function read({ bytes, target, control = '' }) {
  return {
    sha256: digest(bytes),
    engine: 'PDF.js ' + pdfjs.version,
    ...(await inspect(bytes, target, control, pdfjs, { standardFontDataUrl: font })),
  };
}
export function second(inputs) {
  if (inputs.some((i) => i.bytes.length > MAX_BYTES)) throw Error('Input too large');
  const data = inputs.map(({ bytes, target, control = '' }) => ({
    bytes: Buffer.from(bytes).toString('base64'),
    target,
    control,
  }));
  const result = JSON.parse(
    execFileSync(process.env.PYTHON || 'python3', ['-I', '-B', path('lab/second.py')], {
      input: JSON.stringify(data),
      timeout: 30000,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    })
  );
  assert.equal(result.length, inputs.length);
  return result;
}
export function combine(a, b) {
  const report = { ...a, warnings: [...a.warnings], second: b };
  const pageChannels = [
    ...new Set(
      a.signals
        .filter((s) => s.kind === 'literal' && ['page', 'info', 'comment'].includes(s.channel))
        .map((s) => s.channel)
    ),
  ].sort();
  if (b.error) report.warnings.push('SECOND_READER_FAILED');
  else if (
    a.pages !== b.pages ||
    a.controls !== b.controls ||
    JSON.stringify(pageChannels) !== JSON.stringify(b.channels)
  )
    report.warnings.push('READERS_DIFFER');
  if (report.warnings.length && a.state === 'NOT_FOUND_IN_SCOPE') {
    report.state = b.channels?.length ? 'REVIEW' : 'INCONCLUSIVE';
    report.card = 'limits';
  }
  return report;
}
export function cite(card) {
  if (!Object.hasOwn(cards, card)) throw Error('Unknown rule');
  const expected = cards[card];
  const rel = card === 'twins' ? 'evidence/receipt.json' : 'evidence/cards/' + card + '.json';
  assert.equal(expected.path, rel);
  const source = parse(rel).receipt;
  const cli = (op) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          path('node_modules/@knolo/cli/bin/knolo.mjs'),
          'receipt',
          op,
          path(rel),
          '--pack',
          path('pack/skills.v5'),
        ],
        { encoding: 'utf8', timeout: 20000 }
      )
    );
  const verification = cli('verify'),
    citation = cli('cite');
  assert.deepEqual(verification, expected.verify);
  assert.deepEqual(citation, expected.cite);
  assert.equal(verification.ok, true);
  assert.equal(verification.decision, 'allow');
  assert.equal(verification.redactedCaller, true);
  assert.equal(verification.stateRoot, pin.stateRoot);
  assert.equal(verification.byteSha256, pin.sha256);
  assert.equal(source.query, expected.query);
  assert.equal(source.returned[0].objectId, expected.objectId);
  return {
    card,
    receiptId: verification.receiptId,
    bundle: citation.bundleSha256,
    objectId: expected.objectId,
  };
}
// One in-process host session. Bind an opaque tag to both identifiers, even
// when two different requests produce exactly the same observation.
// A tag never leaves the session in CLI reports or the public evidence.
const sessionKey = randomBytes(32);
export function requestTag({ bytes, target, control = '' }) {
  return createHmac('sha256', sessionKey)
    .update(JSON.stringify(['pdf-observation-v1', digest(bytes), target, control]))
    .digest('hex');
}
// A claim is compared with a fresh observation of the host-supplied file and
// identifier. An evidence record is never accepted as a measurement.
export async function checkClaim(input, claim) {
  const observed = combine(await read(input), second([input])[0]);
  assert.equal(claim.sha256, observed.sha256, 'wrong document');
  assert.equal(claim.state, observed.state, 'wrong verdict');
  assert.deepEqual(claim.signals, observed.signals, 'wrong location');
  assert.deepEqual(claim.warnings, observed.warnings, 'wrong warnings');
  assert.equal(claim.request, requestTag(input), 'different request');
  const { request, proof: proposed, ...fields } = claim;
  assert.deepEqual(fields, observed, 'different measurement details');
  const proof = cite(observed.card);
  assert.deepEqual(proposed, proof, 'wrong rule receipt');
  return { observed, proof };
}
