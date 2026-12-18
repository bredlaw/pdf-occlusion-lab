import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { corpus, withTitle } from './cases.mjs';
import { read, second, combine, checkClaim, cite, digest, cards, requestTag } from './host.mjs';
import { validate, inspect, MAX_BYTES, observe } from './decision.mjs';
const cases = corpus();
const records = JSON.parse(readFileSync('evidence/cases.json'));
test('every document and query pair is distinct, with a deliberate same-file Chinese control', () => {
  assert.equal(new Set(cases.map((x) => digest(x.bytes) + ':' + x.target)).size, cases.length);
  assert.equal(new Set(cases.map((x) => digest(x.bytes))).size, 42);
  const ids = cases.filter((x) => x.name.endsWith('chinese-title'));
  assert.equal(ids.length, 2);
  assert.equal(digest(ids[0].bytes), digest(ids[1].bytes));
  assert.notEqual(ids[0].expected, ids[1].expected);
  assert.deepEqual(
    cases.map((x) => x.name),
    records.map((x) => x.name)
  );
});
for (const [i, input] of cases.entries())
  test(input.name, async () => {
    const a = await read(input),
      row = records[i];
    assert.equal(a.state, input.expected);
    assert.deepEqual(a, row.primary);
    assert.equal(row.expected, input.expected);
    const both = combine(a, row.independent);
    assert.equal(both.state, input.expected);
    assert.equal(both.state, row.decision);
    assert.deepEqual(both.warnings, row.warnings);
    assert.ok(Object.hasOwn(cards, both.card));
    assert(!JSON.stringify(both).includes(input.target));
  });
test('refuse empty, duplicate and overlong queries', () => {
  for (const pair of [[''], ['x', 'X'], ['a'.repeat(97)], ['a\nb'], [' x']])
    assert.throws(() => validate(...pair));
});
for (const [target, text, want] of [
  ['合同编号', '请查看合同编号信息', 'REVIEW'],
  ['INV-3917', '编号INV-3917待审', 'REVIEW'],
  ['INV-3917', '编号INV-39170', 'NOT_FOUND_IN_SCOPE'],
  ['INV-3917', 'xINV-3917', 'NOT_FOUND_IN_SCOPE'],
])
  test('check identifier boundaries in ' + text, () => {
    const obs = observe(target);
    obs.field(text, 'info');
    assert.equal(obs.finish(1).state, want);
  });
for (const [query, title, want] of [
  ['合同编号', '请查合同 编号', 'REVIEW'],
  ['合同编号', '合同 编号信息', 'REVIEW'],
  ['合同编号', '合同\u200b编号', 'REVIEW'],
  ['INV-3917', '编号INV- 3917待审', 'REVIEW'],
  ['INV-3917', '编号ＩＮＶ- 3917待审', 'REVIEW'],
  ['INV-3917', '合同INV-3 917号', 'REVIEW'],
  ['INV-3917', '编号INV- 39170', 'NOT_FOUND_IN_SCOPE'],
  ['INV-3917', 'AIV- 3917待审', 'NOT_FOUND_IN_SCOPE'],
  ['INV-3917', 'XINV- 3917待审', 'NOT_FOUND_IN_SCOPE'],
  ['INV-3917', '编号INV- 3917X', 'NOT_FOUND_IN_SCOPE'],
  ['INV-3917', '请查INV- 3918编号', 'NOT_FOUND_IN_SCOPE'],
])
  test('combined character and spacing boundaries in a UTF-16 PDF title: ' + title, async () => {
    const input = { bytes: withTitle(title), target: query, control: 'SAFE-117' };
    const report = await read(input);
    assert.equal(report.state, want);
    if (want === 'REVIEW')
      assert.deepEqual(report.signals, [{ channel: 'info', page: null, kind: 'variant' }]);
    if (process.env.LIVE_SECOND === '1') {
      const cross = second([input])[0];
      assert.equal(cross.error, undefined);
      assert.equal(combine(report, cross).state, want);
    }
  });
test('file and page limits stop processing', async () => {
  for (const bytes of [new Uint8Array(), new Uint8Array(MAX_BYTES + 1)]) {
    assert.equal((await inspect(bytes, 'id', '', null)).state, 'INCONCLUSIVE');
  }
  let stopped = false;
  const fake = {
    getDocument: () => ({
      promise: Promise.resolve({ numPages: 61 }),
      destroy: async () => {
        stopped = true;
      },
    }),
  };
  assert.deepEqual((await inspect(new Uint8Array(10), 'id', '', fake)).warnings, ['PAGE_LIMIT']);
  assert(stopped);
});
test('missing independent parser cannot produce a negative clearance', () => {
  const item = records.find((x) => x.name === 'removed');
  assert.equal(combine(item.primary, { error: 'UNAVAILABLE' }).state, 'INCONCLUSIVE');
  assert.equal(combine(item.primary, { ...item.independent, channels: ['page'] }).state, 'REVIEW');
});
test('literal matches survive control and reader failures', () => {
  const item = records.find((x) => x.name === 'positive-no-control');
  const a = combine(item.primary, { error: 'UNAVAILABLE' });
  assert.equal(a.state, 'FOUND');
  assert.deepEqual(a.warnings, ['CONTROL_ABSENT', 'SECOND_READER_FAILED']);
});
test('regular expression symbols in target are literal', async () => {
  const x = cases.find((x) => x.name === 'dotted');
  assert.equal((await read({ ...x, target: 'MATCH.8042' })).state, 'FOUND');
  assert.equal((await read({ ...cases[1], target: 'MATCH.8042' })).state, 'NOT_FOUND_IN_SCOPE');
});
test('all six saved citations verify and resolve to distinct objects', () => {
  assert.equal(new Set(Object.keys(cards).map((k) => cite(k).objectId)).size, 6);
});
if (process.env.LIVE_SECOND === '1') {
  const title = cases.find((x) => x.name === 'title'),
    row = records.find((x) => x.name === 'title');
  const claim = {
    ...combine(row.primary, row.independent),
    request: requestTag(title),
    proof: cite('catalog'),
  };
  const missing = cases.find((x) => x.name === 'removed');
  const missRecord = records.find((x) => x.name === 'removed');
  const negative = {
    ...combine(missRecord.primary, missRecord.independent),
    request: requestTag(missing),
    proof: cite('limits'),
  };
  test('fresh request with a different target and identical negative measurement cannot borrow proof', async () => {
    const other = { ...missing, target: 'FIN-7788' };
    assert.deepEqual(await read(other), missRecord.primary);
    await assert.rejects(checkClaim(other, negative), /different request/);
  });
  test('two literal hits on the same page cannot share a measurement claim', async () => {
    const left = { ...cases.find((x) => x.name === 'overlay'), control: '' };
    const right = { ...left, target: 'SAFE-117' };
    const independent = second([left, right]);
    const original = combine(await read(left), independent[0]);
    assert.equal(original.state, 'FOUND');
    assert.deepEqual(original, combine(await read(right), independent[1]));
    const proposal = { ...original, proof: cite('twins'), request: requestTag(left) };
    await checkClaim(left, proposal);
    await assert.rejects(checkClaim(right, proposal), /different request/);
  });
  test('two working controls with the same count are different requests', async () => {
    const left = { ...cases.find((x) => x.name === 'overlay'), target: 'ABSENT-ID' };
    const right = { ...left, control: 'MATCH-8042' };
    const independent = second([left, right]);
    const original = combine(await read(left), independent[0]);
    assert.equal(original.state, 'NOT_FOUND_IN_SCOPE');
    assert.equal(original.controls, 1);
    assert.deepEqual(original, combine(await read(right), independent[1]));
    await assert.rejects(
      checkClaim(right, { ...original, proof: cite('limits'), request: requestTag(left) }),
      /different request/
    );
  });
  test('replaying the exact private input is accepted in this session', async () => {
    await checkClaim({ ...missing, bytes: Buffer.from(missing.bytes) }, negative);
  });
  for (const [label, modify] of [
    ['incorrect page total', { pages: 99 }],
    ['substituted card field', { card: 'catalog' }],
    ['wrong reader transcript', { second: { channels: ['page'] } }],
    ['missing control count', { controls: null }],
    ['different request tag', { request: 'stale' }],
    ['invented clearance field', { safeToRelease: true }],
  ])
    test('refuse ' + label, async () =>
      assert.rejects(
        checkClaim(missing, { ...negative, ...modify }),
        /different measurement details|different request/
      )
    );
  test('refuse a search ranking in place of a document proof', async () => {
    const raw = JSON.parse(readFileSync('evidence/retrieval.json', 'utf8')).sets.holdout.answers;
    for (const row of raw.filter((x) => x.expected === 'none' && x.ranked.length)) {
      await assert.rejects(checkClaim(missing, { ...negative, proof: row }), /wrong rule receipt/);
    }
  });
  test('correct title observation and verified guide agree', async () => {
    await checkClaim(title, claim);
  });
  for (const [name, source, changes, pattern] of [
    ['valid proof from another rule', title, { proof: cite('twins') }, /wrong rule receipt/],
    ['file substitution', cases[2], {}, /wrong document/],
    ['target substitution', { ...title, target: 'OTHER-4242' }, {}, /wrong verdict/],
    ['fabricated clearance', title, { state: 'NOT_FOUND_IN_SCOPE' }, /wrong verdict/],
    ['channel substitution', title, { signals: [] }, /wrong location/],
    [
      'wrong receipt id',
      title,
      { proof: { ...claim.proof, receiptId: 'wrong' } },
      /wrong rule receipt/,
    ],
    ['invented warning', title, { warnings: ['CONTROL_REPEATED'] }, /wrong warnings/],
  ])
    test('refuse ' + name, async () =>
      assert.rejects(checkClaim(source, { ...claim, ...changes }), pattern)
    );
}
