'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Hub, cleanSettings } = require('../src/hub.cjs');

function client(role) {
  const c = { role, inbox: [], send(m) { c.inbox.push(m); } };
  return c;
}

test('settings are clamped and validated', () => {
  const s = cleanSettings({ fontSize: 9999, speed: -5, textColor: 'red', align: 'right', mirrorH: 1 });
  assert.strictEqual(s.fontSize, 240);
  assert.strictEqual(s.speed, 0);
  assert.strictEqual(s.textColor, '#ffffff');
  assert.strictEqual(s.align, 'left');
  assert.strictEqual(s.mirrorH, true);
});

test('output window is master over preview and OBS', () => {
  const hub = new Hub();
  const obs = client('obs'); const preview = client('preview'); const out = client('output');
  hub.join(obs); hub.join(preview);
  assert.strictEqual(hub.master(), preview);
  hub.join(out);
  assert.strictEqual(hub.master(), out);
  assert.deepStrictEqual(out.inbox.at(-1), { type: 'role', master: true });
  hub.leave(out);
  assert.strictEqual(hub.master(), preview);
});

test('only the master reports position', () => {
  const hub = new Hub();
  const out = client('output'); const obs = client('obs');
  hub.join(out); hub.join(obs);
  hub.command('pos', 0.5, obs);
  assert.strictEqual(hub.transport.fraction, 0);
  hub.command('pos', 0.5, out);
  assert.strictEqual(hub.transport.fraction, 0.5);
  assert.deepStrictEqual(obs.inbox.at(-1), { type: 'pos', fraction: 0.5 });
});

test('countdown only when starting from the top', () => {
  let t = 1000;
  const hub = new Hub({ settings: { countdown: 3, countdownDefaultOff: true }, now: () => t });
  hub.command('play');
  assert.strictEqual(hub.snapshot().transport.countdownMs, 3000);
  hub.command('pause');
  hub.transport.fraction = 0.4;
  hub.command('play');
  assert.strictEqual(hub.snapshot().transport.countdownMs, 0);
});

test('commands change speed, size and mirror; unknown commands are refused', () => {
  const hub = new Hub({ settings: { speed: 5, fontSize: 64 } });
  hub.command('faster'); hub.command('bigger'); hub.command('mirror');
  assert.strictEqual(hub.settings.speed, 6);
  assert.strictEqual(hub.settings.fontSize, 70);
  assert.strictEqual(hub.settings.mirrorH, true);
  assert.strictEqual(hub.command('rm -rf'), false);
});

test('top stops playback and seeks every view to the start', () => {
  const hub = new Hub();
  const obs = client('obs');
  hub.join(obs);
  hub.command('play');
  hub.transport.fraction = 0.7;
  hub.command('top');
  assert.strictEqual(hub.transport.playing, false);
  assert.strictEqual(hub.transport.fraction, 0);
  assert.ok(obs.inbox.some((m) => m.type === 'seek' && m.value === 0));
});

test('new settings are validated', () => {
  const s = cleanSettings({ font: 'comic', overlayOpacity: 5, voiceThreshold: 0, clickThrough: 'yes', dimRead: 0 });
  assert.strictEqual(s.font, 'sans');
  assert.strictEqual(s.overlayOpacity, 1);
  assert.strictEqual(s.voiceThreshold, 0.005);
  assert.strictEqual(s.clickThrough, true);
  assert.strictEqual(s.dimRead, false);
  assert.strictEqual(cleanSettings({ font: 'serif' }).font, 'serif');
});

test('overlay outranks preview but not the output window', () => {
  const hub = new Hub();
  const preview = client('preview'); const overlay = client('overlay'); const out = client('output');
  hub.join(preview); hub.join(overlay);
  assert.strictEqual(hub.master(), overlay);
  hub.join(out);
  assert.strictEqual(hub.master(), out);
});

test('voice gate is broadcast once per change; eta only from master', () => {
  const hub = new Hub();
  const out = client('output'); const obs = client('obs');
  hub.join(out); hub.join(obs);
  hub.command('voice', true); hub.command('voice', true);
  assert.strictEqual(obs.inbox.filter((m) => m.type === 'voice').length, 1);
  hub.command('eta', 99, obs);
  assert.strictEqual(hub.transport.eta, 0);
  hub.command('eta', 99, out);
  assert.strictEqual(hub.transport.eta, 99);
  assert.ok(obs.inbox.some((m) => m.type === 'eta' && m.seconds === 99));
  hub.command('block', 4);
  assert.ok(obs.inbox.some((m) => m.type === 'seek' && m.kind === 'block' && m.value === 4));
});

test('Play starts at once by default, also for settings saved with the old 3-second countdown', () => {
  assert.strictEqual(new Hub().settings.countdown, 0);
  const upgraded = new Hub({ settings: { countdown: 3, speed: 7 } });
  assert.strictEqual(upgraded.settings.countdown, 0);
  assert.strictEqual(upgraded.settings.speed, 7);
  upgraded.command('play');
  assert.strictEqual(upgraded.snapshot().transport.countdownMs, 0);
  // A countdown chosen after the upgrade is kept.
  upgraded.command('settings', { countdown: 5 });
  const restarted = new Hub({ settings: upgraded.settings });
  assert.strictEqual(restarted.settings.countdown, 5);
});

test('floating prompter screen is validated; the language is detected unless chosen', () => {
  assert.strictEqual(cleanSettings({}).overlayDisplay, 0);
  assert.strictEqual(cleanSettings({ overlayDisplay: 2528732444 }).overlayDisplay, 2528732444);
  assert.strictEqual(cleanSettings({ overlayDisplay: -1 }).overlayDisplay, 0);
  assert.strictEqual(cleanSettings({}).speechLanguage, 'auto');
  assert.strictEqual(cleanSettings({ speechLanguage: 'sr' }).speechLanguage, 'sr');
  assert.strictEqual('speechModel' in cleanSettings({ speechModel: 'standard' }), false);
});

test('the script context for Whisper comes only from the master', () => {
  const hub = new Hub();
  const out = client('output'); const preview = client('preview'); const speech = client('speech');
  hub.join(out); hub.join(preview); hub.join(speech);
  hub.command('context', 'from the preview', preview);
  assert.ok(!speech.inbox.some((m) => m.type === 'context'));
  hub.command('context', 'dobro veče i hvala', out);
  assert.deepStrictEqual(speech.inbox.at(-1), { type: 'context', text: 'dobro veče i hvala' });
});
