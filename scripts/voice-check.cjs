'use strict';
// Checks following the speaker word by word in the real app: a recording
// stands in for the microphone, Whisper runs in the hidden speech page, and
// the prompter must end with the next unspoken word on the reading line.
//
//   VOICE_AUDIO=speech.wav VOICE_LAST_WORD=mirno node scripts/voice-check.cjs
//
// The recording should read the start of VOICE_SCRIPT and then go silent.
// PROMPTLINE_MODELS_DIR keeps the downloaded model between runs; VOICE_MODEL
// picks it (best, better, standard).
// VOICE_SKIPPED_FROM and VOICE_SKIPPED_TO name the first and last word of
// text the speaker skips: the reading line may pass over it (a smooth move)
// but must not stay there, and the words to say next must light up.
const { _electron: electron } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function check(cond, msg) { if (!cond) throw new Error(`FAILED: ${msg}`); console.log(`ok - ${msg}`); }

const SCRIPT = process.env.VOICE_SCRIPT || `# Dobrodošlica
Dobro veče i hvala vam što ste došli. Danas ćemo pričati o tome kako crkva može bolje da služi zajednici.
[Pauza]
Molim vas da isključite telefone, jer želimo da ovo veče bude mirno.

# Plan
Prvo ćemo čuti kratku priču o mladima. Posle toga sledi pesma, a zatim molitva za sve porodice u gradu. Na kraju pozivamo sve na čaj u sali pored ulaza.`;

(async () => {
  const audio = process.env.VOICE_AUDIO;
  const lastWord = process.env.VOICE_LAST_WORD || 'mirno';
  if (!audio || !fs.existsSync(audio)) throw new Error('Set VOICE_AUDIO to a 16 kHz WAV recording.');
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-voice-'));
  const app = await electron.launch({
    args: [process.env.PROMPTLINE_APP_ARG || path.join(__dirname, '..')],
    env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: '17960', PROMPTLINE_TEST_MIC: '1', PROMPTLINE_FAKE_MIC: path.resolve(audio) }
  });
  try {
    const control = await app.firstWindow();
    await control.waitForSelector('#script');
    await control.evaluate((text) => window.promptline.command('script', { title: 'Voice check', text }), SCRIPT);
    await control.evaluate(([lang, model]) => window.promptline.command('settings', { speed: 5, speechLanguage: lang, speechModel: model }), [process.env.VOICE_LANG || 'sr', process.env.VOICE_MODEL || 'best']);
    await control.check('#wordFollow');
    const started = Date.now();
    await control.waitForFunction(() => document.querySelector('#speechState').textContent.startsWith('Ready'), null, { timeout: 600000, polling: 500 });
    check(true, `speech recognition is ready (${Math.round((Date.now() - started) / 1000)} s, includes the first download)`);
    const preview = control.frames().find((f) => f.url().includes('role=preview'));
    // What Whisper heard, printed for the record.
    const WebSocket = require('ws');
    const listener = new WebSocket('ws://127.0.0.1:17960/ws?role=remote');
    const heardTexts = [];
    listener.on('message', (d) => { const m = JSON.parse(String(d)); if (m.type === 'heard') heardTexts.push(m.text); if (m.type === 'speech') console.log('speech:', JSON.stringify(m.speech)); });
    await control.click('#btnPlay');
    // Where the reading line is in the text: the first word at or below it.
    const where = () => preview.evaluate(() => {
      const content = document.getElementById('content');
      const marker = document.getElementById('marker').getBoundingClientRect().top;
      const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
      let i = 0;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement.closest('.cue, .end')) continue;
        for (const m of n.data.matchAll(/[\p{L}\p{N}]+/gu)) {
          const r = document.createRange();
          r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          const b = r.getBoundingClientRect();
          if (b.bottom >= marker) return i;
          i += 1;
        }
      }
      return i;
    });
    const seen = [];
    let lit = 0;
    for (let i = 0; i < 40; i++) {
      await wait(1000);
      seen.push(await where());
      lit = Math.max(lit, await preview.evaluate(() => document.querySelectorAll('#content .landing').length));
    }
    listener.close();
    console.log('heard:', heardTexts.length ? heardTexts.join(' | ') : '(nothing)');
    const words = SCRIPT.replace(/\[[^\]]*\]|^#/gm, ' ').match(/[\p{L}\p{N}]+/gu);
    console.log('reading line over time:', seen.map((i) => words[i]).join(' · '));
    const target = words.map((w) => w.toLowerCase()).indexOf(lastWord.toLowerCase());
    const final = seen[seen.length - 1];
    check(seen[0] <= 2, `it starts at the top (${words[seen[0]]})`);
    check(seen.some((w) => w > seen[0]), 'it moves while the speaker talks');
    // The reading line holds a whole line of text; the word measured is the
    // first one on it.
    check(final >= target - 12 && final <= target + 2,
      `it stops at the last spoken word "${lastWord}" (reading line at word ${final}, "${words[final]}"; "${lastWord}" is word ${target})`);
    check(seen.slice(-8).every((w) => w === final), 'it waits once the speaker is silent');
    if (process.env.VOICE_SKIPPED_FROM) {
      const lower = words.map((w) => w.toLowerCase());
      const a = lower.indexOf(process.env.VOICE_SKIPPED_FROM.toLowerCase());
      const b = lower.indexOf(process.env.VOICE_SKIPPED_TO.toLowerCase(), a);
      const inside = seen.filter((w) => w > a + 2 && w < b - 2).length;
      check(inside <= 1, `it passes over the skipped text without stopping there (${inside} of ${seen.length} samples inside)`);
      check(lit > 0, 'the words to say next light up after the skip');
      // The operator corrects the place: it goes there and stays.
      const back = lower.indexOf(process.env.VOICE_SKIPPED_FROM.toLowerCase());
      await control.evaluate((i) => window.promptline.command('word', i), back);
      await wait(2500);
      const now = await where();
      check(Math.abs(now - back) <= 12, `a click on a word moves the prompter there (word ${now}, "${words[now]}"; asked for ${back})`);
      await wait(3000);
      check(await where() === now, 'and it stays there while the speaker is silent');
    }
    console.log('VOICE_OK');
  } finally {
    await app.close();
  }
})().catch((err) => { console.error(err); process.exit(1); });
