'use strict';
// Plain frames for real screenshots: a Mac window, a display, a laptop, a phone and a tablet on an empty background.
// Every picture is an HTML page rendered in Chrome. Sizes are in points of the canvas.
const fs = require('fs');
const path = require('path');
const mime = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.webp': 'webp', '.svg': 'svg+xml', '.png': 'png' };
const data = (file) => `data:image/${mime[path.extname(file).toLowerCase()]};base64,${fs.readFileSync(file).toString('base64')}`;
const LIGHT = '#f6f6f6', DARK = '#0c0c0c';
const CSS = `*{box-sizing:border-box}body{margin:0;position:relative;overflow:hidden;font-family:-apple-system,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased}
.f{position:absolute;transform-origin:0 0}.f img{display:block}
.mac{border-radius:13px;box-shadow:0 0 0 1px #0003,0 34px 80px #0000004d,0 8px 20px #0000001f;background:#29292b}.mac>img{border-radius:13px}
.mac.barred>img{border-radius:0 0 13px 13px}.bar{height:32px;border-radius:13px 13px 0 0;background:linear-gradient(#323234,#2b2b2d);border-bottom:1px solid #000;color:#dededf;font-weight:600;font-size:13px;line-height:32px;text-align:center}
.mac i{position:absolute;width:12px;height:12px;border-radius:50%}
.display{background:#060607;border-radius:22px;box-shadow:0 0 0 3px #a4a5aa,0 0 0 4px #77787d,0 40px 90px #00000055,0 10px 24px #00000026}.display>img{border-radius:6px}
.laptop{background:#060607;border-radius:26px 26px 0 0;box-shadow:0 0 0 3px #a4a5aa,0 0 0 4px #77787d}.laptop>.s{position:relative;overflow:hidden;border-radius:12px 12px 0 0}.laptop>.s>img{position:absolute;left:0;top:0}
.laptop>.n{position:absolute;left:50%;top:0;width:150px;height:30px;margin-left:-75px;background:#060607;border-radius:0 0 11px 11px;z-index:3}.laptop>.n:after{content:"";position:absolute;left:71px;top:9px;width:9px;height:9px;border-radius:50%;background:#1d2433;box-shadow:0 0 0 2px #14161b}
.laptop>.b{position:absolute;left:-105px;right:-105px;bottom:-26px;height:27px;background:linear-gradient(#e3e4e7,#c3c4c8 42%,#8d8e93);border-radius:3px 3px 16px 16px/3px 3px 20px 20px;box-shadow:0 34px 60px #00000052,0 10px 16px #00000026}
.laptop>.b:after{content:"";position:absolute;left:50%;top:0;width:210px;margin-left:-105px;height:10px;border-radius:0 0 10px 10px;background:linear-gradient(#a6a7ab,#d0d1d4)}
.phone{padding:13px;background:#060607;border-radius:62px;box-shadow:0 0 0 3px #9b9ca1,0 0 0 4px #6d6e73,0 40px 90px #00000066,0 10px 24px #0003}.phone>.s{position:relative;overflow:hidden;border-radius:49px}.phone>.s:after{content:"";position:absolute;left:50%;top:12px;width:112px;height:32px;margin-left:-56px;border-radius:20px;background:#000}
.pad{padding:32px;background:#050506;border-radius:58px;box-shadow:0 0 0 3px #8e8e93,0 40px 90px #00000066,0 10px 24px #0003}.pad>img{border-radius:26px}
.dark .mac{box-shadow:0 0 0 1px #ffffff33}.dark .display,.dark .laptop,.dark .phone,.dark .pad{box-shadow:0 0 0 3px #59595d,0 0 0 4px #2f2f31}.dark .laptop>.b{background:linear-gradient(#a9aaae,#838488 42%,#4c4d51);box-shadow:none}.dark .laptop>.b:after{background:linear-gradient(#6b6c70,#8f9094)}
.t{position:absolute;color:#1d1d1f}.t b{display:block;font-weight:600;line-height:1.05;letter-spacing:-.018em}.t span{display:block;color:#6e6e73;font-weight:400;line-height:1.25}.dark .t{color:#f5f5f7}.dark .t span{color:#a1a1a6}`;
const box = (cls, { x, y, w }, full, style, inner) => `<div class="f ${cls}" style="left:${x}px;top:${y}px;transform:scale(${w / full});${style}">${inner}</div>`;
const lights = (top) => ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => `<i style="top:${top}px;left:${14 + i * 20}px;background:${c}"></i>`).join('');
// pw × ph: the size of the screenshot in points.
const mac = ({ img, pw, ph, title, inset = 20, ...at }) => box('mac' + (title === undefined ? '' : ' barred'), at, pw, `width:${pw}px`,
  title === undefined ? `<img src="${img}" style="width:${pw}px;height:${ph}px">${lights(inset)}` : `<div class="bar">${title}</div>${lights(10)}<img src="${img}" style="width:${pw}px;height:${ph}px">`);
const display = ({ img, pw = 1920, ph = 1080, ...at }) => box('display', at, pw + 48, `width:${pw + 48}px;padding:24px`, `<img src="${img}" style="width:${pw}px;height:${ph}px">`);
// layers: extra pictures on the laptop's screen, [img, x, y, width, height].
const laptop = ({ img, pw = 1512, ph = 982, layers = [], ...at }) => box('laptop', at, pw + 36, `width:${pw + 36}px;padding:18px 18px 20px`,
  `<div class="n" style="margin-top:18px"></div><div class="s" style="width:${pw}px;height:${ph}px"><img src="${img}" style="width:${pw}px;height:${ph}px;object-fit:cover">${layers.map(([src, x, y, w, h]) => `<img src="${src}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">`).join('')}</div><div class="b"></div>`);
const phone = ({ img, pw = 390, ph = 844, ...at }) => box('phone', at, pw + 26, `width:${pw + 26}px`, `<div class="s"><img src="${img}" style="width:${pw}px;height:${ph}px"></div>`);
const pad = ({ img, pw = 1112, ph = 834, ...at }) => box('pad', at, pw + 64, `width:${pw + 64}px`, `<img src="${img}" style="width:${pw}px;height:${ph}px">`);
const words = ({ x = 0, y, w, name, line, big, small, align = 'center' }) => `<div class="t" style="left:${x}px;top:${y}px;width:${w}px;text-align:${align}"><b style="font-size:${big}px">${name}</b>${line ? `<span style="font-size:${small}px;margin-top:${Math.round(big * 0.14)}px">${line}</span>` : ''}</div>`;
const page = ({ w, h, dark, back, body }) => `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body class="${dark ? 'dark' : ''}" style="width:${w}px;height:${h}px;background:${back || (dark ? DARK : LIGHT)}">${body}</body>`;
// Renders a list of { w, h, scale, body, dark } and gives each PNG to its save function.
async function render(browser, list) {
  await Promise.all(list.map(async (p) => {
    const context = await browser.newContext({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.scale || 2 }), tab = await context.newPage();
    await tab.setContent(page(p), { waitUntil: 'load' }); await tab.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await p.save(await tab.screenshot()); await context.close();
  }));
}
module.exports = { data, mac, display, laptop, phone, pad, words, render, LIGHT, DARK };
