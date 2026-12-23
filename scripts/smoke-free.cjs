'use strict';
// npm run smoke:free [-- /path/to/packaged/executable]
const { _electron: electron } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const out = path.join(__dirname, '..', '.test-output');
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'prompterdeck-free-'));
const executablePath = process.argv[2] && path.resolve(process.argv[2]);

async function run() {
  fs.mkdirSync(out, { recursive: true });
  const args = ['--user-data-dir=' + userData];
  if (!executablePath) args.push(path.resolve(__dirname, '../src/free/main.cjs'));
  const app = await electron.launch({ args, executablePath });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.waitForSelector('#text p');
    assert.equal(await app.evaluate(({ app }) => app.getName()), 'PrompterDeck Trial');
    assert.equal(fs.realpathSync(await app.evaluate(({ app }) => app.getPath('userData'))), fs.realpathSync(userData));
    assert.equal(await page.evaluate(() => typeof window.promptline), 'undefined');
    assert.equal(await page.evaluate(() => typeof require), 'undefined');
    await page.screenshot({ path: path.join(out, 'free-start.png') });
    await page.waitForFunction(() => document.querySelector('.badge').textContent.startsWith('Trial until'));
    await page.fill('#script','word '.repeat(251));
    assert(await page.isDisabled('#play'));
    await page.fill('#script','word '.repeat(250));
    assert(await page.isEnabled('#play'));
    await page.fill('#script', '');
    assert(await page.isDisabled('#play'));
    const sample = '# Welcome\n**Welcome** to this year’s conference.\n\n[Look up]\n\n<em>Keep this text</em>\n\n' +
      Array.from({ length: 40 }, (_, i) => 'Line ' + i).join('\n');
    await page.fill('#script', sample);
    assert.equal(await page.textContent('#text strong'), 'Welcome');
    assert.equal(await page.locator('#text em').count(), 0);
    assert((await page.textContent('#text')).includes('<em>Keep this text</em>'));
    await page.keyboard.press('Space');
    assert.equal(await page.inputValue('#script'), sample + ' ');
    assert.equal(await page.textContent('#state'), 'Ready');
    await page.click('#play');
    await page.waitForFunction(() => document.querySelector('#position').valueAsNumber > 0);
    await page.keyboard.press('Space');
    assert.equal(await page.textContent('#state'), 'Paused');
    const prior = Number(await page.inputValue('#position'));
    await page.keyboard.press('ArrowRight');
    assert(Number(await page.inputValue('#position')) > prior);
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.inputValue('#speed'), '8');
    await page.focus('#size');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.inputValue('#size'), '46');
    await page.click('#rewind');
    assert.equal(await page.inputValue('#position'), '0');
    await page.click('#edit');
    assert(await page.isHidden('#editor'));
    await app.evaluate(({ BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows()[0];
      win.once('enter-full-screen', () => { global.full = true; });
    });
    await page.click('#full');
    await page.waitForFunction(() => document.fullscreenElement?.id === 'stage');
    if (process.platform === 'darwin') {
      for (let cycle = 0; cycle < 25; cycle++) {
        if (await app.evaluate(() => global.full)) break;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.click('#edit');
    await page.reload();
    await page.waitForSelector('#text strong');
    assert.equal(await page.inputValue('#script'), sample + ' ');
    assert.equal(await page.inputValue('#speed'), '8');
    assert.equal(await page.inputValue('#size'), '46');
    await app.evaluate(({ shell }) => {
      shell.openExternal = async url => { global.lastCheckout = url; };
    });
    await page.click('#pro');
    assert((await page.textContent('dialog')).includes('$19.95'));
    await page.screenshot({ path: path.join(out, 'free-pro.png') });
    await page.click('#buy');
    assert.equal(await app.evaluate(() => global.lastCheckout), 'https://srdjankotarlic.itch.io/prompterdeck/purchase');
    await page.keyboard.press('Escape');
    assert(await page.isHidden('dialog'));
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(760, 510));
    await page.waitForFunction(() => innerWidth <= 760);
    await page.screenshot({ path: path.join(out, 'free-small.png') });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight));
    await page.fill('#script', 'One line');
    await page.focus('#speed');
    await page.keyboard.press('End');
    await page.click('#play');
    await page.waitForFunction(() => document.querySelector('#state').textContent === 'Finished');
    await page.click('#play');
    assert.equal(await page.textContent('#state'), 'Reading');
    assert.deepEqual(errors, []);
    console.log('PASS — Free editor, playback, shortcuts, persistence, full screen, upgrade and app isolation');
  } finally {
    await app.close();
    fs.rmSync(userData, { recursive: true, force: true, maxRetries: 3 });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
