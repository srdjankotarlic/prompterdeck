'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { Hub, cleanSettings } = require('../src/hub.cjs');
const { Presentations } = require('../src/presentation.cjs');
const { makePptx } = require('./pptx-fixture.cjs');

function setup(tc, settings = {}, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-pres-'))) {
  let presentations;
  const hub = new Hub({ settings, onChange: (what) => {
    if (!presentations) return;
    if (what === 'script') presentations.scriptChanged();
    if (what === 'settings') presentations.settingsChanged();
    if (what === 'master') presentations.masterChanged();
  } });
  const view = { role: 'output', inbox: [], send(m) { view.inbox.push(m); } };
  hub.join(view);
  const watcher = new EventEmitter();
  watcher.start = () => { watcher.started = true; };
  watcher.stop = () => { watcher.started = false; watcher.emit('state', { status: 'off' }); };
  const timers = [];
  const calls = [];
  const open = { output: false, overlay: false };
  const windows = {
    openOutput: (id) => { open.output = true; calls.push(['openOutput', id]); },
    closeOutput: () => { open.output = false; calls.push(['closeOutput']); },
    openOverlay: () => { open.overlay = true; calls.push(['openOverlay']); },
    closeOverlay: () => { open.overlay = false; calls.push(['closeOverlay']); },
    outputOpen: () => open.output,
    overlayOpen: () => open.overlay
  };
  presentations = new Presentations({
    hub, dataDir: dir, watcher, windows,
    setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
    clearTimer: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); }
  });
  tc.after(() => presentations.dispose());
  const deck = (name, slides) => makePptx(path.join(dir, name), slides);
  const runTimers = () => { while (timers.length) timers.shift().fn(); };
  const seeks = () => view.inbox.filter((m) => m.type === 'seek' && m.kind === 'section').map((m) => m.index);
  return { dir, hub, view, watcher, presentations, deck, calls, runTimers, seeks };
}

const SLIDES = [
  { id: 256, title: 'Dobro veče', notes: 'Pozdravi publiku.' },
  { id: 257, title: 'Agenda', notes: 'Tri tačke.' },
  { id: 258, title: 'Kraj', notes: 'Hvala!' }
];

test('opening a presentation makes one section per slide', (tc) => {
  const t = setup(tc);
  const r = t.presentations.open(t.deck('Nedelja.pptx', SLIDES));
  assert.deepStrictEqual(r, { ok: true, name: 'Nedelja' });
  assert.strictEqual(t.hub.script.title, 'Nedelja');
  assert.strictEqual(t.hub.script.text, '# 1 · Dobro veče\nPozdravi publiku.\n\n# 2 · Agenda\nTri tačke.\n\n# 3 · Kraj\nHvala!\n');
  assert.deepStrictEqual(t.hub.presentation.linked, { name: 'Nedelja', slides: 3 });
});

test('saving the presentation keeps your edits; they come back next time too', (tc) => {
  const t = setup(tc);
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.presentations.open(file);
  t.hub.command('script', { text: t.hub.script.text.replace('Pozdravi publiku.', 'Pozdravi publiku. [OSMEH]') });
  t.deck('Nedelja.pptx', SLIDES.map((s) => (s.id === 257 ? { ...s, notes: 'Četiri tačke.' } : s)));
  t.presentations.refresh();
  assert.match(t.hub.script.text, /Pozdravi publiku\. \[OSMEH\]/);
  assert.match(t.hub.script.text, /Četiri tačke\./);
  t.presentations.unlink();
  t.hub.command('script', { title: 'Other', text: 'Something else' });
  t.presentations.open(file);
  assert.match(t.hub.script.text, /\[OSMEH\][\s\S]*Četiri tačke\./);
});

test('when PowerPoint changed the slide you edited, Undo brings your edit back', (tc) => {
  const t = setup(tc);
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.presentations.open(file);
  const mine = t.hub.script.text.replace('Tri tačke.', 'Moja verzija.');
  t.hub.command('script', { text: mine });
  t.deck('Nedelja.pptx', SLIDES.map((s) => (s.id === 257 ? { ...s, notes: 'Nova verzija.' } : s)));
  t.presentations.refresh();
  assert.match(t.hub.script.text, /Nova verzija/);
  assert.ok(t.hub.presentation.canUndo);
  assert.match(t.hub.presentation.message, /slide 2/);
  assert.ok(t.presentations.undo());
  assert.strictEqual(t.hub.script.text, mine);
});

test('changing an option rebuilds the sections', (tc) => {
  const t = setup(tc);
  t.presentations.open(t.deck('Nedelja.pptx', SLIDES));
  t.hub.command('settings', { slideTitles: false });
  assert.strictEqual(t.hub.script.text, '# 1\nPozdravi publiku.\n\n# 2\nTri tačke.\n\n# 3\nHvala!\n');
});

test('follows the slide show: jumps to the notes of each slide', (tc) => {
  const t = setup(tc);
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.presentations.open(file);
  t.hub.command('followOn');
  assert.ok(t.watcher.started);
  t.watcher.emit('state', { status: 'showing', number: 2, id: 257, total: 3, file });
  t.watcher.emit('state', { status: 'showing', number: 2, id: 257, total: 3, file });  // heartbeat: no second jump
  t.watcher.emit('state', { status: 'showing', number: 3, id: 258, total: 3, file });
  assert.deepStrictEqual(t.seeks(), [1, 2]);
  assert.deepStrictEqual(t.hub.presentation.showing, { name: 'Nedelja', number: 3, total: 3, matches: true });
  t.hub.command('followOff');
  assert.ok(!t.watcher.started);
  assert.strictEqual(t.hub.presentation.showing, null);
});

test('loads the presentation that starts showing, and opens and closes the prompter for it', (tc) => {
  const t = setup(tc, { followSlides: true, showOpens: 'output', outputDisplay: 42 });
  const a = t.deck('A.pptx', SLIDES);
  const b = t.deck('B.pptx', [{ id: 300, title: 'Drugi', notes: 'Druga prezentacija.' }]);
  t.watcher.emit('state', { status: 'showing', number: 3, id: 258, total: 3, file: a });
  assert.strictEqual(t.hub.script.title, 'A');
  assert.deepStrictEqual(t.seeks().at(-1), 2);
  assert.deepStrictEqual(t.calls, [['openOutput', 42]]);
  // StageDeck switches to the next presentation: no close in between.
  t.watcher.emit('state', { status: 'idle' });
  t.watcher.emit('state', { status: 'showing', number: 1, id: 300, total: 1, file: b });
  t.runTimers();
  assert.strictEqual(t.hub.script.title, 'B');
  assert.deepStrictEqual(t.calls, [['openOutput', 42]]);
  t.watcher.emit('state', { status: 'idle' });
  t.runTimers();
  assert.deepStrictEqual(t.calls, [['openOutput', 42], ['closeOutput']]);
});

test('a show of a file PrompterDeck cannot read is explained, not loaded', (tc) => {
  const t = setup(tc, { followSlides: true });
  t.watcher.emit('state', { status: 'showing', number: 1, id: 1, total: 4, file: 'Presentation1' });
  assert.match(t.hub.presentation.message, /Save “Presentation1”/);
  t.watcher.emit('state', { status: 'permission', code: -1743 });
  assert.match(t.hub.presentation.message, /Automation/);
  t.watcher.emit('state', { status: 'idle' });
  assert.strictEqual(t.hub.presentation.message, '');
});

test('hub: slide command, follow toggle and new settings', () => {
  const hub = new Hub();
  const out = { role: 'output', inbox: [], send(m) { out.inbox.push(m); } };
  hub.join(out);
  hub.command('script', { text: '# Intro\nHi\n\n# 1 · A\na\n\n# 2 · B\nb\n' });
  hub.command('slide', 2);
  assert.deepStrictEqual(out.inbox.at(-1), { type: 'seek', kind: 'section', index: 2 });
  hub.command('follow');
  assert.strictEqual(hub.settings.followSlides, true);
  const s = cleanSettings({ showOpens: 'everything', outputDisplay: -3 });
  assert.strictEqual(s.showOpens, 'none');
  assert.strictEqual(s.outputDisplay, 0);
  assert.strictEqual(cleanSettings({ showOpens: 'overlay', outputDisplay: 2528732444 }).outputDisplay, 2528732444);
  hub.setPresentation({ linked: null, following: true });
  hub.setPresentation({ linked: null, following: true });
  assert.strictEqual(out.inbox.filter((m) => m.type === 'presentation').length, 1);
});

test('after a restart the same presentation is linked again, with the notes saved meanwhile', (tc) => {
  const first = setup(tc);
  const file = first.deck('Nedelja.pptx', SLIDES);
  first.presentations.open(file);
  first.hub.command('script', { text: first.hub.script.text.replace('Hvala!', 'Hvala! [PAUZA]') });
  first.presentations.dispose();
  first.deck('Nedelja.pptx', SLIDES.map((sl) => (sl.id === 256 ? { ...sl, notes: 'Pozdravi sve.' } : sl)));
  const again = setup(tc, {}, first.dir);
  assert.ok(again.presentations.restore());
  assert.deepStrictEqual(again.hub.presentation.linked, { name: 'Nedelja', slides: 3 });
  assert.match(again.hub.script.text, /Pozdravi sve\.[\s\S]*Hvala! \[PAUZA\]/);
  again.presentations.unlink();
  const third = setup(tc, {}, first.dir);
  assert.strictEqual(third.presentations.restore(), false);
});

test('a script that replaced the notes is not brought back', (tc) => {
  const t = setup(tc);
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.presentations.open(file);
  t.hub.command('script', { text: 'Potpuno drugi tekst.' });
  t.presentations.unlink();
  t.presentations.open(file);
  assert.match(t.hub.script.text, /^# 1 · Dobro veče/);
});

test('slides moved in PowerPoint without saving still find their notes', (tc) => {
  const t = setup(tc, { followSlides: true });
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.presentations.open(file);
  // A new slide was put first in PowerPoint: the agenda is now slide 3 of 4.
  t.watcher.emit('state', { status: 'showing', number: 3, id: 257, total: 4, file });
  assert.deepStrictEqual(t.seeks().at(-1), 1);
});

test('turning following off during a show leaves the prompter open', (tc) => {
  const t = setup(tc, { followSlides: true, showOpens: 'output' });
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.watcher.emit('state', { status: 'showing', number: 1, id: 256, total: 3, file });
  assert.deepStrictEqual(t.calls.map((c) => c[0]), ['openOutput']);
  t.hub.command('followOff');
  t.runTimers();
  assert.deepStrictEqual(t.calls.map((c) => c[0]), ['openOutput']);
});

test('a show PrompterDeck does not follow opens nothing', (tc) => {
  const t = setup(tc, { followSlides: true, autoLoadShow: false, showOpens: 'overlay' });
  t.presentations.open(t.deck('A.pptx', SLIDES));
  const other = t.deck('B.pptx', SLIDES);
  t.watcher.emit('state', { status: 'showing', number: 1, id: 256, total: 3, file: other });
  assert.deepStrictEqual(t.calls, []);
  assert.strictEqual(t.hub.script.title, 'A');
  assert.strictEqual(t.hub.presentation.showing.matches, false);
});

test('a show does not open the prompter screen when its screen is not connected', (tc) => {
  const t = setup(tc, { followSlides: true, showOpens: 'output', outputDisplay: 7 });
  t.presentations.windows.openOutput = (id) => { t.calls.push(['openOutput', id]); return false; };
  const file = t.deck('Nedelja.pptx', SLIDES);
  t.watcher.emit('state', { status: 'showing', number: 1, id: 256, total: 3, file });
  t.watcher.emit('state', { status: 'showing', number: 2, id: 257, total: 3, file });
  assert.deepStrictEqual(t.calls, [['openOutput', 7]]);
  assert.match(t.hub.presentation.message, /not connected/);
  t.watcher.emit('state', { status: 'idle' });
  t.runTimers();
  assert.deepStrictEqual(t.calls, [['openOutput', 7]]);
  assert.strictEqual(t.hub.presentation.message, '');
});
