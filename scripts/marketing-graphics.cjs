'use strict';
// Puts the real screenshots from marketing/shots (`npm run screenshots`) on plain black, the colour of the website.
// docs/img: the website and the README. marketing: itch.io cover and GitHub social preview.
// marketing/render: pictures for the shop pages (not in git).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { chromium } = require('playwright');
const { data, mac, display, laptop, phone, words, render } = require('./frames.cjs');
const ROOT = path.join(__dirname, '..');
const shots = path.join(ROOT, 'marketing', 'shots'), site = path.join(ROOT, 'docs', 'img'), marketing = path.join(ROOT, 'marketing'), shops = path.join(marketing, 'render');
fs.mkdirSync(shops, { recursive: true });
const shot = Object.fromEntries(fs.readdirSync(shots).filter((f) => f.endsWith('.png')).map((f) => [f.slice(0, -4), data(path.join(shots, f))]));
const evening = data(path.join(__dirname, 'sample-pictures', 'evening.jpg')), slide = data(path.join(__dirname, 'sample-pictures', 'slide-2.jpg'));
const app = (x, y, w, img = shot['control-slides']) => mac({ img, pw: 1360, ph: 1010, title: 'PrompterDeck', x, y, w });
const screen = (x, y, w, img = shot.prompter) => display({ img, x, y, w });
const remote = (x, y, w) => phone({ img: shot.remote, x, y, w });
const strip = (x, y, w) => laptop({ img: evening, x, y, w, layers: [[shot.overlay, 326, 40, 860, 236]] });
const line = 'The teleprompter that follows your words.';
const square = (x, y, w) => display({ img: shot['prompter-square'], pw: 1024, ph: 768, x, y, w });
// The title card of the film, and the picture that links to it on GitHub and itch.io.
const card = words({ y: 60, w: 1600, name: 'PrompterDeck', line, big: 92, small: 40 }) + screen(250, 284, 1100, shot['prompter-small']);
const film = words({ y: 48, w: 1600, name: 'PrompterDeck', line, big: 88, small: 38 }) + '<div class="t" style="left:0;top:216px;width:1600px;text-align:center;font-size:32px;font-weight:500"><svg viewBox="0 0 40 40" width="44" style="vertical-align:-12px;margin-right:14px"><circle cx="20" cy="20" r="20" fill="#f5f5f7"/><path d="M15.500 12v16l13-8z" fill="#0c0c0c"/></svg>Watch it for one minute</div>' + screen(250, 306, 1100, shot['prompter-small']);

const png = (file, width) => (b) => sharp(b).resize(width).png({ palette: true, quality: 92, effort: 8 }).toFile(file);
const jpg = (file, width, quality = 90) => (b) => sharp(b).resize(width).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(file);
const webp = (name, ...widths) => (b) => Promise.all(widths.map((w) => sharp(b).resize(w).webp({ quality: 90 }).toFile(path.join(site, `${name}-${w}.webp`))));
const both = (name, ...rest) => async (b) => { await Promise.all([png(path.join(site, `prompterdeck-${name}.png`), 1600)(b), webp(`prompterdeck-${name}`, 1600, 3200)(b), ...rest.map((f) => f(b))]); };

const pictures = [
  // The program: the operator's window and the phone.
  { w: 1600, h: 1120, body: app(80, 70, 1180) + remote(1240, 390, 292), save: webp('prompterdeck-app', 1600, 3200) },
  { w: 1600, h: 900, body: app(150, 44, 1050) + remote(1190, 306, 262), save: async (b) => { await png(path.join(site, 'prompterdeck-hero.png'), 1600)(b); await jpg(path.join(shops, 'app-phone.jpg'), 2560)(b); } },
  { w: 1600, h: 1000, body: app(210, 26, 1180, shot.control), save: both('control', jpg(path.join(shops, 'app-window.jpg'), 2560)) },
  // What the speaker reads.
  { w: 1600, h: 1000, body: screen(120, 120, 1360), save: both('prompter', jpg(path.join(shops, 'app-screen.jpg'), 2560)) },
  { w: 1600, h: 1000, body: screen(120, 120, 1360, shot.mirrored), save: both('mirror', jpg(path.join(shops, 'app-mirror.jpg'), 2560)) },
  { w: 1600, h: 1000, body: strip(170, 60, 1260), save: both('floating', jpg(path.join(shops, 'app-webcam.jpg'), 2560)) },
  { w: 1600, h: 1000, body: screen(90, 100, 1160) + remote(1200, 210, 310), save: both('phone', jpg(path.join(shops, 'app-remote.jpg'), 2560)) },
  { w: 1600, h: 760, body: screen(60, 176, 724, slide) + screen(816, 176, 724), save: webp('prompterdeck-slides', 1600, 3200) },
  { w: 1180, h: 724, scale: 3, body: mac({ img: shot.trial, pw: 1180, ph: 724, title: 'PrompterDeck Trial', x: 90, y: 26, w: 1000 }), save: async (b) => { await png(path.join(site, 'prompterdeck-free.png'), 1180)(b); await webp('prompterdeck-free', 1180, 2360)(b); } },
  // Links, covers and thumbnails: the name, one line and the screen the speaker reads.
  { w: 1200, h: 630, body: words({ y: 50, w: 1200, name: 'PrompterDeck', line, big: 66, small: 30 }) + screen(170, 212, 860, shot['prompter-small']), save: png(path.join(site, 'og-image.png'), 1200) },
  { w: 1280, h: 640, body: words({ y: 50, w: 1280, name: 'PrompterDeck', line, big: 68, small: 30 }) + screen(190, 218, 900, shot['prompter-small']), save: png(path.join(marketing, 'github-social-preview.png'), 1280) },
  { w: 630, h: 500, scale: 3, body: words({ y: 34, w: 630, name: 'PrompterDeck', line, big: 54, small: 24 }) + square(45, 160, 540), save: async (b) => { await png(path.join(marketing, 'itch-cover.png'), 630)(b); await jpg(path.join(shops, 'cover-itch.jpg'), 1260)(b); } },
  { w: 1600, h: 900, body: card, save: async (b) => { await jpg(path.join(shops, 'cover-16x9.jpg'), 2560)(b); await jpg(path.join(site, 'promo-poster.jpg'), 1600)(b); await jpg(path.join(marketing, 'video', 'youtube-thumbnail.jpg'), 1280)(b); } },
  { w: 1600, h: 900, body: film, save: jpg(path.join(site, 'promo-play.jpg'), 1600) },
  { w: 600, h: 600, body: words({ y: 44, w: 600, name: 'PrompterDeck', line, big: 64, small: 27 }) + square(30, 192, 540), save: jpg(path.join(shops, 'thumb-square.jpg'), 1200) }
];
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try { await render(browser, pictures.map((p) => ({ dark: true, ...p }))); } finally { await browser.close(); }
  console.log('GRAPHICS_OK', pictures.length);
})().catch((e) => { console.error(e); process.exit(1); });
