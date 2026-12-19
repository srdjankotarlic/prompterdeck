'use strict';
// The speech model download against a local server that breaks in the ways a
// buyer's connection does.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { ModelStore, MODELS, totalBytes } = require('../src/models.cjs');

const big = crypto.randomBytes(600000);
const small = Buffer.from('{"a":1}');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const models = { best: { id: 'org/model', revision: 'abc', files: [['config.json', small.length, sha(small)], ['onnx/big.onnx', big.length, sha(big)]] } };

// answer(req, res, body, start, n) sends the n-th answer; true = handled.
async function setup(t, answer = () => false, extra = {}) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const body = req.url === '/org/model/resolve/abc/onnx/big.onnx' ? big : req.url === '/org/model/resolve/abc/config.json' ? small : null;
    if (!body) { res.writeHead(404); res.end(); return; }
    const start = Number((/bytes=(\d+)-/.exec(req.headers.range || '') || [])[1] || 0);
    requests.push({ url: req.url, start });
    if (answer(req, res, body, start, requests.length)) return;
    res.writeHead(start ? 206 : 200, { 'Content-Length': body.length - start });
    res.end(body.subarray(start));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-models-'));
  const seen = [];
  const store = new ModelStore({ dir, models, host: `http://127.0.0.1:${server.address().port}`, fetch, freeBytes: () => 1e12, retryMs: [5], stalledMs: 2000, onChange: (s) => seen.push(s), ...extra });
  t.after(() => { store.stop(); server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  return { store, dir, seen, requests, server };
}
const until = async (cond) => { for (let i = 0; i < 400 && !cond(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(cond()); };

test('the models are fixed versions with sizes and checksums', () => {
  for (const [set, m] of Object.entries(MODELS)) {
    assert.match(m.revision, /^[0-9a-f]{40}$/);
    assert.strictEqual(m.files.length, 7, set);
    for (const [, size, hash] of m.files) { assert.ok(size > 0); assert.match(hash, /^[0-9a-f]{64}$/); }
  }
  assert.ok(totalBytes('best') > 1.4e9);
});

test('downloads every file, reports progress and uses them again', async (t) => {
  const { store, dir, seen, requests } = await setup(t);
  assert.strictEqual(await store.ensure('best'), true);
  assert.deepStrictEqual(fs.readFileSync(path.join(dir, 'org/model/resolve/main/onnx/big.onnx')), big);
  assert.strictEqual(seen[0].state, 'downloading');
  assert.deepStrictEqual({ ...seen.at(-1) }, { state: 'ready', set: 'best', loaded: big.length + small.length, total: big.length + small.length, secondsLeft: 0 });
  assert.strictEqual(await store.ensure('best'), true);
  assert.strictEqual(requests.length, 2);
});

test('a dropped connection goes on where it stopped', async (t) => {
  const { store, dir, seen, requests } = await setup(t, (req, res, body, start, n) => {
    if (body !== big || n > 3) return false;
    res.writeHead(start ? 206 : 200, { 'Content-Length': body.length - start });
    res.write(body.subarray(start, start + 200000), () => setTimeout(() => res.destroy(), 20));
    return true;
  });
  assert.strictEqual(await store.ensure('best'), true);
  const starts = requests.filter((r) => r.url.endsWith('big.onnx')).map((r) => r.start);
  assert.strictEqual(starts[0], 0);
  assert.ok(starts[1] > 0 && starts[2] > starts[1], `resumed at ${starts}`);
  assert.ok(seen.some((s) => s.state === 'waiting'));
  assert.deepStrictEqual(fs.readFileSync(path.join(dir, 'org/model/resolve/main/onnx/big.onnx')), big);
});

test('a connection that stops sending is opened again', async (t) => {
  const { store, requests } = await setup(t, (req, res, body, start, n) => {
    if (body !== big || n > 2) return false;
    res.writeHead(200, { 'Content-Length': body.length });
    res.write(body.subarray(0, 100000));
    return true;   // and then nothing
  }, { stalledMs: 150 });
  assert.strictEqual(await store.ensure('best'), true);
  assert.ok(requests.at(-1).start > 0);
});

test('a server without ranges and a damaged file start the file again', async (t) => {
  const { store, dir } = await setup(t, (req, res, body, start, n) => {
    if (body !== big) return false;
    const sent = n === 2 ? Buffer.concat([big.subarray(1), Buffer.from([1])]) : big;
    res.writeHead(200, { 'Content-Length': sent.length });
    if (n === 3) { res.write(sent.subarray(0, 300000), () => setTimeout(() => res.destroy(), 20)); return true; }
    res.end(sent);
    return true;
  });
  assert.strictEqual(await store.ensure('best'), true);
  assert.deepStrictEqual(fs.readFileSync(path.join(dir, 'org/model/resolve/main/onnx/big.onnx')), big);
  assert.ok(!fs.existsSync(path.join(dir, 'org/model/resolve/main/onnx/big.onnx.part')));
});

test('a full disk is reported and the download goes on when there is room', async (t) => {
  let free = 1000;
  const { store, seen, requests } = await setup(t, undefined, { freeBytes: () => free });
  const done = store.ensure('best');
  await until(() => seen.some((s) => s.state === 'disk'));
  assert.strictEqual(requests.length, 0);
  free = 1e12;
  assert.strictEqual(await done, true);
});

test('no internet: it waits and goes on by itself', async (t) => {
  let online = false;
  const { store, seen } = await setup(t, undefined, { fetch: (...a) => online ? fetch(...a) : Promise.reject(new Error('net::ERR_INTERNET_DISCONNECTED')) });
  const done = store.ensure('best');
  await until(() => seen.some((s) => s.state === 'waiting'));
  online = true;
  assert.strictEqual(await done, true);
});

test('pause keeps what was downloaded, and it goes on later', async (t) => {
  let hold = true;
  const { store, seen, requests } = await setup(t, (req, res, body, start) => {
    if (body !== big || !hold) return false;
    res.writeHead(200, { 'Content-Length': body.length });
    res.write(body.subarray(start, start + 250000));
    return true;
  });
  const first = store.ensure('best');
  await until(() => store.sizes('best').loaded > 200000);
  store.pause('best');
  assert.strictEqual(await first, false);
  assert.strictEqual(seen.at(-1).state, 'paused');
  assert.ok(seen.at(-1).loaded > 200000);
  hold = false;
  assert.strictEqual(await store.ensure('best'), true);
  assert.ok(requests.at(-1).start > 200000);
});
