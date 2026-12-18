import { readFileSync, statSync } from 'node:fs';
import { read, second, combine, cite } from './lab/host.mjs';
import { validate, MAX_BYTES } from './lab/decision.mjs';
import { createInterface } from 'node:readline/promises';
try {
  if (
    process.argv.length !== 3 ||
    !statSync(process.argv[2]).isFile() ||
    statSync(process.argv[2]).size > MAX_BYTES
  )
    throw Error('Use node inspect.mjs <pdf> with a regular file up to 12 MiB.');
  let request;
  if (process.stdin.isTTY) {
    const io = createInterface({ input: process.stdin, output: process.stderr });
    try {
      request = {
        target: await io.question('Target ID (visible in terminal): '),
        control: await io.question('Control ID (optional): '),
      };
    } finally {
      io.close();
    }
  } else {
    request = JSON.parse(readFileSync(0, 'utf8'));
  }
  const { target, control = '' } = request;
  validate(target, control);
  const input = { bytes: readFileSync(process.argv[2]), target, control };
  const first = await read(input);
  let b;
  try {
    b = second([input])[0];
  } catch {
    b = { error: 'UNAVAILABLE' };
  }
  const result = combine(first, b);
  console.log(JSON.stringify({ ...result, proof: cite(result.card) }, null, 2));
  process.exitCode = { FOUND: 2, REVIEW: 3, INCONCLUSIVE: 4, NOT_FOUND_IN_SCOPE: 0 }[result.state];
} catch {
  console.error(
    'Unable to check this input or its receipt. Check the path, size, target, control, installed dependencies and pack.'
  );
  process.exitCode = 1;
}
