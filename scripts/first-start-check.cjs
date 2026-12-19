'use strict';
// Starts PrompterDeck on an empty profile, as a buyer does after installing
// it, and checks that the speech models download by themselves, that the
// progress is shown, that the download survives closing the app, and that the
// next start works without the internet.
//
//   node scripts/first-start-check.cjs            this folder
//   PROMPTLINE_APP_EXE=<program> node scripts/…   an installed app
//
// MIRROR=<models folder> downloads from this computer instead, over a
// connection that breaks every few hundred megabytes. KEEP=<folder> keeps the
// downloaded models there for other checks.
const { _electron: electron } = require('playwright');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function check(cond, msg) { if (!cond) throw new Error(`FAILED: ${msg}`); console.log(`ok - ${msg}`); }
// The hidden speech page can open before Control does.
async function controlWindow(app) {
  for (let i = 0; i < 600; i++) {
    const win = app.windows().find((w) => w.url().includes('control.html'));
    if (win) return win;
    await wait(100);
  }
  throw new Error('Control did not open within a minute');
}

function mirror(dir) {
  let drops = 0;
  const server = http.createServer((req, res) => {
    const file = path.join(dir, req.url.replace(/\/resolve\/[0-9a-f]{40}\//, '/resolve/main/'));
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    const size = fs.statSync(file).size;
    const start = Number((/bytes=(\d+)-/.exec(req.headers.range || '') || [])[1] || 0);
    res.writeHead(start ? 206 : 200, { 'Content-Length': size - start });
    const stream = fs.createReadStream(file, { start });
    let sent = 0;
    stream.on('data', (d) => { sent += d.length; if (sent > 300e6) { drops += 1; stream.destroy(); res.destroy(); } });
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ host: `http://127.0.0.1:${server.address().port}`, drops: () => drops, close: () => { server.closeAllConnections(); server.close(); } })));
}

(async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-first-'));
  const out = path.join(__dirname, '..', '.test-output');
  fs.mkdirSync(out, { recursive: true });
  const local = process.env.MIRROR ? await mirror(process.env.MIRROR) : null;
  const modelsDir = process.env.KEEP || path.join(userData, 'Speech');
  const launch = async (host, extra = {}) => {
    const app = await electron.launch({
      ...(process.env.PROMPTLINE_APP_EXE ? { executablePath: process.env.PROMPTLINE_APP_EXE, args: [] } : { args: [path.join(__dirname, 'screenshot-app')] }),
      env: { ...process.env, PROMPTLINE_USER_DATA: userData, PROMPTLINE_PORT: '17970', PROMPTLINE_APP_DIR: path.join(__dirname, '..'), PROMPTLINE_MODELS_DIR: modelsDir, PROMPTLINE_TEST_MIC: '1', ...(host ? { PROMPTLINE_MODELS_HOST: host } : {}), ...extra }
    });
    const proc = app.process();
    for (const stream of [proc.stdout, proc.stderr]) stream.on('data', (d) => /speech|error|exception/i.test(d) && process.stdout.write(`  app: ${d}`));
    proc.on('exit', (code, signal) => console.log(`  app ended (${signal || code})`));
    const control = await controlWindow(app);
    await control.waitForSelector('#script');
    return { app, control, models: () => control.evaluate(async () => (await window.promptline.state()).models), text: () => control.evaluate(() => document.getElementById('models').hidden ? '' : document.getElementById('models').innerText.replace(/\s+/g, ' ')) };
  };
  let run = await launch(local && local.host);
  try {
    await run.control.waitForFunction(() => !document.getElementById('models').hidden, null, { timeout: 30000 });
    check(true, `the download starts by itself: "${await run.text()}"`);
    const total = (await run.models()).total;
    const began = Date.now();
    let m = await run.models();
    while (m.loaded < Math.min(total * 0.15, 120e6)) { await wait(300); m = await run.models(); }
    await run.control.screenshot({ path: path.join(out, 'first-start.png') });
    console.log(`  after ${Math.round((Date.now() - began) / 1000)} s: "${await run.text()}"`);
    await run.app.close();
    run = await launch(local && local.host);
    await run.control.waitForFunction(() => !document.getElementById('models').hidden, null, { timeout: 30000 });
    const again = await run.models();
    check(again.loaded >= m.loaded * 0.9, `after closing the app it goes on where it stopped (${Math.round(again.loaded / 1e6)} MB, not 0)`);
    let shown = '';
    for (;;) {
      const st = await run.control.evaluate(() => window.promptline.state());
      const text = await run.text();
      if (text !== shown && (st.models.state !== 'downloading' || Date.now() - began > 20000 && Math.floor(st.models.loaded / total * 4) !== Math.floor((m.loaded || 0) / total * 4))) console.log(`  ${Math.round((Date.now() - began) / 1000)} s: ${st.models.state} "${text}"`);
      shown = text; m = st.models;
      if (st.settings.speechSet && st.models.state === 'ready' && st.models.set === st.settings.speechSet) {
        check(true, `the models are on this computer and passed the check: ${st.settings.speechSet} (${Math.round((Date.now() - began) / 1000)} s in all${local ? `, ${local.drops()} broken connections` : ''})`);
        break;
      }
      if (Date.now() - began > 60 * 60000) throw new Error('not ready in an hour');
      await wait(500);
    }
    await wait(1500);
    await run.control.screenshot({ path: path.join(out, 'first-start-ready.png') });
    check((await run.text()).includes('ready'), `Control says so: "${await run.text()}"`);
    await run.app.close();

    run = await launch('http://127.0.0.1:9');   // nothing answers there: no internet
    await wait(2500);
    check(await run.text() === '', 'the next start is quiet');
    const follow = async () => {
      await run.control.check('#wordFollow');
      const t = Date.now();
      await run.control.waitForFunction(() => /^(Ready|Problem)/.test(document.querySelector('#speechState').textContent), null, { timeout: 180000 });
      return { ...(await run.control.evaluate(async () => (await window.promptline.state()).speech)), seconds: Math.round((Date.now() - t) / 1000) };
    };
    let speech = await follow();
    if (speech.state === 'error' && /microphone/.test(speech.message)) {
      console.log(`  this machine has no microphone, and Control says: "${speech.message}"`);
      await run.app.close();
      run = await launch('http://127.0.0.1:9', { PROMPTLINE_FAKE_MIC: path.join(__dirname, '..', 'test', 'audio', 'en.wav') });
      await run.control.uncheck('#wordFollow');
      speech = await follow();
    }
    check(speech.state === 'ready', `Follow my words is ready without the internet (${speech.seconds} s)${speech.message}`);
    console.log('FIRST_START_OK');
  } finally {
    await run.app.close().catch(() => {});
    if (local) local.close();
    try { fs.rmSync(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (err) { console.log(`  (left behind: ${err.message})`); }
  }
})().catch((err) => { console.error(err); process.exit(1); });
