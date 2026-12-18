// Compressed ReportLab PDFs exercise the same CLI path with different page geometry.
// Only fictional samples. No output files or personal identifiers.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const python = process.env.PYTHON || 'python3';
const docs = JSON.parse(
  execFileSync(python, ['-I', '-B', 'lab/other_writer.py'], { encoding: 'utf8' })
);
assert.equal(docs.length, 14);
const dir = mkdtempSync(join(tmpdir(), 'independent PDFs '));
const codes = { FOUND: 2, NOT_FOUND_IN_SCOPE: 0, INCONCLUSIVE: 4, REVIEW: 3 };
try {
  for (const { name, bytes, target, control, expected } of docs) {
    const path = join(dir, 'synthetic.pdf');
    writeFileSync(path, Buffer.from(bytes, 'base64'));
    const child = spawnSync(process.execPath, ['inspect.mjs', path], {
      input: JSON.stringify({ target, control }),
      encoding: 'utf8',
      timeout: 45000,
    });
    assert.equal(child.status, codes[expected], name + ' ' + child.stderr);
    assert.equal(child.stderr, '');
    for (const privateValue of [target, control, path])
      assert(!child.stdout.includes(privateValue));
    const observed = JSON.parse(child.stdout);
    assert.equal(observed.state, expected, name);
    assert.equal(observed.second.engine, 'pypdf');
    assert.equal(observed.second.error, undefined);
    assert.equal(observed.proof.card, observed.card);
    console.log(name, observed.state, observed.card);
  }
  console.log('14/14 independent-writer CLI checks passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
