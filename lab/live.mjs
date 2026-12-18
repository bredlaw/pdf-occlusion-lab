import { execFileSync } from 'node:child_process';
for (const args of [
  ['lab/freeze.mjs'],
  ['--test', 'lab/cases.test.mjs', 'lab/raster.test.mjs'],
  ['prove.mjs'],
  ['workflow/replay.mjs'],
  ['lab/search.mjs'],
])
  execFileSync(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, LIVE_SECOND: '1' },
  });
