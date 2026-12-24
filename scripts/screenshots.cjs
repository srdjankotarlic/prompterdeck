'use strict';
// Takes the public screenshots from the real app with one made-up talk (sample-talk.cjs).
// The app's windows stay invisible (screenshot-app/main.cjs): nothing appears on this
// computer's screens and nothing is captured from them, only the app's own pages.
// Output: marketing/shots/*.png. Then run `npm run graphics`.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { _electron: electron, chromium } = require('playwright');
const { makePptx } = require('../test/pptx-fixture.cjs');
const { talk, slides, call } = require('./sample-talk.cjs');
const ROOT = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(ROOT, 'marketing', 'shots'));
const PORT = 17931;
const BASE = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The place in the script that puts one line of block b on this view's reading line.
const lineAt = (view, b, line = 0) => view.evaluate(([b, line]) => {
  const content = document.getElementById('content'), el = content.children[b];
  const size = parseFloat(content.style.fontSize) * parseFloat(content.style.lineHeight);
  return (el.offsetTop + size * (line + 0.5) - parseFloat(document.getElementById('marker').style.top)) / Math.max(1, content.scrollHeight - innerHeight);
}, [b, line]);

async function pro(browser) {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-shots-'));
  const deck = path.join(userData, '03 Keynote - Maya Chen.pptx'), feed = path.join(userData, 'feed.txt');
  makePptx(deck, slides); fs.writeFileSync(feed, 'none\n');
  const app = await electron.launch({
    executablePath: require('electron'), args: [path.join(__dirname, 'screenshot-app')],
    env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: String(PORT), PROMPTLINE_APP_DIR: ROOT, PROMPTLINE_TEST_MIC: '1', PROMPTLINE_NO_AUTO_DOWNLOAD: '1', PROMPTLINE_FAKE_POWERPOINT: feed, PROMPTLINE_TWO_DISPLAYS: '1', PROMPTLINE_SCALE: '3' }
  });
  const shot = async (page, name, opts = {}) => { await page.screenshot({ path: path.join(out, `${name}.png`), ...opts }); console.log(name); };
  const view = async (route, width, height, deviceScaleFactor, extra = {}) => {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor, ...extra })).newPage();
    await page.goto(BASE + route); await page.addStyleTag({ content: '#status{display:none!important}' }); await wait(900); return page;
  };
  try {
    const control = await app.firstWindow();
    await control.waitForFunction(() => window.promptline && document.querySelector('#script').value.length > 20);
    const cmd = (c, v) => control.evaluate(([c, v]) => window.promptline.command(c, v), [c, v]);
    const cdp = await control.context().newCDPSession(control);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 1010, deviceScaleFactor: 3, mobile: false });
    await cdp.send('Emulation.setScrollbarsHidden', { hidden: true });
    const preview = () => control.frames().find((f) => f.url().includes('role=preview'));

    // A pasted script with the second part on the reading line. Block 5 is its first paragraph.
    await cmd('script', talk); await cmd('settings', { fontSize: 84, speed: 4, dimRead: true }); await wait(900);
    await cmd('seek', await lineAt(preview(), 5)); await wait(800); await shot(control, 'control');
    const screen = await view('/prompter?role=obs', 1920, 1080, 2), small = await view('/prompter?role=obs', 1280, 720, 3);
    await cmd('settings', { fontSize: 100 }); await wait(600); await cmd('seek', await lineAt(screen, 5)); await wait(800); await shot(screen, 'prompter');
    await cmd('settings', { mirrorH: true }); await wait(500); await shot(screen, 'mirrored'); await cmd('settings', { mirrorH: false });
    await cmd('settings', { fontSize: 88 }); await wait(600); await cmd('seek', await lineAt(small, 5)); await wait(800); await shot(small, 'prompter-small');
    const square = await view('/prompter?role=obs', 1024, 768, 3);
    await cmd('settings', { fontSize: 96 }); await wait(600); await cmd('seek', await lineAt(square, 5)); await wait(800); await shot(square, 'prompter-square');

    // The same talk from the notes of a PowerPoint file, while its second slide is on the projector.
    await cmd('settings', { fontSize: 94, followSlides: true, autoLoadShow: true, pauseAtSlideEnd: true, slideTitles: true });
    fs.writeFileSync(feed, `show\t1\t256\t3\t${deck}\n`); await wait(2000);
    fs.writeFileSync(feed, `show\t2\t257\t3\t${deck}\n`); await wait(2000);
    await control.evaluate(() => { const list = document.querySelector('#display'); list.selectedIndex = list.options.length - 1; return window.promptline.openOutput(Number(list.value)); }); await wait(700);
    const first = await preview().evaluate(() => [...document.getElementById('content').children].findIndex((el) => el.textContent.startsWith('At ten past six')));
    await cmd('seek', await lineAt(preview(), first)); await wait(800); await shot(control, 'control-slides');
    const remote = await view('/remote', 390, 844, 3, { isMobile: true, hasTouch: true });
    await remote.addStyleTag({ content: 'body{padding-top:62px!important}' }); await wait(300); await shot(remote, 'remote');
    fs.writeFileSync(feed, 'none\n'); await cmd('settings', { followSlides: false });

    // The strip under the webcam, see-through like the real window.
    await cmd('script', call); await cmd('settings', { fontSize: 84, overlayOpacity: 0.82, overlayFontScale: 0.42 }); await wait(700);
    const strip = await view('/prompter?role=overlay', 860, 236, 3);
    await cmd('seek', await lineAt(strip, 1)); await wait(900); await shot(strip, 'overlay', { omitBackground: true });
  } finally { await app.close(); fs.rmSync(userData, { recursive: true, force: true }); }
}

async function trial() {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-trial-'));
  const app = await electron.launch({ executablePath: require('electron'), args: ['--user-data-dir=' + userData, path.join(ROOT, 'src/free/main.cjs')] });
  try {
    const page = await app.firstWindow(); await page.waitForSelector('#text p');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.setOpacity(0)));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 724, deviceScaleFactor: 3, mobile: false }); await cdp.send('Emulation.setScrollbarsHidden', { hidden: true });
    await page.fill('#script', talk.text.replace(/^# \d · /gm, '# ')); await page.evaluate(() => { document.activeElement.blur(); document.querySelector('#script').scrollTop = 0; }); await wait(500);
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight'); await wait(600);
    await page.screenshot({ path: path.join(out, 'trial.png') }); console.log('trial');
  } finally { await app.close(); fs.rmSync(userData, { recursive: true, force: true }); }
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  try { await Promise.all([pro(browser), trial()]); } finally { await browser.close(); }
  console.log('SHOTS_OK');
})().catch((e) => { console.error(e); process.exit(1); });
