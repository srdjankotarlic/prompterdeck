'use strict';
// Takes the website screenshots from the real app with the sample script.
const { _electron: electron, chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const out = path.join(__dirname, '..', 'docs', 'img');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-shots-'));
  const app = await electron.launch({ args: [path.join(__dirname, '..')], env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: '17920' } });
  try {
    const control = await app.firstWindow();
    await control.setViewportSize({ width: 1440, height: 900 });
    await control.waitForFunction(() => document.querySelector('#script').value.length > 50);
    await control.evaluate(() => window.promptline.command('settings', { fontSize: 72 }));
    await wait(800);
    await control.screenshot({ path: path.join(out, 'promptline-control.png') });
    const browser = await chromium.launch();
    const big = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await big.goto('http://127.0.0.1:17920/prompter?role=obs');
    await big.addStyleTag({ content: '#status{display:none!important}' });
    await wait(600);
    await control.evaluate(() => window.promptline.command('forward', 4));
    await wait(800);
    await big.screenshot({ path: path.join(out, 'promptline-prompter.png') });
    await control.evaluate(() => window.promptline.command('settings', { mirrorH: true }));
    await wait(500);
    await big.screenshot({ path: path.join(out, 'promptline-mirrored.png') });
    await control.evaluate(() => window.promptline.command('settings', { mirrorH: false }));
    // Floating prompter as it looks over a desktop: a mock call window behind it.
    const scene = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await scene.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(135deg,#1e3a5f,#0f172a);font-family:system-ui;overflow:hidden">
      <div style="position:absolute;left:50%;top:0;transform:translateX(-50%);width:16px;height:16px;margin-top:6px;border-radius:50%;background:#111;border:3px solid #333"></div>
      <div style="position:absolute;left:180px;right:180px;top:330px;bottom:60px;border-radius:14px;background:#111827;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px">
        <div style="background:#334155;border-radius:10px;display:flex;align-items:end;padding:12px;color:#fff">You</div>
        <div style="background:#475569;border-radius:10px;display:flex;align-items:end;padding:12px;color:#fff">Client</div></div>
      <iframe src="http://127.0.0.1:17920/prompter?role=overlay" allowtransparency="true" style="position:absolute;left:350px;top:34px;width:900px;height:220px;border:0;background:transparent"></iframe></body>`);
    await control.evaluate(() => window.promptline.command('top'));
    await wait(1500);
    await scene.screenshot({ path: path.join(out, 'promptline-overlay.png') });
    const phone = await browser.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 });
    await phone.goto('http://127.0.0.1:17920/remote');
    await wait(800);
    await phone.screenshot({ path: path.join(out, 'promptline-phone-remote.png') });
    await browser.close();
  } finally { await app.close(); }
  console.log('SHOTS_OK');
})().catch((e) => { console.error(e); process.exit(1); });
