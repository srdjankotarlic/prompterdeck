'use strict';
// Launches the real app, checks Control, the preview, playback, the prompter
// window, mirroring, the phone remote and the OBS view, and saves screenshots.
const { _electron: electron, chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const out = path.join(__dirname, '..', '.test-output');
fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function check(cond, msg) { if (!cond) throw new Error(`FAILED: ${msg}`); console.log(`ok - ${msg}`); }

(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-smoke-'));
  const app = await electron.launch({
    args: [path.join(__dirname, '..')],
    env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: '17900', PROMPTLINE_TEST_MIC: '1' }
  });
  try {
    const control = await app.firstWindow();
    await control.waitForSelector('#script');
    await control.waitForFunction(() => document.querySelector('#script').value.length > 50);
    check(true, 'Control window shows the sample script');
    const port = await control.evaluate(async () => (await window.promptline.info()).port);
    check(port >= 17900, `server listening on ${port}`);

    const frame = control.frameLocator('#preview');
    await frame.locator('h2.section').first().waitFor();
    check(await frame.locator('h2.section').count() >= 3, 'preview renders sections');

    // Typing in the editor reaches the preview.
    await control.fill('#script', '# Opening\nHello from the smoke test.\n\n' + Array.from({ length: 60 }, (_, i) => `Line ${i + 1} of a long script for scrolling.`).join('\n\n'));
    await frame.locator('text=Hello from the smoke test.').waitFor({ timeout: 3000 });
    check(true, 'edits appear in the preview');
    await control.fill('#title', 'Smoke script');
    await control.press('#title', 'Enter');
    await control.screenshot({ path: path.join(out, 'control.png') });

    // Playback scrolls the preview.
    await control.evaluate(() => window.promptline.command('settings', { countdown: 0, speed: 12 }));
    const before = await frame.locator('#content').evaluate((el) => el.style.transform);
    await control.click('#btnPlay');
    await wait(1200);
    const during = await frame.locator('#content').evaluate((el) => el.style.transform);
    check(before !== during, `preview scrolls while playing (${before} -> ${during})`);
    await control.click('#btnPlay');
    check((await control.textContent('#btnPlay')).includes('Play'), 'pause updates the button');

    // Prompter window.
    const outputPromise = app.waitForEvent('window');
    await control.click('#btnOutput');
    const output = await outputPromise;
    await output.waitForSelector('#content p');
    await wait(500);
    check(await control.locator('#outState.on').count() === 1, 'Control shows the prompter as open');
    await control.click('#mirrorH');
    await wait(300);
    const transform = await output.locator('#stage').evaluate((el) => el.style.transform);
    check(transform.includes('scale(-1, 1)'), 'mirror flips the prompter window');
    await output.screenshot({ path: path.join(out, 'prompter-mirrored.png') });
    await control.click('#mirrorH');

    // The output window is now master: play and check it moves and preview follows.
    await control.evaluate(() => window.promptline.command('top'));
    await control.evaluate(() => window.promptline.command('play'));
    await wait(1500);
    const outPos = await output.locator('#content').evaluate((el) => el.style.transform);
    check(outPos !== 'translate3d(0px, 0px, 0px)', `prompter window scrolls (${outPos})`);
    await control.evaluate(() => window.promptline.command('pause'));
    await control.evaluate(() => window.promptline.command('nextSection'));

    // Phone remote and OBS view in a normal browser.
    const browser = await chromium.launch();
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await phone.goto(`http://127.0.0.1:${port}/remote`);
    await phone.waitForFunction(() => document.getElementById('dot').classList.contains('on'));
    await phone.waitForFunction(() => document.getElementById('title').textContent === 'Smoke script');
    check(true, 'phone remote connects and shows the title');
    await phone.click('[data-cmd="faster"]');
    await wait(200);
    const speed = await control.inputValue('#speed');
    check(speed === '13', `remote changes the speed (now ${speed})`);
    await phone.screenshot({ path: path.join(out, 'remote.png') });
    const obs = await browser.newPage({ viewport: { width: 640, height: 360 } });
    await obs.goto(`http://127.0.0.1:${port}/prompter?role=obs`);
    await obs.locator('text=Hello from the smoke test.').waitFor();
    check(true, 'OBS view loads the script');
    await obs.screenshot({ path: path.join(out, 'obs.png') });
    await browser.close();

    // Library save.
    await control.click('#btnSave');
    await wait(300);
    check(fs.existsSync(path.join(userData, 'Scripts', 'Smoke script.txt')), 'Save writes to the script library');

    await output.keyboard.press('Escape').catch(() => {});
    await wait(400);
    check(await control.locator('#outState.on').count() === 0, 'Esc closes the prompter window');
    // ---- Floating prompter (always on top, hidden from capture, click-through) ----
    const ovPromise = app.waitForEvent('window');
    await control.click('#btnOverlay');
    const overlay = await ovPromise;
    await overlay.waitForSelector('#content p');
    await wait(600);
    const ov = await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows().find((x) => x.getTitle().includes('Floating') || x.webContents.getURL().includes('role=overlay'));
      return w && { top: w.isAlwaysOnTop(), protected: w.isContentProtected ? w.isContentProtected() : null, bounds: w.getBounds() };
    });
    check(ov && ov.top, `floating prompter is always on top (${JSON.stringify(ov && ov.bounds)})`);
    check(ov.protected !== false, 'floating prompter is hidden from screen capture');
    check(await control.locator('#ovState.on').count() === 1, 'Control shows the floating prompter as on');
    await control.click('#clickThrough');
    await wait(200);
    check(await overlay.evaluate(() => document.body.classList.contains('locked')), 'click-through locks the floating prompter');
    await control.click('#clickThrough');
    await overlay.screenshot({ path: path.join(out, 'overlay.png') });
    // With no output window, the overlay is the master and scrolls.
    await control.evaluate(() => window.promptline.command('settings', { countdown: 0, voiceMode: false }));
    await control.evaluate(() => window.promptline.command('top'));
    await control.evaluate(() => window.promptline.command('play'));
    await wait(1000);
    const ovPos = await overlay.locator('#content').evaluate((el) => el.style.transform);
    check(ovPos !== 'translate3d(0px, 0px, 0px)', `floating prompter scrolls as master (${ovPos})`);
    await control.evaluate(() => window.promptline.command('pause'));

    // ---- Voice-activated scrolling: waits when silent, moves while speaking ----
    // Give Control a silent microphone so test machines without one behave
    // like a quiet room instead of turning voice mode off.
    await control.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        const dest = ctx.createMediaStreamDestination();
        osc.connect(gain).connect(dest);
        osc.start();
        return dest.stream;
      };
    });
    await control.evaluate(() => window.promptline.command('top'));
    await app.evaluate(({ BrowserWindow }) => 0); // keep the event loop moving
    await overlay.evaluate(() => 0);
    // Turn voice mode on in the hub only (no microphone in CI) by sending settings
    // through the overlay's socket path: Control would start the microphone.
    await overlay.evaluate(() => new Promise((resolve) => {
      const ws = new WebSocket(`ws://${location.host}/ws?role=remote`);
      ws.onopen = () => { ws.send(JSON.stringify({ cmd: 'settings', value: { voiceMode: true } })); ws.send(JSON.stringify({ cmd: 'play' })); setTimeout(() => { ws.close(); resolve(); }, 200); };
    }));
    await wait(900);
    const silent = await overlay.locator('#content').evaluate((el) => el.style.transform);
    check(silent === 'translate3d(0px, 0px, 0px)', `voice mode waits while silent (${silent})`);
    await overlay.evaluate(() => new Promise((resolve) => {
      const ws = new WebSocket(`ws://${location.host}/ws?role=remote`);
      ws.onopen = () => { ws.send(JSON.stringify({ cmd: 'voice', value: true })); setTimeout(() => { ws.close(); resolve(); }, 900); };
    }));
    const talking = await overlay.locator('#content').evaluate((el) => el.style.transform);
    check(talking !== 'translate3d(0px, 0px, 0px)', `voice mode scrolls while speaking (${talking})`);
    await overlay.evaluate(() => new Promise((resolve) => {
      const ws = new WebSocket(`ws://${location.host}/ws?role=remote`);
      ws.onopen = () => { ws.send(JSON.stringify({ cmd: 'voice', value: false })); ws.send(JSON.stringify({ cmd: 'pause' })); ws.send(JSON.stringify({ cmd: 'settings', value: { voiceMode: false } })); setTimeout(() => { ws.close(); resolve(); }, 200); };
    }));

    // ---- Time left ----
    await wait(1300);
    const eta = await control.textContent('#eta');
    check(/\d+:\d\d left/.test(eta), `Control shows time left (${eta})`);

    // ---- Jump to the editor cursor ----
    await control.evaluate(() => {
      const ta = document.querySelector('#script');
      const i = ta.value.indexOf('Line 30 of');
      ta.focus(); ta.setSelectionRange(i, i);
    });
    await control.keyboard.press(process.platform === 'darwin' ? 'Meta+j' : 'Control+j');
    await wait(500);
    const lineAtMarker = await overlay.evaluate(() => {
      const y = window.innerHeight * 0.33;
      const p = [...document.querySelectorAll('#content p')].find((el) => { const r = el.getBoundingClientRect(); return r.top <= y + 2 && r.bottom >= y - 2; });
      if (!p) return null;
      const middle = p.getBoundingClientRect().top + parseFloat(getComputedStyle(p).lineHeight) / 2;
      return { text: p.textContent, off: Math.round(middle - y) };
    });
    check(lineAtMarker && lineAtMarker.text.includes('Line 30 of') && Math.abs(lineAtMarker.off) <= 3,
      `jump to cursor centres that line on the reading line (${lineAtMarker ? `${lineAtMarker.text}, ${lineAtMarker.off}px off` : 'none'})`);

    // ---- Font choice ----
    await control.selectOption('#font', 'serif');
    await wait(300);
    const fam = await overlay.locator('#content').evaluate((el) => el.style.fontFamily);
    check(/Georgia/.test(fam), 'font choice reaches the prompter');

    // ---- Global shortcuts ----
    const shortcut = await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+Shift+Space'));
    check(shortcut, 'global play/pause shortcut is registered');
    const browserTabKey = await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('CommandOrControl+Alt+Right'));
    check(!browserTabKey, 'browser tab-switch shortcut is left alone');
    await control.click('#globalShortcuts');
    await wait(200);
    check(!(await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+Shift+Space'))), 'global shortcuts can be turned off');
    await control.click('#globalShortcuts');
    check(await control.locator('#shortcuts li').count() >= 6, 'Control lists the global shortcuts');
    await control.screenshot({ path: path.join(out, 'control-full.png'), fullPage: true });

    await overlay.keyboard.press('Escape').catch(() => {});
    await wait(400);
    check(await control.locator('#ovState.on').count() === 0, 'Esc closes the floating prompter');
    console.log('SMOKE_OK');
  } finally {
    await app.close();
  }
})().catch((err) => { console.error(err); process.exit(1); });
