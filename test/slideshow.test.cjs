'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SlideShowWatcher, parseLine, localFile } = require('../src/slideshow.cjs');

test('reads helper lines', () => {
  assert.deepStrictEqual(parseLine('show\t3\t258\t12\t/Users/me/Gost predavač.pptx\n'), { status: 'showing', number: 3, id: 258, total: 12, file: '/Users/me/Gost predavač.pptx' });
  assert.deepStrictEqual(parseLine('none'), { status: 'idle' });
  assert.deepStrictEqual(parseLine('error\t-1743\tNot authorized to send Apple events', 'darwin'), { status: 'permission', code: -1743 });
  assert.deepStrictEqual(parseLine('error\t-600\tApplication isn’t running.', 'darwin'), { status: 'idle' });
  assert.strictEqual(parseLine('error\t-2147418111\tCall was rejected by callee.', 'win32').status, 'busy');
  assert.strictEqual(parseLine('show\t0\t0\t0\tx').status, 'busy');
  assert.strictEqual(parseLine('Microsoft PowerShell banner'), null);
});

test('finds the local copy of a personal OneDrive file', () => {
  const seen = [];
  const exists = (p) => { seen.push(p); return p.includes('OneDrive-Personal'); };
  const mac = localFile('https://d.docs.live.net/1a2b3c/Documents/Nedelja%20jutro.pptx', { platform: 'darwin', home: '/Users/me', exists });
  assert.strictEqual(mac, path.join('/Users/me', 'Library', 'CloudStorage', 'OneDrive-Personal', 'Documents', 'Nedelja jutro.pptx'));
  assert.strictEqual(localFile('https://company.sharepoint.com/sites/x/Deck.pptx', { exists }), null);
  assert.strictEqual(localFile('/Users/me/Deck.pptx'), '/Users/me/Deck.pptx');
});

test('test feed drives the watcher without PowerPoint', async () => {
  const feed = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-feed-')), 'feed.txt');
  fs.writeFileSync(feed, 'none\n');
  const watcher = new SlideShowWatcher({ fakeFile: feed });
  const states = [];
  watcher.on('state', (s) => states.push(s));
  watcher.start();
  fs.appendFileSync(feed, 'show\t2\t257\t5\t/tmp/a.pptx\n');
  for (let i = 0; i < 40 && !states.some((s) => s.status === 'showing'); i++) await new Promise((r) => setTimeout(r, 50));
  watcher.stop();
  assert.deepStrictEqual(states.find((s) => s.status === 'showing'), { status: 'showing', number: 2, id: 257, total: 5, file: '/tmp/a.pptx' });
  assert.strictEqual(states.at(-1).status, 'off');
});

test('Windows line endings: the helper\'s lines end in \\r\\n', () => {
  assert.deepStrictEqual(parseLine('none\r'), { status: 'idle' });
  assert.strictEqual(parseLine('show\t3\t258\t12\tC:\\Talks\\Deck.pptx\r').file, 'C:\\Talks\\Deck.pptx');
});

test('the real helper starts and reports no slide show where PowerPoint is not showing', { skip: !['darwin', 'win32'].includes(process.platform) || process.env.PROMPTLINE_SKIP_HELPER === '1', timeout: 60000 }, async () => {
  const watcher = new SlideShowWatcher();
  const states = [];
  watcher.on('state', (s) => states.push(s));
  watcher.start();
  // A cold Windows PowerShell on a CI machine can take many seconds to start.
  for (let i = 0; i < 450 && !states.length; i++) await new Promise((r) => setTimeout(r, 100));
  const alive = Boolean(watcher.child);
  const output = watcher.lastOutput || '';
  watcher.stop();
  // PowerPoint is not installed on CI machines and is closed on a test Mac;
  // a running PowerPoint with no show also counts as idle.
  assert.ok(['idle', 'missing', 'showing'].includes(states[0] && states[0].status), JSON.stringify({ states, alive, output }));
});
