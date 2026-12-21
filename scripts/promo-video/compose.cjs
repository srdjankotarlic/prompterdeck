'use strict';
// Renders the promo video frame by frame: title card, the recorded scenes
// (clips/*), captions and the end card, at 1920x1080 and 30 fps, into
// frames/. Deterministic: each output frame shows the recorded frame for its
// moment. Usage: node compose.cjs [fromSecond toSecond]
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { chromium } = require(path.join(ROOT, 'node_modules', 'playwright'));
const V = process.env.PROMO_WORK || path.join(ROOT, 'marketing', 'video', 'build');
const FPS = 30;
const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8'));
const ICON = 'file://' + path.join(ROOT, 'assets', 'icon.png');

function loadClip(name) {
  const dir = path.join(V, 'clips', name);
  const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const events = JSON.parse(fs.readFileSync(path.join(dir, 'events.json'), 'utf8'));
  const marks = Object.fromEntries(events.map((e) => [e.label, e.t]));
  if (name === 'follow') marks.mic = JSON.parse(fs.readFileSync(path.join(dir, 'audio.json'), 'utf8')).micStart;
  marks.first = idx.frames[0].t;
  return { dir, frames: idx.frames, marks };
}
const clips = {};
for (const s of T.scenes) if (s.clip) clips[s.clip] = clips[s.clip] || loadClip(s.clip);

function frameAt(clip, abs) {
  const f = clip.frames;
  let lo = 0; let hi = f.length - 1;
  if (abs <= f[0].t) return path.join(clip.dir, f[0].file);
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (f[mid].t <= abs) lo = mid; else hi = mid - 1; }
  return path.join(clip.dir, f[lo].file);
}

function state(t) {
  const scenes = {};
  for (const s of T.scenes) {
    // A short dip through the background, not a crossfade of two busy screens.
    const a = Math.min(1, Math.max(0, (t - s.start) / 0.32));
    const b = Math.min(1, Math.max(0, (s.end - t) / 0.24));
    const op = s.start === 0 ? b : Math.min(a, b);
    if (op <= 0) continue;
    const st = { op, local: t - s.start };
    if (s.clip) {
      const clip = clips[s.clip];
      const abs = clip.marks[s.anchor] + (t - s.anchorAt);
      st.src = 'file://' + frameAt(clip, abs);
      st.sinceAnchor = t - s.anchorAt;
    }
    scenes[s.id] = st;
  }
  let cap = null;
  for (const c of T.captions) {
    if (t < c.from - 0.25 || t > c.to + 0.25) continue;
    cap = { text: c.text, op: Math.min(1, (t - (c.from - 0.25)) / 0.25, ((c.to + 0.25) - t) / 0.25) };
  }
  return { t, scenes, cap };
}

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{--bg:#0b0f17;--text:#f3f6fb;--dim:#a6b1c3;--accent:#ffd84d;--font:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:var(--bg)}
body{position:relative;color:var(--text);font-family:var(--font);-webkit-font-smoothing:antialiased}
.layer{position:absolute;inset:0;opacity:0}
.bg{background:radial-gradient(1100px 700px at 85% 0%,rgba(37,61,104,.55),rgba(37,61,104,0) 70%),radial-gradient(900px 600px at 0% 100%,rgba(255,216,77,.06),rgba(255,216,77,0) 70%),var(--bg)}
.full{position:absolute;inset:0;width:1920px;height:1080px}
.win{position:absolute;left:270px;top:44px;width:1380px;height:900px;border:1px solid #2b3652;border-radius:16px;overflow:hidden;box-shadow:0 34px 90px rgba(0,0,0,.65);background:#0b0f17}
.win .bar{height:38px;background:#151c2b;border-bottom:1px solid #2b3652;display:flex;align-items:center;gap:9px;padding:0 16px}
.win .bar i{width:13px;height:13px;border-radius:50%;background:#2b3652;display:block}
.win .view{position:relative;width:1380px;height:862px;overflow:hidden}
.win .view img{position:absolute;left:0;top:0;width:1380px;height:862px;transform-origin:0 0}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.brand{display:flex;align-items:center;gap:34px;font-weight:800;letter-spacing:-.03em}
.chips{display:flex;gap:18px;margin-top:46px}
.chip{display:inline-flex;align-items:center;gap:10px;background:#151c2b;border:1px solid #2b3652;border-radius:999px;padding:14px 28px;font-size:30px;font-weight:650}
.chip.y{background:var(--accent);color:#0b0f17;border-color:var(--accent)}
#cap{position:absolute;left:0;right:0;top:978px;display:flex;justify-content:center;opacity:0}
#cap span{max-width:1560px;background:rgba(8,11,18,.84);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px 34px;font-size:40px;font-weight:650;letter-spacing:-.01em;line-height:1.2;box-shadow:0 12px 40px rgba(0,0,0,.45)}
</style></head><body>
<div class="layer bg" style="opacity:1"></div>

<div class="layer" id="title"><div class="center">
  <div class="brand" style="font-size:132px"><img id="ti" src="${ICON}" style="width:190px;height:190px">PrompterDeck</div>
  <div id="tt" style="margin-top:34px;font-size:56px;font-weight:600;color:var(--dim);letter-spacing:-.015em">The teleprompter that <span style="color:var(--text)">follows your words</span></div>
  <div class="chips" id="tc"><span class="chip y">26 languages</span><span class="chip">Mac</span><span class="chip">Windows</span><span class="chip">Offline</span></div>
</div></div>

<div class="layer" id="control"><div class="win"><div class="bar"><i></i><i></i><i></i></div><div class="view"><img id="ci"></div></div></div>
${['screen', 'follow', 'call', 'slides', 'phone'].map((id) => `<div class="layer" id="${id}"><img class="full" id="${id}i"></div>`).join('')}

<div class="layer" id="end"><div class="center">
  <div class="brand" style="font-size:100px"><img src="${ICON}" style="width:150px;height:150px">PrompterDeck</div>
  <div id="e1" style="margin-top:40px;font-size:84px;font-weight:800;letter-spacing:-.03em">For Mac &amp; Windows</div>
  <div id="e2" style="margin-top:22px;font-size:42px;font-weight:600;color:var(--dim)">One payment · No subscription · Works offline</div>
  <div id="e3" style="margin-top:56px;font-size:46px;font-weight:750;color:#0b0f17;background:var(--accent);border-radius:18px;padding:18px 40px">srdjankotarlic.itch.io/prompterdeck</div>
  <div id="e4" style="margin-top:28px;font-size:32px;color:var(--dim)">Basic scrolling is free · Pro $19.95 once</div>
</div></div>

<div id="cap"><span id="capt"></span></div>
<script>
const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
const up = (el, t, at, dur = 0.7, dist = 30) => { const k = ease((t - at) / dur); el.style.opacity = k; el.style.transform = 'translateY(' + ((1 - k) * dist) + 'px)'; };
const imgs = {};
async function setSrc(id, src) {
  const el = document.getElementById(id);
  if (imgs[id] === src) return;
  imgs[id] = src;
  el.src = src;
  try { await el.decode(); } catch (e) {}
}
window.render = async (s) => {
  const jobs = [];
  for (const id of ['title', 'control', 'screen', 'follow', 'call', 'slides', 'phone', 'end']) {
    const sc = s.scenes[id];
    document.getElementById(id).style.opacity = sc ? sc.op : 0;
    if (!sc) continue;
    if (sc.src) jobs.push(setSrc(id === 'control' ? 'ci' : id + 'i', sc.src));
  }
  const ti = s.scenes.title;
  if (ti) {
    const k = ease(ti.local / 0.9);
    const icon = document.getElementById('ti');
    icon.style.transform = 'scale(' + (0.6 + 0.4 * k) + ') rotate(' + ((1 - k) * -8) + 'deg)';
    icon.style.opacity = k;
    up(document.getElementById('tt'), ti.local, 0.6);
    up(document.getElementById('tc'), ti.local, 1.1);
    document.querySelector('#title .center').style.transform = 'scale(' + (1 + ti.local * 0.008) + ')';
  }
  const co = s.scenes.control;
  if (co) {
    // Close on the editor while typing, then out to the whole window once the script is in.
    const k = ease((co.sinceAnchor - 1.3) / 1.4);
    const z = 1.28 - 0.28 * k;
    const x = 0; const y = 0;
    document.getElementById('ci').style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + z + ')';
  }
  for (const id of ['screen', 'follow', 'call', 'slides', 'phone']) {
    const sc = s.scenes[id];
    if (sc) document.getElementById(id + 'i').style.transform = 'scale(' + (1 + 0.012 * sc.local / 8) + ')';
  }
  const en = s.scenes.end;
  if (en) {
    up(document.getElementById('e1'), en.local, 0.3);
    up(document.getElementById('e2'), en.local, 0.8);
    up(document.getElementById('e3'), en.local, 1.4);
    up(document.getElementById('e4'), en.local, 2.0);
  }
  const cap = document.getElementById('cap');
  if (s.cap) { document.getElementById('capt').textContent = s.cap.text; cap.style.opacity = s.cap.op; cap.style.transform = 'translateY(' + ((1 - s.cap.op) * 12) + 'px)'; }
  else cap.style.opacity = 0;
  await Promise.all(jobs);
};
</script></body></html>`;

(async () => {
  const from = Number(process.argv[2] || 0);
  const to = Number(process.argv[3] || T.duration);
  const out = path.join(V, 'frames');
  if (!process.argv[2]) { fs.rmSync(out, { recursive: true, force: true }); }
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(V, '_compose.html');
  fs.writeFileSync(file, HTML);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('file://' + file);
  await page.evaluate(() => document.fonts.ready);
  const n0 = Math.round(from * FPS); const n1 = Math.round(to * FPS);
  const started = Date.now();
  for (let n = n0; n < n1; n++) {
    await page.evaluate((s) => window.render(s), state(n / FPS));
    await page.screenshot({ path: path.join(out, `${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 });
    if (n % 150 === 0) console.log(`frame ${n} (${(n / FPS).toFixed(1)} s) ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
  await browser.close();
  console.log('COMPOSE_OK');
})().catch((e) => { console.error(e); process.exit(1); });
