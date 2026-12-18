// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const local = (...parts) => join(root, ...parts);
const capture = process.argv.includes('--capture');
const dir = realpathSync(mkdtempSync(join(tmpdir(), 'pdf-occlusion-')));
const temp = (...parts) => join(dir, ...parts);
const env = { HOME: dir, USERPROFILE: dir, PATH: process.env.PATH };
const exe = (pkg, bin) => local('node_modules', '@knolo', pkg, 'bin', bin + '.mjs');
const box = exe('box', 'knolo-box');
const cli = exe('cli', 'knolo');
const mcp = exe('mcp', 'knolo-mcp');
const built = temp('.knolo', 'box');
const config = join(built, 'knolo-mcp.json');
const image = temp('public', 'skills.v5');
const receipt = temp('receipt.json');
const json = (data) => JSON.stringify(data, null, 2) + '\n';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const queries = [
  ['twins', 'visual twins'],
  ['control', 'extraction control'],
  ['raster', 'raster coordinates'],
  ['limits', 'receipt boundaries'],
  ['fragments', 'fragment review'],
  ['catalog', 'catalog traces'],
];

function run(...args) {
  const res = spawnSync(process.execPath, args, {
    cwd: dir,
    env,
    timeout: 30000,
    encoding: 'utf8',
  });
  if (res.error) throw res.error;
  assert.equal(res.status, 0, res.stderr || res.stdout);
  return res.stdout.trim();
}

function build() {
  const cfg = temp('box.json');
  mkdirSync(temp('empty'));
  for (const [name] of queries) {
    const src = local('guides', name + '.md');
    assert(lstatSync(src).isFile());
    const target = temp('skills', name);
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'SKILL.md'), readFileSync(src, 'utf8').replaceAll('\r\n', '\n'));
  }
  run(
    box,
    'init',
    '--config',
    cfg,
    '--skills',
    temp('skills'),
    '--managed-skills',
    temp('empty'),
    '--agent',
    'reader'
  );
  run(box, 'build', '--config', cfg);
  const pins = read(join(built, 'pins.json'));
  assert.deepEqual(Object.keys(pins.scopes), ['skills']);
  assert.deepEqual(pins.skipped, []);
  run(box, 'export', '--config', cfg, '--out', temp('public'), '--license', 'Apache-2.0');
  const report = read(temp('public', 'export-report.json'));
  assert(report.ok);
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.overrides, []);
  assert.equal(report.images[0].chunks, queries.length);
  const { sha256, stateRoot } = pins.scopes.skills;
  assert.equal(hash(readFileSync(image)), sha256);
  assert.equal(report.images[0].stateRoot, stateRoot);
  return { sha256, stateRoot };
}

// One outstanding call at a time. A live stdin lets the server finish its audit write.
async function exercise(config, pin) {
  const server = spawn(process.execPath, [mcp, '--config', config], {
    cwd: dir,
    env,
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const exited = once(server, 'exit');
  const timer = setTimeout(() => server.kill(), 30000);
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  let id = 0;
  function send(body) {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...body }) + '\n');
  }
  async function call(method, params) {
    send({ id: ++id, method, params });
    for (;;) {
      const line = await lines.next();
      assert(!line.done, 'MCP exited before completing the request');
      const reply = JSON.parse(line.value);
      if (reply.id == null) continue;
      assert.equal(reply.id, id);
      assert(!reply.error, JSON.stringify(reply.error));
      assert(!reply.result.isError, JSON.stringify(reply.result.content));
      return reply.result;
    }
  }
  async function search(query) {
    const reply = await call('tools/call', {
      name: 'knolo_search',
      arguments: { imageIds: ['skills'], query, limit: 1 },
    });
    return reply.structuredContent;
  }
  try {
    await call('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'pdf-occlusion-lab', version: '1.0.0' },
    });
    send({ method: 'notifications/initialized' });
    const verified = await call('tools/call', {
      name: 'knolo_verify',
      arguments: { imageId: 'skills' },
    });
    const [mount] = verified.structuredContent.results;
    assert.equal(mount.valid, true);
    assert.equal(mount.stateRoot, pin.stateRoot);
    const hits = [];
    for (const [name, query] of queries) {
      const result = await search(query);
      assert.equal(result.hits.length, 1);
      const hit = result.hits[0];
      assert.equal(hit.match, 'all');
      assert.equal(hit.stateRoot, pin.stateRoot);
      assert.equal(hit.imageId, 'skills');
      assert(hit.excerpt.startsWith('source: skills/' + name + '/SKILL.md\n'));
      assert.equal(hit.receiptId, result.receipts[0].receiptId);
      const detail = await call('tools/call', {
        name: 'knolo_get',
        arguments: {
          imageId: 'skills',
          stateRoot: hit.stateRoot,
          objectId: hit.objectId,
        },
      });
      assert.equal(detail.structuredContent.objectId, hit.objectId);
      assert.equal(detail.structuredContent.stateRoot, hit.stateRoot);
      const heading = readFileSync(local('guides', name + '.md'), 'utf8').split(/\r?\n/)[0];
      assert(detail.structuredContent.content.includes(heading), name + ' readback');
      hits.push(hit);
    }
    const repeat = (await search(queries[0][1])).hits[0];
    const first = hits[0];
    assert.notEqual(first.receiptId, repeat.receiptId);
    for (const key of ['objectId', 'planRoot', 'resultRoot', 'stateRoot', 'excerpt']) {
      assert.equal(repeat[key], first[key]);
    }
    assert.equal((await search('absentwordxyz')).hits.length, 0);
    assert.equal(new Set(hits.map((h) => h.objectId)).size, queries.length);
    return hits;
  } finally {
    server.stdin.end();
    const [code] = await exited;
    clearTimeout(timer);
    assert.equal(code, 0);
  }
}

function replay(bundle, pack, pin, hit, query = queries[0][1]) {
  const cmd = (action) => JSON.parse(run(cli, 'receipt', action, bundle, '--pack', pack));
  const verify = cmd('verify');
  const cite = cmd('cite');
  assert.equal(verify.ok, true);
  assert.equal(verify.integrity, 'record-and-replay');
  assert.equal(verify.decision, 'allow');
  assert.equal(verify.stateRoot, pin.stateRoot);
  assert.equal(verify.byteSha256, pin.sha256);
  assert.equal(cite.bundleSha256, 'sha256-' + hash(readFileSync(bundle)));
  assert.deepEqual(cite.pack, { byteSha256: pin.sha256, stateRoot: pin.stateRoot });
  const record = read(bundle).receipt;
  assert.equal(record.receiptId, verify.receiptId);
  assert.equal(record.query, query);
  assert.equal(record.hitCount, 1);
  assert.equal(record.returned[0].objectId, hit.objectId);
  assert.equal(record.queryResult.resultRoot, hit.resultRoot);
  return { verify, cite };
}

function rejected(args, pattern) {
  const res = spawnSync(process.execPath, args, {
    cwd: dir,
    env,
    timeout: 30000,
    encoding: 'utf8',
  });
  if (res.error) throw res.error;
  assert.equal(res.status, 1, 'Expected rejection of negative control');
  assert.match(res.stderr, pattern);
}

function negativeControls() {
  const broken = readFileSync(image);
  broken[Math.floor(broken.length / 2)] ^= 1;
  const badImage = temp('altered.v5');
  writeFileSync(badImage, broken);
  const badReceipt = temp('altered.json');
  const obj = read(receipt);
  obj.receipt.query = 'changed query';
  writeFileSync(badReceipt, json(obj));
  for (const action of ['verify', 'cite']) {
    rejected(
      [cli, 'receipt', action, receipt, '--pack', badImage],
      /Receipt bundle pack byte digest mismatch/
    );
    rejected(
      [cli, 'receipt', action, badReceipt, '--pack', image],
      /Receipt bundle record digest mismatch/
    );
  }
  // Same visible pixels as the expected page, but its hidden text survives.
  const swapped = temp('swapped');
  run(local('lab/generate.mjs'), swapped);
  writeFileSync(join(swapped, 'removed.pdf'), readFileSync(join(swapped, 'overlay.pdf')));
  rejected([local('lab/verify.mjs'), swapped], /removed\.pdf target count/);
}

function artifact(path, bytes) {
  const contents = Buffer.from(bytes);
  assert(!contents.includes(dir));
  assert(!contents.includes(root));
  const file = local(path);
  if (capture) writeFileSync(file, contents);
  assert.equal(hash(readFileSync(file)), hash(contents), 'Unexpected change to ' + path);
}

async function main() {
  assert.equal(read(local('node_modules/@knolo/cli/package.json')).version, '6.2.11');
  const pin = build();
  const hits = await exercise(config, pin);
  const hit = hits[0];
  const exported = JSON.parse(
    run(cli, 'receipt', 'export', hit.receiptId, '--config', config, '--out', receipt)
  );
  assert.equal(exported.ok, true);
  const fresh = replay(receipt, image, pin, hit);
  assert.equal(fresh.verify.receiptId, hit.receiptId);

  const fixtures = temp('samples');
  run(local('lab/generate.mjs'), fixtures);
  const report = JSON.parse(
    run(local('lab/verify.mjs'), fixtures, ...(capture ? [temp('strip.png')] : []))
  );
  negativeControls();

  if (capture) {
    for (const folder of ['pack', 'samples', 'evidence'])
      mkdirSync(local(folder), { recursive: true });
  }
  artifact('pack/skills.v5', readFileSync(image));
  artifact('pack/policy.json', readFileSync(join(built, 'policy.json')));
  artifact('pack/pin.json', json(pin));
  artifact('evidence/readback.json', json(report));
  for (const file of report.files) {
    artifact('samples/' + file.name, readFileSync(join(fixtures, file.name)));
  }
  if (capture) {
    mkdirSync(local('evidence/cards'), { recursive: true });
    artifact('samples/strip.png', readFileSync(temp('strip.png')));
  }

  const cards = {};
  for (const [i, [name, query]] of queries.entries()) {
    const rel = i ? 'evidence/cards/' + name + '.json' : 'evidence/receipt.json';
    const out = temp(name + '-redacted.json');
    run(cli, 'receipt', 'export', hits[i].receiptId, '--config', config, '--out', out, '--redact');
    assert.equal(replay(out, image, pin, hits[i], query).verify.redactedCaller, true);
    if (capture) artifact(rel, readFileSync(out));
    const checked = replay(local(rel), local('pack/skills.v5'), pin, hits[i], query);
    assert.equal(checked.verify.redactedCaller, true);
    cards[name] = { query, objectId: hits[i].objectId, path: rel, ...checked };
  }
  artifact('evidence/cards.json', json(cards));
  artifact('evidence/verify.json', json(cards.twins.verify));
  artifact('evidence/cite.json', json(cards.twins.cite));
  run(local('mount.mjs'), temp('reader'));
  const mounted = await exercise(temp('reader/knolo-mcp.json'), pin);
  assert.deepEqual(
    mounted.map((x) => x.objectId),
    hits.map((x) => x.objectId)
  );
  console.log('PASS: clean export, 6 guides, 2 MCP mounts, 16 searches, 12 reads');
  console.log('PASS: fresh and distributed receipt replays, modified images and receipts rejected');
  console.log('PASS: 3 PDF controls, 0 unequal pixels between twins, swapped copy rejected');
  console.log(json({ pin, redactedReceipts: Object.keys(cards).length }));
}

try {
  await main();
} finally {
  rmSync(dir, { recursive: true, force: true });
}
