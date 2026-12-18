// Public synthetic queries only. MCP writes its audit log to a disposable home.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
const file = (name) => fileURLToPath(new URL('../evidence/' + name, import.meta.url));
const rows = JSON.parse(readFileSync(file('queries.json'), 'utf8'));
const pin = JSON.parse(readFileSync('pack/pin.json', 'utf8'));
const names = ['none', 'twins', 'control', 'raster', 'limits', 'fragments', 'catalog'];
const mcp = resolve('node_modules/@knolo/mcp/bin/knolo-mcp.mjs');
const dir = mkdtempSync(join(tmpdir(), 'query-lab-'));
const env = { HOME: dir, USERPROFILE: dir, PATH: process.env.PATH };
const location = join(dir, 'reader');
const config = join(location, 'knolo-mcp.json');
async function measure() {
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
      arguments: { imageIds: ['skills'], query, limit: 3 },
    });
    return reply.structuredContent;
  }
  try {
    await call('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'pdf-occlusion-lab', version: '2.0.0' },
    });
    send({ method: 'notifications/initialized' });
    const verified = await call('tools/call', {
      name: 'knolo_verify',
      arguments: { imageId: 'skills' },
    });
    const [mount] = verified.structuredContent.results;
    assert.equal(mount.valid, true);
    assert.equal(mount.stateRoot, pin.stateRoot);

    const all = {};
    for (const [key, set] of Object.entries(rows)) {
      const answers = [];
      for (const [label, query] of set) {
        assert(Number.isInteger(label) && label >= 0 && label < names.length);
        const response = await search(query);
        const ranked = response.hits.map((h) => {
          assert.equal(h.stateRoot, pin.stateRoot);
          const card = h.excerpt.match(/^source: skills\/([a-z]+)\/SKILL\.md/)[1];
          assert(names.includes(card));
          return card;
        });
        answers.push({
          query,
          expected: names[label],
          ranked,
          match: response.hits[0]?.match ?? 'none',
        });
      }
      const wanted = answers.filter((a) => a.expected !== 'none');
      const off = answers.filter((a) => a.expected === 'none');
      const stats = {
        relevant: wanted.length,
        first: wanted.filter((a) => a.ranked[0] === a.expected).length,
        top3: wanted.filter((a) => a.ranked.includes(a.expected)).length,
        unrelated: off.length,
        zeroHits: off.filter((a) => !a.ranked.length).length,
      };
      all[key] = { stats, answers };
    }
    return { pin, sets: all };
  } finally {
    server.stdin.end();
    const [code] = await exited;
    clearTimeout(timer);
    assert.equal(code, 0);
  }
}
try {
  execFileSync(process.execPath, ['mount.mjs', location], { env });
  const result = await measure();
  if (process.argv.includes('--capture'))
    writeFileSync(file('retrieval.json'), JSON.stringify(result, null, 2) + '\n');
  else if (process.argv.includes('--baseline')) console.log(JSON.stringify(result));
  else assert.deepEqual(result, JSON.parse(readFileSync(file('retrieval.json'), 'utf8')));
  if (!process.argv.includes('--baseline'))
    for (const [name, value] of Object.entries(result.sets))
      console.log(name, JSON.stringify(value.stats));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
