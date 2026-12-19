'use strict';
// Takes the marketing screenshots from the real PrompterDeck app with demo scripts.
// The app's windows stay invisible (see screenshot-app/main.cjs), so nothing on
// this computer's screens is shown or captured: only the app's own pages.
// Output: marketing/shots/*.png at 2x. Then run `npm run graphics`.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { _electron: electron, chromium } = require('playwright');
const out = process.argv[2] || path.join(ROOT, 'marketing', 'shots');
const PORT = 17931;
const BASE = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const STAGE = {
  title: 'Spring charity concert',
  text: `# Welcome
Good evening, and welcome to our spring charity concert.
Thank you all for being here tonight.

[Smile · wait for the applause]

Every ticket you bought tonight goes straight to the new children's library on Elm Street.

# Our first performers
They have rehearsed every Thursday since January.
Please give a warm welcome to the City Youth Choir!

[Lights down · choir walks on]

# Thank you
Before you go, one last number: together, you raised more than twelve thousand dollars.
Thank you, and safe travels home.
`
};

const CALL = {
  title: 'Monday update',
  text: `# Hello
Hi everyone, thanks for joining.
I have three quick updates for you this week.

[Look at the camera · slow down]

First, the new website goes live on Thursday.

# Next steps
Second, we need your feedback by Wednesday.
And third, the team lunch is moved to Friday.
`
};

// Fraction that puts the first line of block b in the middle of this view's reading line.
function centreOn(view, b) {
  return view.evaluate((b) => {
    const content = document.getElementById('content');
    const el = content.children[b];
    const size = parseFloat(content.style.fontSize) * parseFloat(content.style.lineHeight);
    const marker = parseFloat(document.getElementById('marker').style.top);
    const pos = el.offsetTop + size / 2 - marker;
    return pos / Math.max(1, content.scrollHeight - window.innerHeight);
  }, b);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-shots-'));
  const app = await electron.launch({
    executablePath: require('electron'),
    args: [path.join(__dirname, 'screenshot-app')],
    env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: String(PORT), PROMPTLINE_APP_DIR: ROOT, PROMPTLINE_TEST_MIC: '1', PROMPTLINE_NO_AUTO_DOWNLOAD: '1' }
  });
  const browser = await chromium.launch();
  const shot = async (page, name, opts = {}) => { await page.screenshot({ path: path.join(out, `${name}.png`), ...opts }); console.log(name); };
  try {
    const control = await app.firstWindow();
    await control.waitForFunction(() => window.promptline && document.querySelector('#script').value.length > 20);
    const cmd = (c, v) => control.evaluate(([c, v]) => window.promptline.command(c, v), [c, v]);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900));
    await cmd('script', STAGE);
    await cmd('settings', { fontSize: 72, speed: 4 });
    await wait(1200);
    const preview = control.frames().find((f) => f.url().includes('role=preview'));
    await cmd('seek', await centreOn(preview, 1));
    await wait(1500);
    await shot(control, 'control');

    // A prompter page at a given size, as on a second monitor or in an OBS dock.
    const prompter = async (name, w, h, dsf, fontSize, extra) => {
      await cmd('settings', { fontSize, mirrorH: false, ...extra });
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
      await page.goto(`${BASE}/prompter?role=obs`);
      await page.addStyleTag({ content: '#status{display:none!important}' });
      await wait(1200);
      await cmd('seek', await centreOn(page, 1));
      await wait(1500);
      await shot(page, name);
      return page;
    };
    const big = await prompter('prompter', 1920, 1080, 2, 72);
    await cmd('settings', { mirrorH: true });
    await wait(900);
    await shot(big, 'mirrored');
    await big.close();
    await (await prompter('card-social', 528, 496, 4, 44)).close();
    await (await prompter('card-og', 500, 486, 4, 44)).close();
    await (await prompter('card-cover', 582, 300, 4, 40)).close();
    await cmd('settings', { fontSize: 72, mirrorH: false });

    // Phone remote, in a phone browser.
    const phone = await browser.newPage({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await phone.goto(`${BASE}/remote`);
    await wait(1500);
    await shot(phone, 'remote');
    await phone.close();

    // Floating prompter with a video-call script, transparent like the real window.
    await cmd('script', CALL);
    await cmd('settings', { overlayOpacity: 0.85, overlayFontScale: 0.5 });
    await wait(800);
    const overlay = await browser.newPage({ viewport: { width: 900, height: 260 }, deviceScaleFactor: 2 });
    await overlay.goto(`${BASE}/prompter?role=overlay`);
    await wait(1200);
    await cmd('seek', await centreOn(overlay, 1));
    await wait(1500);
    await shot(overlay, 'overlay', { omitBackground: true });
  } finally {
    await browser.close();
    await app.close();
    fs.rmSync(userData, { recursive: true, force: true });
  }
  console.log('SHOTS_OK');
})().catch((e) => { console.error(e); process.exit(1); });
