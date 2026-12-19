'use strict';
// Records the scenes of the PrompterDeck promo video from the real app, with
// demo scripts. The app's windows stay invisible (screenshot-app), so nothing
// on this computer's screens is captured: only the app's own pages, through
// Chrome's screencast. Each scene goes to clips/<name>/ as JPEG frames with
// wall-clock times (index.json) and marks (events.json).
// Usage: node record.cjs [scene ...]   scenes: control screen follow call slides phone
// Needs build/audio/speaker-16000.wav from voices.py. See marketing/video/README.md.
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { _electron: electron, chromium } = require(path.join(ROOT, 'node_modules', 'playwright'));
const WebSocket = require(path.join(ROOT, 'node_modules', 'ws'));
const { makePptx } = require(path.join(ROOT, 'test', 'pptx-fixture.cjs'));
const V = process.env.PROMO_WORK || path.join(ROOT, 'marketing', 'video', 'build');
// The speech model: PROMO_MODELS_DIR, else the one PrompterDeck already downloaded,
// else build/models (the app downloads it there once, about 1.5 GB).
const APP_SPEECH = path.join(os.homedir(), 'Library', 'Application Support', 'PrompterDeck', 'Speech');
const MODELS = process.env.PROMO_MODELS_DIR ||
  (fs.existsSync(path.join(APP_SPEECH, 'onnx-community', 'whisper-large-v3-turbo')) ? APP_SPEECH : path.join(V, 'models'));
const PORT = 17941;
const BASE = `http://127.0.0.1:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const want = process.argv.slice(2);
const run = (name) => !want.length || want.includes(name);

const SPEECH = {
  title: 'Community evening',
  text: `# Welcome
Good evening, and thank you for coming. Tonight is all about the people who make our city a better place to live.

[Smile · pause]

Let me start with a short story about our volunteers.

# The volunteers
Last spring, twelve volunteers opened a free reading room for the children in our neighbourhood.
Every Saturday they read, played and did homework together, and by summer more than eighty children came every week.

# Thank you
Before we begin, a big thank you to everyone who helped tonight. Please welcome our first speaker.
`
};

const CALL = {
  title: 'Monday update',
  text: `# Hello
Hi everyone, thanks for joining.
I have three quick updates for you this week.

[Look at the camera · slow down]

First, the new website goes live on Thursday.
Second, we need your feedback by Wednesday.
And third, the team lunch moves to Friday.
`
};

const SLIDES = [
  { id: 256, title: 'Welcome', notes: 'Good morning, everyone.\nToday I will show you how our first year went, and what comes next.' },
  { id: 257, title: 'Our first year', notes: 'We started with three people and one small office.\nTwelve months later we are twenty, with customers in nine countries.' },
  { id: 258, title: 'What comes next', notes: 'Next year we open a second office and launch our mobile app.\n[Click for the timeline]\nThank you, and now your questions.' }
];

const STAGE_CSS = `
:root{--bg:#0b0f17;--line:#263044;--text:#f3f6fb;--dim:#a6b1c3;--accent:#ffd84d;--font:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}html,body{margin:0;width:1920px;height:1080px;overflow:hidden}
body{position:relative;color:var(--text);font-family:var(--font);-webkit-font-smoothing:antialiased;
background:radial-gradient(1100px 700px at 85% 0%,rgba(37,61,104,.55),rgba(37,61,104,0) 70%),var(--bg)}
iframe{border:0;display:block;background:transparent}
.monitor{position:absolute;padding:16px;background:#151c2b;border:1px solid #2b3652;border-radius:24px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.monitor .glass{position:relative;overflow:hidden;border-radius:8px;background:#000}
.monitor .glass iframe{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0}
.stand{position:absolute;width:220px;height:70px;background:linear-gradient(#151c2b,#0f1522);border:1px solid #2b3652;border-top:0;border-radius:0 0 14px 14px}
.phone{position:absolute;padding:62px 14px 66px;background:#06080d;border:2px solid #2b3652;border-radius:52px;box-shadow:0 30px 80px rgba(0,0,0,.7)}
.phone::before{content:"";position:absolute;top:28px;left:50%;transform:translateX(-50%);width:70px;height:8px;border-radius:4px;background:#1c2333}
.phone .glass{position:relative;overflow:hidden;border-radius:6px}
.chip{display:inline-flex;align-items:center;gap:10px;background:#151c2b;border:1px solid #2b3652;border-radius:999px;padding:12px 20px;font-size:24px;font-weight:650;color:var(--text)}
.chip b{color:var(--accent);font-size:16px}
`;

const stage = (body, script = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${STAGE_CSS}</style></head><body>${body}<script>${script}</script></body></html>`;

// A prompter screen in a monitor frame: an iframe the size of a 1080p screen, scaled.
const monitor = (x, y, w, role = 'obs', extra = '', stand = true) => {
  const scale = w / 1920;
  const h = Math.round(1080 * scale);
  return `<div class="monitor" style="left:${x - 16}px;top:${y - 16}px"><div class="glass" style="width:${w}px;height:${h}px">
    <iframe src="${BASE}/prompter?role=${role}${extra}" style="transform:scale(${scale})"></iframe></div></div>
    ${stand ? `<div class="stand" style="left:${x + w / 2 - 110}px;top:${y + h + 16}px"></div>` : ''}`;
};

async function screencast(page, name, { width = 1920, height = 1080, dsf = 0 } = {}) {
  const dir = path.join(V, 'clips', name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const events = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
    frames.push({ t: metadata.timestamp, file });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  if (dsf) await cdp.send('Emulation.setDeviceMetricsOverride', { width: width / dsf, height: height / dsf, deviceScaleFactor: dsf, mobile: false });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  const started = Date.now() / 1000;
  return {
    mark(label) { events.push({ t: Date.now() / 1000, label }); console.log(`  ${name}: ${label}`); },
    async stop() {
      await cdp.send('Page.stopScreencast');
      await wait(200);
      fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ started, frames }, null, 1));
      fs.writeFileSync(path.join(dir, 'events.json'), JSON.stringify(events, null, 1));
      const fps = frames.length / Math.max(0.1, frames[frames.length - 1].t - frames[0].t);
      console.log(`  ${name}: ${frames.length} frames, ${fps.toFixed(1)} fps`);
    }
  };
}

(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-video-'));
  const feed = path.join(userData, 'powerpoint-feed.txt');
  const deck = path.join(userData, 'Company update.pptx');
  makePptx(deck, SLIDES);
  fs.writeFileSync(feed, 'none\n');
  const app = await electron.launch({
    executablePath: require(path.join(ROOT, 'node_modules', 'electron')),
    args: [path.join(ROOT, 'scripts', 'screenshot-app')],
    env: {
      ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: String(PORT), PROMPTLINE_APP_DIR: ROOT, PROMPTLINE_NO_AUTO_DOWNLOAD: '1',
      PROMPTLINE_TEST_MIC: '1', PROMPTLINE_FAKE_MIC: path.join(V, 'audio', 'speaker-16000.wav'),
      PROMPTLINE_MODELS_DIR: MODELS, PROMPTLINE_FAKE_POWERPOINT: feed
    }
  });
  const browser = await chromium.launch();
  // Hub events, with the time they arrived.
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?role=remote`);
  let speechState = '';
  let readyAt = 0;
  ws.on('message', (d) => {
    const m = JSON.parse(String(d));
    const st = m.speech && m.speech.state;
    if (st && st !== speechState) { speechState = st; if (st === 'ready' && !readyAt) readyAt = Date.now() / 1000; }
  });
  try {
    const control = await app.firstWindow();
    await control.waitForFunction(() => window.promptline && document.querySelector('#script'));
    const cmd = (c, v) => control.evaluate(([c, v]) => window.promptline.command(c, v), [c, v]);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900));
    await cmd('settings', { fontSize: 72, speed: 3, speechLanguage: 'auto', overlayOpacity: 0.85, overlayFontScale: 0.5, followSlides: false });
    await wait(800);

    if (run('control')) {
      // Step by step at 2x: type a key, let it paint, take a sharp still, and
      // give it the time it would have had at a real typing pace.
      console.log('control');
      await cmd('script', { title: SPEECH.title, text: '' });
      await wait(1200);
      const dir = path.join(V, 'clips', 'control');
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const cdp = await control.context().newCDPSession(control);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
      await wait(600);
      const frames = [];
      const events = [];
      const snap = async (t) => {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
        const file = `${String(frames.length).padStart(5, '0')}.jpg`;
        fs.writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
        frames.push({ t, file });
      };
      await control.click('#script');
      await wait(300);
      await snap(0);
      let t = 0.9;
      events.push({ t, label: 'typing' });
      for (const ch of '# Welcome\n') {
        if (ch === '\n') await control.keyboard.press('Enter'); else await control.keyboard.type(ch);
        await wait(140);
        await snap(t);
        t += 0.075;
      }
      t += 0.35;
      events.push({ t, label: 'paste' });
      await control.keyboard.insertText(SPEECH.text.slice('# Welcome\n'.length));
      await wait(250);
      await snap(t);
      await wait(900);
      await snap(t + 0.5);
      events.push({ t: t + 6, label: 'end' });
      fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ started: 0, frames }, null, 1));
      fs.writeFileSync(path.join(dir, 'events.json'), JSON.stringify(events, null, 1));
      await cdp.send('Emulation.clearDeviceMetricsOverride');
      console.log(`  control: ${frames.length} stills`);
    }

    // The rest use the full speech.
    await cmd('script', SPEECH);
    await wait(1200);

    const newStage = async (html) => {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      await page.setContent(html);
      await page.waitForLoadState('networkidle');
      for (const f of page.frames()) await f.addStyleTag({ content: '#status{display:none!important}' }).catch(() => {});
      await wait(1500);
      return page;
    };

    if (run('screen')) {
      console.log('screen');
      await cmd('top');
      await cmd('settings', { speed: 5 });
      const page = await newStage(stage(monitor(270, 70, 1380)));
      const rec = await screencast(page, 'screen');
      await wait(800);
      rec.mark('play');
      await cmd('play');
      await wait(4200);
      rec.mark('mirror');
      await cmd('settings', { mirrorH: true });
      await wait(3800);
      rec.mark('end');
      await rec.stop();
      await cmd('pause');
      await cmd('settings', { mirrorH: false });
      await page.close();
    }

    if (run('follow')) {
      console.log('follow');
      await cmd('top');
      await cmd('settings', { speed: 3 });
      const page = await newStage(stage(`${monitor(220, 50, 1480, 'obs', '', false)}
        <div id="hears" style="position:absolute;left:220px;right:220px;top:912px;display:flex;align-items:center;gap:18px;font-size:30px;color:#a6b1c3;opacity:0;transition:opacity .4s">
          <span style="display:inline-flex;align-items:center;gap:10px;background:#1b2a1f;border:1px solid #2f6b40;color:#7ee2a0;border-radius:999px;padding:8px 18px;font-weight:700;font-size:24px">● Listening</span>
          <span>Hears: <q id="heard" style="color:#f3f6fb"></q></span></div>`,
        `const ws=new WebSocket('ws://127.0.0.1:${PORT}/ws?role=remote');
         ws.onmessage=(e)=>{const m=JSON.parse(e.data); if(m.type==='heard'&&m.text&&/\\p{L}{2}/u.test(m.text)){document.getElementById('hears').style.opacity=1;document.getElementById('heard').textContent=m.text.trim();}};`));
      const rec = await screencast(page, 'follow');
      await wait(600);
      rec.mark('wordsOn');
      readyAt = 0;
      await cmd('settings', { wordFollow: true });
      for (let i = 0; i < 600 && !readyAt; i++) await wait(50);
      await cmd('play');
      rec.mark('play');
      console.log(`  mic ready at ${readyAt}`);
      fs.writeFileSync(path.join(V, 'clips', 'follow', 'audio.json'), JSON.stringify({ micStart: readyAt - 0.05 }));
      await wait(20000);
      rec.mark('end');
      await rec.stop();
      await cmd('pause');
      await cmd('settings', { wordFollow: false });
      await page.close();
    }

    if (run('call')) {
      console.log('call');
      await cmd('script', CALL);
      await cmd('settings', { speed: 3 });
      await wait(800);
      await cmd('top');
      const tile = (name, hue, x, y) => `<div style="position:absolute;left:${x}px;top:${y}px;width:600px;height:330px;border-radius:18px;overflow:hidden;background:linear-gradient(160deg,hsl(${hue},35%,26%),hsl(${hue + 30},30%,14%))">
        <div style="position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);width:130px;height:130px;border-radius:50%;background:hsl(${hue},45%,62%);display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:800;color:#0b0f17">${name[0]}</div>
        <div style="position:absolute;left:18px;bottom:14px;font-size:22px;font-weight:600;background:rgba(0,0,0,.45);padding:4px 12px;border-radius:8px">${name}</div></div>`;
      const page = await newStage(stage(`
        <div style="position:absolute;left:150px;top:40px;width:1620px;height:940px;background:#151c2b;border:1px solid #2b3652;border-radius:34px 34px 0 0;padding:44px 22px 0;box-shadow:0 30px 80px rgba(0,0,0,.6)">
          <div style="position:absolute;top:16px;left:50%;transform:translateX(-50%);width:14px;height:14px;border-radius:50%;background:#05070b;box-shadow:0 0 0 3px #263049"></div>
          <div style="position:relative;height:100%;border-radius:8px 8px 0 0;overflow:hidden;background:#10151f">
            ${tile('Maria', 200, 168, 210)}${tile('Alex', 20, 808, 210)}${tile('Sam', 280, 168, 560)}${tile('You', 140, 808, 560)}
            <div style="position:absolute;left:0;right:0;bottom:0;height:0"></div>
            <iframe src="${BASE}/prompter?role=overlay" style="position:absolute;left:50%;top:10px;transform:translateX(-50%);width:900px;height:250px"></iframe>
          </div></div>`));
      const rec = await screencast(page, 'call');
      await wait(800);
      rec.mark('play');
      await cmd('play');
      await wait(8000);
      rec.mark('end');
      await rec.stop();
      await cmd('pause');
      await page.close();
    }

    if (run('slides')) {
      console.log('slides');
      await cmd('settings', { followSlides: true, autoLoadShow: true, pauseAtSlideEnd: true, slideTitles: true, showOpens: 'none', speed: 3 });
      fs.writeFileSync(feed, `show\t1\t256\t3\t${deck}\n`);
      await wait(2500);
      const slideHtml = SLIDES.map((s, i) => `<div class="slide" data-n="${i + 1}" style="position:absolute;inset:0;display:${i ? 'none' : 'flex'};flex-direction:column;justify-content:center;padding:0 70px;background:linear-gradient(135deg,#f6f2ea,#e9e2d3);color:#1d2433">
        <div style="font-size:22px;letter-spacing:.2em;text-transform:uppercase;color:#9a6b1f;font-weight:700">Company update</div>
        <div style="font-size:64px;font-weight:800;letter-spacing:-.02em;margin-top:14px">${s.title}</div>
        <div style="width:120px;height:8px;background:#e0a526;border-radius:4px;margin-top:26px"></div></div>`).join('');
      const page = await newStage(stage(`
        <div style="position:absolute;left:90px;top:190px;font-size:24px;font-weight:700;letter-spacing:.14em;color:#a6b1c3">SLIDE SHOW</div>
        <div style="position:absolute;left:90px;top:240px;width:820px;height:461px;border-radius:12px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6)">${slideHtml}</div>
        <div id="count" style="position:absolute;left:90px;top:730px;font-size:26px;color:#a6b1c3">Slide 1 of 3</div>
        <div style="position:absolute;left:1010px;top:190px;font-size:24px;font-weight:700;letter-spacing:.14em;color:#a6b1c3">PROMPTER · YOUR NOTES</div>
        ${monitor(1010, 240, 820)}`,
        `window.go=(n)=>{document.querySelectorAll('.slide').forEach(s=>s.style.display=s.dataset.n==n?'flex':'none');document.getElementById('count').textContent='Slide '+n+' of 3';};`));
      const rec = await screencast(page, 'slides');
      await wait(2600);
      for (const n of [2, 3]) {
        rec.mark(`slide${n}`);
        fs.writeFileSync(feed, `show\t${n}\t${SLIDES[n - 1].id}\t3\t${deck}\n`);
        await page.evaluate((n) => window.go(n), n);
        await wait(2800);
      }
      rec.mark('end');
      await rec.stop();
      fs.writeFileSync(feed, 'none\n');
      await cmd('settings', { followSlides: false });
      await page.close();
    }

    if (run('phone')) {
      console.log('phone');
      await cmd('script', SPEECH);
      await cmd('settings', { speed: 5 });
      await wait(800);
      await cmd('top');
      const page = await newStage(stage(`
        <div class="phone" style="left:150px;top:110px"><div class="glass" style="width:375px;height:700px"><iframe id="remote" src="${BASE}/remote" style="width:375px;height:700px"></iframe></div></div>
        ${monitor(700, 130, 1080, 'obs', '', false)}
        <div style="position:absolute;left:684px;top:790px;display:flex;gap:14px;width:1112px;justify-content:space-between">
          <span class="chip"><b>●</b> Phone remote</span><span class="chip"><b>●</b> Clicker</span><span class="chip"><b>●</b> Shortcuts</span><span class="chip"><b>●</b> Stream Deck</span><span class="chip"><b>●</b> OBS</span></div>`));
      const rec = await screencast(page, 'phone');
      await wait(1200);
      const remote = page.frames().find((f) => f.url().includes('/remote'));
      const playBtn = await remote.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => /play/i.test(x.textContent + (x.title || '') + (x.id || '')));
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, text: b.textContent.trim(), id: b.id };
      });
      console.log('  play button', playBtn);
      const iframe = await page.$('#remote');
      const box = await iframe.boundingBox();
      rec.mark('tap');
      if (playBtn) await page.mouse.click(box.x + playBtn.x, box.y + playBtn.y); else await cmd('play');
      await wait(3000);
      const faster = await remote.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find((x) => /faster|\+|speed up/i.test(x.textContent + (x.title || '') + (x.id || '') + (x.getAttribute('aria-label') || '')));
        if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      if (faster) { rec.mark('faster'); await page.mouse.click(box.x + faster.x, box.y + faster.y); }
      await wait(3500);
      rec.mark('end');
      await rec.stop();
      await cmd('pause');
      await page.close();
    }
  } finally {
    ws.close();
    await browser.close();
    await app.close();
    fs.rmSync(userData, { recursive: true, force: true });
  }
  console.log('RECORD_OK');
})().catch((e) => { console.error(e); process.exit(1); });
