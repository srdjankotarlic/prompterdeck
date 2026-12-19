'use strict';
// The hub owns the script, the settings and the transport. Every view (the
// prompter window, the preview in Control, OBS docks, phones) connects to it
// over WebSocket and receives the same state.
//
// One connected prompter view is the "master": it runs the scroll animation
// and reports its position; the others follow that position. An app output
// window wins over the Control preview, which wins over a browser view, so the
// screen the speaker reads is always the one that sets the pace.

const { sectionIndexForSlide } = require('./slide-script.cjs');

const DEFAULT_SETTINGS = Object.freeze({
  fontSize: 64,
  speed: 5,
  mirrorH: false,
  mirrorV: false,
  margin: 10,
  lineHeight: 1.35,
  marker: 0.33,
  showMarker: true,
  textColor: '#ffffff',
  background: '#000000',
  cueColor: '#ffd84d',
  countdown: 0,
  align: 'left',
  uppercase: false,
  font: 'sans',
  dimRead: true,
  voiceMode: false,
  voiceThreshold: 0.04,
  overlayOpacity: 0.85,
  overlayFontScale: 0.5,
  clickThrough: false,
  hideFromCapture: true,
  globalShortcuts: true,
  // PowerPoint notes
  followSlides: false,
  autoLoadShow: true,
  pauseAtSlideEnd: true,
  skipHidden: true,
  skipEmpty: false,
  slideTitles: true,
  showOpens: 'none',
  outputDisplay: 0,
  // Screen for the floating prompter; 0 means the screen Control is on.
  overlayDisplay: 0,
  // Part of the chosen screen the prompter covers: 'right' sits over the notes
  // in PowerPoint's Presenter View and leaves the slide previews visible.
  outputArea: 'full',
  // Follow the speaker word by word (Whisper on this computer).
  wordFollow: false,
  // 'auto' recognizes the language the script is written in.
  speechLanguage: 'auto',
  // The speech model that passed its check on this computer ('' before the
  // first one), and whether the app may download models by itself.
  speechSet: '',
  speechDownload: true
});

const FONTS = ['sans', 'serif', 'mono', 'rounded', 'condensed'];
const SHOW_OPENS = ['none', 'output', 'overlay'];
const OUTPUT_AREAS = ['full', 'right', 'left', 'top', 'bottom'];
const SPEECH_LANGUAGES = ['auto', 'sr', 'hr', 'bs', 'sl', 'mk', 'en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'pl', 'cs', 'sk', 'hu', 'ro', 'bg', 'ru', 'uk', 'el', 'tr', 'sv', 'no', 'da', 'fi'];

const LIMITS = {
  fontSize: [16, 240],
  speed: [0, 20],
  margin: [0, 40],
  lineHeight: [1, 2.5],
  marker: [0.1, 0.9],
  countdown: [0, 10],
  voiceThreshold: [0.005, 0.3],
  overlayOpacity: [0.2, 1],
  overlayFontScale: [0.2, 1.5]
};

const ROLE_PRIORITY = { output: 0, overlay: 1, preview: 2, obs: 3 };

function clamp(value, [min, max]) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function cleanSettings(input, base = DEFAULT_SETTINGS) {
  const out = { ...base };
  if (!input || typeof input !== 'object') return out;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (!(key in input)) continue;
    const def = DEFAULT_SETTINGS[key];
    if (LIMITS[key]) out[key] = clamp(input[key], LIMITS[key]);
    else if (typeof def === 'boolean') out[key] = Boolean(input[key]);
    else if (key === 'align') out[key] = ['left', 'center'].includes(input[key]) ? input[key] : def;
    else if (key === 'font') out[key] = FONTS.includes(input[key]) ? input[key] : def;
    else if (key === 'speechSet') out[key] = ['best', 'lighter', 'lighterCpu'].includes(input[key]) ? input[key] : def;
    else if (key === 'speechLanguage') out[key] = SPEECH_LANGUAGES.includes(input[key]) ? input[key] : def;
    else if (key === 'outputArea') out[key] = OUTPUT_AREAS.includes(input[key]) ? input[key] : def;
    else if (key === 'showOpens') out[key] = SHOW_OPENS.includes(input[key]) ? input[key] : def;
    else if (key === 'outputDisplay' || key === 'overlayDisplay') out[key] = Number.isSafeInteger(Number(input[key])) && Number(input[key]) >= 0 ? Number(input[key]) : def;
    else if (/^#[0-9a-f]{6}$/i.test(String(input[key]))) out[key] = String(input[key]);
  }
  return out;
}

class Hub {
  constructor({ settings, script, onChange, now = () => Date.now() } = {}) {
    // Play starts at once: settings saved before 1.2 had a 3-second
    // countdown by default, so it is turned off once for them.
    const saved = settings && settings.countdownDefaultOff ? settings : settings && { ...settings, countdown: 0 };
    this.settings = { ...cleanSettings(saved), countdownDefaultOff: true };
    this.script = {
      title: (script && script.title) || 'Untitled script',
      text: (script && typeof script.text === 'string') ? script.text : ''
    };
    this.transport = { playing: false, fraction: 0, countdownUntil: 0, speaking: false, eta: 0 };
    // The speech recognizer: off, loading (with download progress), ready, error.
    this.speech = { state: 'off', progress: 0, message: '', model: '', ms: 0 };
    // The download of the speech models (see models.cjs).
    this.models = { state: 'idle', set: '', loaded: 0, total: 0, secondsLeft: 0 };
    this.presentation = { linked: null, following: false, watcher: 'off', showing: null, message: '', canUndo: false };
    this.clients = new Set();
    this.currentMaster = null;
    this.onChange = onChange || (() => {});
    this.now = now;
  }

  setModels(status) {
    this.models = { ...status };
    this.broadcast({ type: 'models', models: this.models });
  }

  snapshot() {
    return {
      type: 'state',
      settings: this.settings,
      script: this.script,
      transport: {
        playing: this.transport.playing,
        fraction: this.transport.fraction,
        countdownMs: Math.max(0, this.transport.countdownUntil - this.now()),
        speaking: this.transport.speaking,
        eta: this.transport.eta
      },
      presentation: this.presentation,
      speech: this.speech,
      models: this.models
    };
  }

  master() {
    let best = null;
    for (const c of this.clients) {
      if (!(c.role in ROLE_PRIORITY)) continue;
      if (!best || ROLE_PRIORITY[c.role] < ROLE_PRIORITY[best.role] ||
          (ROLE_PRIORITY[c.role] === ROLE_PRIORITY[best.role] && c.joined < best.joined)) best = c;
    }
    return best;
  }

  assignRoles() {
    const master = this.master();
    for (const c of this.clients) c.send({ type: 'role', master: c === master });
    if (master !== this.currentMaster) {
      this.currentMaster = master;
      if (master) this.onChange('master', this);
    }
  }

  // PowerPoint link and slide show state, kept by the main process.
  setPresentation(presentation) {
    if (JSON.stringify(presentation) === JSON.stringify(this.presentation)) return;
    this.presentation = presentation;
    this.broadcast({ type: 'presentation', presentation });
  }

  broadcast(message, except) {
    for (const c of this.clients) if (c !== except) c.send(message);
  }

  join(client) {
    client.joined = this.now() + this.clients.size / 1000;
    this.clients.add(client);
    client.send(this.snapshot());
    this.assignRoles();
  }

  leave(client) {
    this.clients.delete(client);
    this.assignRoles();
  }

  changed(what) {
    this.onChange(what, this);
    this.broadcast(this.snapshot());
  }

  // Applies one command. Returns false for an unknown command.
  command(name, value, from) {
    const s = this.settings;
    switch (name) {
      case 'play': return this.setPlaying(true);
      case 'pause': return this.setPlaying(false);
      case 'toggle': return this.setPlaying(!this.transport.playing);
      case 'faster': return this.setSettings({ speed: s.speed + 1 });
      case 'slower': return this.setSettings({ speed: s.speed - 1 });
      case 'speed': return this.setSettings({ speed: value });
      case 'bigger': return this.setSettings({ fontSize: s.fontSize + 6 });
      case 'smaller': return this.setSettings({ fontSize: s.fontSize - 6 });
      case 'mirror': return this.setSettings({ mirrorH: !s.mirrorH });
      case 'flip': return this.setSettings({ mirrorV: !s.mirrorV });
      case 'settings': return this.setSettings(value);
      case 'script': return this.setScript(value);
      case 'top':
        this.transport.playing = false;
        this.transport.countdownUntil = 0;
        this.transport.fraction = 0;
        this.broadcast({ type: 'seek', kind: 'fraction', value: 0 });
        this.changed('transport');
        return true;
      case 'nextSection': return this.seek({ kind: 'section', delta: 1 });
      case 'prevSection': return this.seek({ kind: 'section', delta: -1 });
      case 'forward': return this.seek({ kind: 'lines', delta: Number(value) || 3 });
      case 'back': return this.seek({ kind: 'lines', delta: -(Number(value) || 3) });
      case 'seek': return this.seek({ kind: 'fraction', value: clamp(value, [0, 1]) });
      case 'pos': {
        // Only the master reports the position everyone follows.
        if (from && from !== this.master()) return true;
        this.transport.fraction = clamp(value, [0, 1]);
        this.broadcast({ type: 'pos', fraction: this.transport.fraction }, from);
        return true;
      }
      case 'block': return this.seek({ kind: 'block', value: Math.max(0, Math.floor(Number(value) || 0)) });
      case 'word': return this.seek({ kind: 'word', value: Math.max(0, Math.floor(Number(value) || 0)) });
      case 'landing':
        // The master found the speaker somewhere else: every view lights up
        // the words to say next.
        if (from && from !== this.master()) return true;
        this.broadcast({ type: 'landing', index: Math.max(0, Math.floor(Number(value) || 0)) });
        return true;
      case 'follow': return this.setSettings({ followSlides: !s.followSlides });
      case 'followOn': return this.setSettings({ followSlides: true });
      case 'followOff': return this.setSettings({ followSlides: false });
      case 'words': return this.setSettings(s.wordFollow ? { wordFollow: false } : { wordFollow: true, voiceMode: false });
      case 'wordsOn': return this.setSettings({ wordFollow: true, voiceMode: false });
      case 'wordsOff': return this.setSettings({ wordFollow: false });
      case 'slide': {
        // Jump to the notes of slide N (a heading that starts with N).
        const index = sectionIndexForSlide(this.script.text, Math.floor(Number(value) || 0));
        if (index >= 0) this.seek({ kind: 'section', index });
        return true;
      }
      case 'voice': {
        const speaking = Boolean(value);
        if (speaking === this.transport.speaking) return true;
        this.transport.speaking = speaking;
        this.broadcast({ type: 'voice', speaking });
        return true;
      }
      // The script just before the speaker's place, from the master: the
      // speech page gives it to Whisper so it expects those words.
      case 'context': {
        if (from && from !== this.master()) return true;
        this.broadcast({ type: 'context', text: String(value || '').slice(0, 1000) });
        return true;
      }
      // From the speech page on this computer (see server.cjs).
      case 'heard': {
        const text = String(value || '').slice(0, 2000);
        if (text.trim()) this.broadcast({ type: 'heard', text });
        return true;
      }
      // The speech page names the models this computer needs, and tells when
      // they passed the first check.
      case 'needModels': this.onChange('needModels', String(value || '')); return true;
      case 'prepared': this.onChange('prepared'); return true;
      case 'speech': {
        const v = value && typeof value === 'object' ? value : {};
        this.speech = {
          state: ['off', 'loading', 'ready', 'error'].includes(v.state) ? v.state : 'off',
          progress: Math.min(1, Math.max(0, Number(v.progress) || 0)),
          message: String(v.message || '').slice(0, 300),
          model: ['best', 'lighter'].includes(v.model) ? v.model : '',
          ms: Math.max(0, Math.round(Number(v.ms) || 0))
        };
        this.broadcast({ type: 'speech', speech: this.speech });
        return true;
      }
      case 'eta': {
        if (from && from !== this.master()) return true;
        this.transport.eta = Math.max(0, Math.round(Number(value) || 0));
        this.broadcast({ type: 'eta', seconds: this.transport.eta }, from);
        return true;
      }
      case 'ended':
        if (from && from !== this.master()) return true;
        return this.setPlaying(false);
      default: return false;
    }
  }

  setPlaying(playing) {
    const starting = playing && !this.transport.playing;
    this.transport.playing = Boolean(playing);
    this.transport.countdownUntil = starting && this.transport.fraction === 0
      ? this.now() + this.settings.countdown * 1000 : 0;
    this.changed('transport');
    return true;
  }

  setSettings(patch) {
    this.settings = { ...cleanSettings(patch, this.settings), countdownDefaultOff: true };
    this.changed('settings');
    return true;
  }

  setScript(script) {
    if (!script || typeof script !== 'object') return false;
    if (typeof script.text === 'string') this.script.text = script.text.slice(0, 2_000_000);
    if (typeof script.title === 'string') this.script.title = script.title.slice(0, 200) || 'Untitled script';
    this.changed('script');
    return true;
  }

  seek(target) {
    this.broadcast({ type: 'seek', ...target });
    return true;
  }
}

module.exports = { Hub, DEFAULT_SETTINGS, cleanSettings, FONTS, OUTPUT_AREAS, SPEECH_LANGUAGES };
