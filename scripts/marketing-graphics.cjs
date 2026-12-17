'use strict';
// Builds the marketing images from the real screenshots in marketing/shots
// (made by `npm run screenshots`). One style for all of them: PrompterDeck navy,
// white type, the yellow reading-line accent, and real app screens in simple
// frames. Renders at 2x, then scripts/marketing-finish.py writes the final
// sizes to docs/img and marketing/.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const { chromium } = require('playwright');
const shots = path.resolve(process.argv[2] || path.join(ROOT, 'marketing', 'shots'));
const out = path.resolve(process.argv[3] || path.join(ROOT, 'marketing', 'render'));
const ICON = path.join(ROOT, 'assets', 'icon.png');
const img = (name) => 'file://' + path.join(shots, name);

const CSS = `
:root{--bg:#0b0f17;--line:#263044;--text:#f3f6fb;--dim:#a6b1c3;--accent:#ffd84d;
--font:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",Roboto,sans-serif}
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%}
body{position:relative;overflow:hidden;color:var(--text);font-family:var(--font);-webkit-font-smoothing:antialiased;
background:radial-gradient(900px 620px at 88% 8%,rgba(37,61,104,.55),rgba(37,61,104,0) 70%),var(--bg)}
.brand{display:flex;align-items:center;gap:.32em;font-weight:800;letter-spacing:-.02em}
.brand img{width:1.25em;height:1.25em}
.chip{display:inline-flex;align-items:center;background:var(--accent);color:#0b0f17;font-weight:800;border-radius:.4em;padding:.16em .5em;letter-spacing:-.01em}
.screen{position:absolute;background:#000;border:2px solid #2b3652;border-radius:18px;overflow:hidden;box-shadow:0 28px 70px rgba(0,0,0,.6)}
.screen img{display:block;width:100%;height:100%;object-fit:cover}
.window{position:absolute;border:1px solid #2b3652;border-radius:14px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6);background:#0b0f17}
.window img{display:block;width:100%}
.monitor{position:absolute;padding:14px;background:#151c2b;border:1px solid #2b3652;border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.monitor img{display:block;width:100%;border-radius:8px}
.phone{position:absolute;padding:58px 14px 64px;background:#06080d;border:2px solid #2b3652;border-radius:48px;box-shadow:0 30px 80px rgba(0,0,0,.7)}
.phone::before{content:"";position:absolute;top:26px;left:50%;transform:translateX(-50%);width:64px;height:7px;border-radius:4px;background:#1c2333}
.phone img{display:block;width:100%;border-radius:4px}
.cap{position:absolute;left:88px;top:76px;right:88px}
.cap h1{margin:0;font-size:62px;line-height:1.08;font-weight:800;letter-spacing:-.025em}
.cap p{margin:16px 0 0;font-size:30px;line-height:1.3;color:var(--dim)}
.cap h1 b{color:var(--accent);font-weight:800}
`;

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head>
<body style="width:${w}px;height:${h}px">${body}</body></html>`;

// Banner used for the GitHub social preview (1280x640) and og:image (1200x630).
function banner(w, h, card) {
  const pad = w > 1240 ? 76 : 66;
  const cardW = w > 1240 ? 528 : 500;
  const cardH = w > 1240 ? 496 : 486;
  return page(w, h, `
  <div style="position:absolute;left:${pad}px;top:0;bottom:0;width:${w - cardW - pad * 2 - 40}px;display:flex;flex-direction:column;justify-content:center">
    <div class="brand" style="font-size:58px">${'<img src="file://' + ICON + '">'}PrompterDeck</div>
    <div style="margin-top:30px;font-size:52px;line-height:1.06;font-weight:800;letter-spacing:-.03em">Teleprompter for<br>Mac &amp; Windows</div>
    <div style="margin-top:20px;font-size:29px;line-height:1.3;color:var(--dim);text-wrap:balance">The teleprompter that follows your words.</div>
    <div style="margin-top:34px;display:flex;align-items:center;gap:18px"><span class="chip" style="font-size:34px">Free</span><span style="font-size:25px;color:var(--dim)">No account · Works offline</span></div>
  </div>
  <div class="screen" style="right:${pad}px;top:${(h - cardH) / 2}px;width:${cardW}px;height:${cardH}px"><img src="${img(card)}"></div>`);
}

const COVER = page(630, 500, `
  <div class="brand" style="position:absolute;left:30px;top:26px;font-size:50px">${'<img src="file://' + ICON + '">'}PrompterDeck</div>
  <span class="chip" style="position:absolute;right:28px;top:36px;font-size:28px">Free</span>
  <div style="position:absolute;left:32px;top:112px;font-size:30px;font-weight:750;letter-spacing:-.015em">Teleprompter for Mac &amp; Windows</div>
  <div class="screen" style="left:24px;right:24px;top:172px;height:304px;border-radius:16px"><img src="${img('card-cover.png')}"></div>`);

const HERO = page(1600, 900, `
  <div class="window" style="left:56px;top:90px;width:1150px"><img src="${img('control.png')}"></div>
  <div class="phone" style="left:1250px;top:148px;width:300px"><img src="${img('remote.png')}"></div>`);

const slide = (title, sub, body) => page(1600, 1000, `<div class="cap"><h1>${title}</h1><p>${sub}</p></div>${body}`);

const SLIDES = {
  prompter: slide('Big, clear text on any screen', 'Fullscreen on a second monitor, a TV or teleprompter glass. The yellow arrows mark the line to read.',
    `<div class="monitor" style="left:50%;transform:translateX(-50%);top:272px;width:1180px"><img src="${img('prompter.png')}"></div>`),
  control: slide('Write and run it from one window', 'Type or open a script. The preview shows exactly what the speaker sees, with the time left.',
    `<div class="window" style="left:50%;transform:translateX(-50%);top:262px;width:1240px"><img src="${img('control.png')}"></div>`),
  floating: slide('Your notes, right under the webcam', 'A see-through strip that stays on top of every window during calls and recordings.',
    `<div style="position:absolute;left:50%;transform:translateX(-50%);top:262px;width:1400px;height:800px;background:#151c2b;border:1px solid #2b3652;border-radius:30px 30px 0 0;padding:40px 20px 0;box-shadow:0 30px 80px rgba(0,0,0,.6)">
       <div style="position:absolute;top:15px;left:50%;transform:translateX(-50%);width:12px;height:12px;border-radius:50%;background:#05070b;box-shadow:0 0 0 3px #263049"></div>
       <div style="position:relative;height:100%;border-radius:6px 6px 0 0;overflow:hidden;background:linear-gradient(165deg,#243b61 0%,#16243c 55%,#0f1828 100%)">
         <img src="${img('overlay.png')}" style="position:absolute;left:50%;top:14px;transform:translateX(-50%);width:1240px">
       </div></div>`),
  phone: slide('Run it from your phone', 'Scan the QR code in PrompterDeck on the same Wi-Fi. Nothing to install on the phone.',
    `<div class="phone" style="left:115px;top:330px;width:300px"><img src="${img('remote.png')}"></div>
     <div class="monitor" style="left:485px;top:344px;width:1000px"><img src="${img('prompter.png')}"></div>`),
  mirror: slide('Mirror for teleprompter glass', 'Flip the text so the reflection in the glass reads the right way round.',
    `<div class="monitor" style="left:50%;transform:translateX(-50%);top:272px;width:1180px"><img src="${img('mirrored.png')}"></div>`)
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const jobs = [
    ['social-1280x640', 1280, 640, banner(1280, 640, 'card-social.png')],
    ['og-1200x630', 1200, 630, banner(1200, 630, 'card-og.png')],
    ['itch-cover-630x500', 630, 500, COVER],
    ['hero-1600x900', 1600, 900, HERO],
    ...Object.entries(SLIDES).map(([k, html]) => [`${k}-1600x1000`, 1600, 1000, html])
  ];
  const browser = await chromium.launch();
  for (const [name, w, h, html] of jobs) {
    const file = path.join(out, `_${name}.html`);
    fs.writeFileSync(file, html);
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.goto('file://' + file);
    await p.waitForLoadState('networkidle');
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    await p.screenshot({ path: path.join(out, `${name}@2x.png`) });
    await p.close();
    fs.unlinkSync(file);
    console.log(name);
  }
  await browser.close();
  execFileSync('python3', [path.join(__dirname, 'marketing-finish.py'), out, ROOT], { stdio: 'inherit' });
})().catch((e) => { console.error(e); process.exit(1); });
