// SPDX-License-Identifier: Apache-2.0
// Make a host-local config without saving paths or query logs in the distributed pack.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv[2]) throw Error('Supply a new local directory for the config and audit trail.');
const dir = resolve(process.argv[2]);
const pack = fileURLToPath(new URL('pack/', import.meta.url));
const image = join(pack, 'skills.v5');
const { sha256, stateRoot } = JSON.parse(readFileSync(join(pack, 'pin.json'), 'utf8'));
assert.equal(createHash('sha256').update(readFileSync(image)).digest('hex'), sha256);
const config = {
  agentId: 'reader',
  auditDir: join(dir, 'audit'),
  mounts: [
    {
      id: 'skills',
      agents: ['reader'],
      principal: 'box:reader',
      path: image,
      sha256,
      stateRoot,
      policyPath: join(pack, 'policy.json'),
    },
  ],
};
mkdirSync(dir, { mode: 0o700 });
writeFileSync(join(dir, 'knolo-mcp.json'), JSON.stringify(config, null, 2) + '\n', {
  flag: 'wx',
  mode: 0o600,
});
