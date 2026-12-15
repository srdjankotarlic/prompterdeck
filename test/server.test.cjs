'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const WebSocket = require('ws');
const { Hub } = require('../src/hub.cjs');
const { createServer } = require('../src/server.cjs');
const { lanAddresses } = require('../src/server.cjs');

function get(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    }).on('error', reject);
  });
}

test('serves pages and API on loopback, guards path traversal', async (t) => {
  const hub = new Hub({ script: { title: 'T', text: 'hello' } });
  const srv = createServer(hub, { token: 'abc123' });
  const port = await srv.listen(17788);
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${port}`;
  assert.strictEqual((await get(`${base}/prompter?role=obs`)).status, 200);
  assert.strictEqual((await get(`${base}/remote`)).status, 200);
  assert.strictEqual((await get(`${base}/ui/script-format.js`)).status, 200);
  assert.strictEqual((await get(`${base}/ui/../src/main.cjs`)).status, 404);
  assert.strictEqual((await get(`${base}/ui/%2e%2e/package.json`)).status, 404);
  const state = JSON.parse((await get(`${base}/api/state`)).body);
  assert.strictEqual(state.script.text, 'hello');
  await get(`${base}/api/faster`);
  assert.strictEqual(hub.settings.speed, 6);
  await get(`${base}/api/speed?value=12`);
  assert.strictEqual(hub.settings.speed, 12);
  assert.strictEqual((await get(`${base}/api/script`)).status, 404);
});

test('other devices need the session key', async (t) => {
  const ip = lanAddresses()[0];
  if (!ip) return t.skip('no network address on this machine');
  const hub = new Hub();
  const srv = createServer(hub, { token: 'key42' });
  const port = await srv.listen(17808);
  t.after(() => srv.close());
  assert.strictEqual((await get(`http://${ip}:${port}/remote`)).status, 403);
  assert.strictEqual((await get(`http://${ip}:${port}/api/toggle`)).status, 403);
  assert.strictEqual(hub.transport.playing, false);
  assert.strictEqual((await get(`http://${ip}:${port}/remote?t=key42`)).status, 200);
  // A phone may control playback but may not replace the script.
  const ws = new WebSocket(`ws://${ip}:${port}/ws?role=remote&t=key42`);
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ cmd: 'script', value: { text: 'hacked' } }));
  ws.send(JSON.stringify({ cmd: 'toggle' }));
  await new Promise((r) => setTimeout(r, 150));
  assert.strictEqual(hub.transport.playing, true);
  assert.notStrictEqual(hub.script.text, 'hacked');
  ws.close();
});

test('websocket clients receive state and follow commands', async (t) => {
  const hub = new Hub({ script: { title: 'Live', text: 'abc' } });
  const srv = createServer(hub, { token: 'x' });
  const port = await srv.listen(17828);
  t.after(() => srv.close());
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?role=output`);
  const msgs = [];
  ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
  await new Promise((r) => ws.on('open', r));
  await new Promise((r) => setTimeout(r, 100));
  assert.strictEqual(msgs[0].type, 'state');
  assert.deepStrictEqual(msgs.find((m) => m.type === 'role'), { type: 'role', master: true });
  ws.send(JSON.stringify({ cmd: 'script', value: { text: 'new text' } }));
  await new Promise((r) => setTimeout(r, 100));
  assert.strictEqual(hub.script.text, 'new text');
  ws.close();
});

test('remote devices cannot spoof position, eta or voice', async (t) => {
  const ip = lanAddresses()[0];
  if (!ip) return t.skip('no network address on this machine');
  const hub = new Hub();
  const srv = createServer(hub, { token: 'k' });
  const port = await srv.listen(17848);
  t.after(() => srv.close());
  const local = new WebSocket(`ws://127.0.0.1:${port}/ws?role=output`);
  await new Promise((r) => local.on('open', r));
  const ws = new WebSocket(`ws://${ip}:${port}/ws?role=output&t=k`);
  await new Promise((r) => ws.on('open', r));
  for (const cmd of ['pos', 'eta', 'voice', 'settings', 'ended']) ws.send(JSON.stringify({ cmd, value: cmd === 'settings' ? { mirrorH: true } : 0.9 }));
  await new Promise((r) => setTimeout(r, 150));
  assert.strictEqual(hub.transport.fraction, 0);
  assert.strictEqual(hub.transport.eta, 0);
  assert.strictEqual(hub.transport.speaking, false);
  assert.strictEqual(hub.settings.mirrorH, false);
  ws.close(); local.close();
});
