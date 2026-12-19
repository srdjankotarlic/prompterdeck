'use strict';
// Huge script performance, persistence across restarts, and a busy port.
const { _electron: electron } = require('playwright');
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function check(c, m) { if (!c) throw new Error(`FAILED: ${m}`); console.log(`ok - ${m}`); }
const launch = (userData, port) => electron.launch({ args: [path.join(__dirname, '..')], env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: String(port), PROMPTLINE_NO_AUTO_DOWNLOAD: '1' } });

(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-stress-'));
  // Occupy the preferred port so the app must pick the next one.
  const blocker = net.createServer().listen(17960, '0.0.0.0');
  let app = await launch(userData, 17960);
  let control = await app.firstWindow();
  await control.waitForFunction(() => document.querySelector('#script').value.length > 50);
  const port = await control.evaluate(async () => (await window.promptline.info()).port);
  check(port === 17961, `busy port is skipped (using ${port})`);

  const words = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do'.split(' ');
  let big = '';
  for (let i = 0; i < 10000; i++) big += (i % 200 === 0 ? `# Part ${i / 200 + 1}\n` : '') + Array.from({ length: 10 }, (_, j) => words[(i + j) % 10]).join(' ') + '.\n\n';
  const t0 = Date.now();
  await control.evaluate((text) => window.promptline.command('script', { title: 'Huge', text }), big);
  const frame = control.frameLocator('#preview');
  await frame.locator('text=Part 50').waitFor({ timeout: 15000 });
  check(true, `100,000-word script renders in ${Date.now() - t0} ms`);
  await control.evaluate(() => window.promptline.command('settings', { countdown: 0, speed: 20, mirrorH: true, font: 'mono', fontSize: 90 }));
  await control.evaluate(() => window.promptline.command('play'));
  const fps = await control.frames()[1].evaluate(() => new Promise((resolve) => {
    let n = 0; const start = performance.now();
    const tick = () => { n++; if (performance.now() - start < 1000) requestAnimationFrame(tick); else resolve(n); };
    requestAnimationFrame(tick);
  }));
  // CI machines without a graphics card draw slower: STRESS_MIN_FPS lowers the bar there.
  const minFps = Number(process.env.STRESS_MIN_FPS) || 30;
  check(fps >= minFps, `scrolling a huge script stays smooth (${fps} fps, at least ${minFps})`);
  await control.evaluate(() => window.promptline.command('pause'));
  for (let i = 0; i < 20; i++) await control.evaluate(() => window.promptline.command('nextSection'));
  check(true, 'twenty section jumps on a huge script');
  await wait(800);
  await app.close();

  app = await launch(userData, 17970);
  control = await app.firstWindow();
  await control.waitForFunction(() => document.querySelector('#title').value === 'Huge', null, { timeout: 15000 });
  const st = await control.evaluate(async () => (await window.promptline.state()).settings);
  check(st.mirrorH && st.font === 'mono' && st.fontSize === 90 && st.speed === 20, 'script and settings survive a restart');
  // Empty script must not break the prompter.
  await control.evaluate(() => window.promptline.command('script', { text: '' }));
  await control.evaluate(() => window.promptline.command('play'));
  await wait(500);
  const placeholder = await control.frameLocator('#preview').locator('#content').textContent();
  check(/Type or open a script/.test(placeholder), 'an empty script shows a hint and does not crash');
  const errors = [];
  control.on('pageerror', (e) => errors.push(e.message));
  await wait(300);
  check(errors.length === 0, 'no page errors');
  await app.close();
  blocker.close();
  console.log('STRESS_OK');
})().catch((e) => { console.error(e); process.exit(1); });
