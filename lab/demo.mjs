// One terminal-sized review. Only synthetic inputs and short public IDs.
import assert from 'node:assert/strict';
import { corpus } from './cases.mjs';
import { read, second, combine, cite, checkClaim, requestTag } from './host.mjs';
const inputs = corpus().filter((x) =>
  ['overlay', 'removed', 'title', 'two-lines', 'double-control'].includes(x.name)
);
const independent = second(inputs);
const claims = new Map();
console.log('File             Verdict              Rule                 Verified query');
for (const [i, item] of inputs.entries()) {
  const report = combine(await read(item), independent[i]);
  const claim = { ...report, request: requestTag(item), proof: cite(report.card) };
  await checkClaim(item, claim);
  claims.set(item.name, claim);
  console.log(
    item.name.padEnd(17) + report.state.padEnd(21) + report.card.padEnd(21) + claim.proof.receiptId
  );
}
const title = inputs.find((x) => x.name === 'title');
const validButWrong = { ...claims.get('title'), proof: claims.get('overlay').proof };
await assert.rejects(checkClaim(title, validButWrong), /wrong rule receipt/);
console.log('REFUSED   Valid overlay citation attached to a title observation');
const other = { ...inputs.find((x) => x.name === 'removed'), target: 'FIN-7788' };
await assert.rejects(checkClaim(other, claims.get('removed')), /different request/);
console.log('REFUSED   Same bytes and same verdict, different requested identifier');
const a = { ...inputs.find((x) => x.name === 'overlay'), control: '' };
const b = { ...a, target: 'SAFE-117' };
const observations = second([a, b]);
const report = combine(await read(a), observations[0]);
assert.deepEqual(report, combine(await read(b), observations[1]));
const positive = { ...report, request: requestTag(a), proof: cite(report.card) };
await checkClaim(a, positive);
await assert.rejects(checkClaim(b, positive), /different request/);
console.log('REFUSED   Both IDs on the same page, same positive report, different request');
console.log('No outcome authorizes release.');
