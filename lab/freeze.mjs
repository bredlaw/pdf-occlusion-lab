import { readFileSync, writeFileSync } from 'node:fs';
import { corpus } from './cases.mjs';
import { read, second, combine } from './host.mjs';
import assert from 'node:assert/strict';
const inputs = corpus(),
  independent = second(inputs);
const records = [];
for (const [i, input] of inputs.entries()) {
  const a = await read(input);
  const b = independent[i];
  assert.equal(b.version, '6.21.4', 'Use requirements.txt for the oracle');
  assert.equal(Boolean(b.error), input.name === 'broken-file', input.name);
  assert.equal(a.state, input.expected, input.name);
  const result = combine(a, b);
  assert.equal(result.state, input.expected, input.name);
  records.push({
    name: input.name,
    expected: input.expected,
    primary: a,
    independent: b,
    decision: result.state,
    warnings: result.warnings,
  });
}
const bytes = JSON.stringify(records, null, 2) + '\n';
if (process.argv.includes('--capture')) writeFileSync('evidence/cases.json', bytes);
else assert.equal(readFileSync('evidence/cases.json', 'utf8'), bytes);
console.log(
  'Cross-check:',
  records.length,
  'cases, disagreements:',
  records.filter((x) => x.warnings.includes('READERS_DIFFER')).map((x) => x.name)
);
