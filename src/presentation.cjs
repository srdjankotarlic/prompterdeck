'use strict';
// Links PrompterDeck to a PowerPoint presentation: loads its speaker notes as the
// script (one section per slide), reloads them when the file is saved while
// keeping the user's edits, remembers those edits per presentation, and follows
// the running slide show so the prompter shows the current slide's notes.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { readPresentation, isPresentationFile } = require('./pptx.cjs');
const { slideSections, sectionsText, sectionIndexForSlide, mergeSlideScript, parseScript } = require('./slide-script.cjs');
const { localFile } = require('./slideshow.cjs');

const MEMORY_LIMIT = 40;
const MEMORY_NAME = /^[0-9a-f]{20}\.json$/;
const LINKED_FILE = 'linked.json';
const CLOSE_AFTER_SHOW_MS = 4000;

function samePath(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const norm = (p) => {
    const n = path.resolve(p).normalize('NFC');
    return process.platform === 'win32' || process.platform === 'darwin' ? n.toLowerCase() : n;
  };
  return norm(a) === norm(b);
}

function deckName(file) {
  return path.basename(String(file || ''), path.extname(String(file || ''))) || 'Presentation';
}

class Presentations {
  constructor({ hub, dataDir, watcher, windows = {}, setTimer = setTimeout, clearTimer = clearTimeout }) {
    this.hub = hub;
    this.memoryDir = path.join(dataDir, 'PowerPoint');
    this.watcher = watcher;
    this.windows = windows;
    this.setTimer = setTimer;
    this.clearTimer = clearTimer;
    this.linked = null;        // { file, name, base, slides }
    this.showing = null;       // { file, name, number, id, total, readable }
    this.watcherStatus = 'off';
    this.message = '';         // about the linked presentation
    this.notice = '';          // about PowerPoint and the running show
    this.undoText = null;
    this.lastJump = '';
    this.openedByShow = null;  // 'output' | 'overlay' opened for the current show
    this.closeTimer = null;
    this.saveTimer = null;
    this.reloadTimer = null;
    this.reloadTries = 0;
    this.watchedFile = null;
    if (watcher) watcher.on('state', (s) => this.onShow(s));
    this.settingsChanged();
  }

  options() {
    const s = this.hub.settings;
    return { skipHidden: s.skipHidden, skipEmpty: s.skipEmpty, titles: s.slideTitles };
  }

  // ---------- Linking a presentation ----------

  // Loads a presentation's notes as the script. Edits made earlier in
  // PrompterDeck for this presentation come back, merged with the file.
  open(file, { fromShow = false, restore = false } = {}) {
    let deck;
    try { deck = readPresentation(file); } catch (err) { return { ok: false, error: err.message }; }
    if (this.linked && !samePath(this.linked.file, file)) this.saveMemory();
    const fresh = slideSections(deck.slides, this.options());
    const memory = this.readMemory(file);
    let text = sectionsText(fresh);
    let base = fresh;
    let note = '';
    // A remembered script without any slide sections was replaced by another
    // script while it was linked: start again from the notes.
    const usable = memory && typeof memory.text === 'string' && memory.base &&
      (!fresh.order.length || parseScript(memory.text).sections.some((sec) => sec.number));
    if (usable) {
      const merged = mergeSlideScript({ text: memory.text, base: memory.base, fresh });
      text = merged.text;
      base = merged.base;
      note = this.describe(merged);
    }
    this.linked = { file, name: deckName(file), base, slides: deck.slides.length };
    this.undoText = null;
    this.lastJump = '';
    if (!fromShow && !restore) this.hub.command('top');
    this.hub.command('script', { title: this.linked.name, text });
    this.watchFile(file);
    this.message = note || (fresh.order.length ? '' : 'This presentation has no speaker notes yet.');
    this.saveMemory();
    this.writeLink(file);
    if (fromShow || this.isFollowingShow()) this.jumpToCurrent(true);
    this.publish();
    return { ok: true, name: this.linked.name };
  }

  // After a restart PrompterDeck is linked to the same presentation again and
  // picks up the notes saved while it was closed.
  restore() {
    let file = null;
    try { file = JSON.parse(fs.readFileSync(path.join(this.memoryDir, LINKED_FILE), 'utf8')).file; } catch { return false; }
    if (typeof file !== 'string' || !isPresentationFile(file) || !fs.existsSync(file)) return false;
    return this.open(file, { restore: true }).ok;
  }

  writeLink(file) {
    try {
      fs.mkdirSync(this.memoryDir, { recursive: true });
      fs.writeFileSync(path.join(this.memoryDir, LINKED_FILE), JSON.stringify({ file }));
    } catch (err) { console.error('Could not remember the linked presentation', err.message); }
  }

  unlink() {
    if (!this.linked) return;
    this.saveMemory();
    this.unwatchFile();
    fs.rmSync(path.join(this.memoryDir, LINKED_FILE), { force: true });
    this.linked = null;
    this.undoText = null;
    this.message = '';
    this.publish();
  }

  // Reads the file again now (also used after it was saved).
  refresh() {
    if (!this.linked) return { ok: false, error: 'No presentation is open.' };
    let deck;
    try { deck = readPresentation(this.linked.file); } catch (err) { return { ok: false, error: err.message }; }
    this.apply(deck);
    return { ok: true };
  }

  apply(deck) {
    const before = this.hub.script.text;
    const merged = mergeSlideScript({ text: before, base: this.linked.base, fresh: slideSections(deck.slides, this.options()) });
    this.linked.base = merged.base;
    this.linked.slides = deck.slides.length;
    if (merged.changed) {
      if (merged.replaced.length) this.undoText = before;
      this.hub.command('script', { text: merged.text });
      this.message = this.describe(merged) || 'Notes updated from PowerPoint.';
      if (this.isFollowingShow()) this.jumpToCurrent(true);
    }
    this.saveMemory();
    this.publish();
  }

  describe(merged) {
    if (merged.replaced.length) {
      const list = merged.replaced.join(', ');
      return `Updated from PowerPoint. Your PrompterDeck edits on slide ${list} were replaced by the new notes (Undo brings them back).`;
    }
    return '';
  }

  undo() {
    if (this.undoText === null) return false;
    const text = this.undoText;
    this.undoText = null;
    this.hub.command('script', { text });
    this.message = 'Your edits are back. Saving the presentation again updates the notes again.';
    this.saveMemory();
    this.publish();
    return true;
  }

  // ---------- Watching the file ----------

  watchFile(file) {
    if (this.watchedFile && samePath(this.watchedFile, file)) return;
    this.unwatchFile();
    this.watchedFile = file;
    fs.watchFile(file, { interval: 1000 }, (cur, prev) => {
      if (cur.mtimeMs === prev.mtimeMs && cur.size === prev.size) return;
      if (!cur.size) return;  // being replaced; the next change has the new file
      this.reloadTries = 0;
      this.scheduleReload(800);
    });
  }

  unwatchFile() {
    if (this.watchedFile) fs.unwatchFile(this.watchedFile);
    this.watchedFile = null;
    this.clearTimer(this.reloadTimer);
  }

  scheduleReload(ms) {
    this.clearTimer(this.reloadTimer);
    this.reloadTimer = this.setTimer(() => this.reload(), ms);
  }

  // PowerPoint writes the file in steps; a half-written file is tried again.
  reload() {
    if (!this.linked) return;
    try {
      this.apply(readPresentation(this.linked.file));
    } catch (err) {
      if (++this.reloadTries < 6) return this.scheduleReload(1000);
      this.message = err.message;
      this.publish();
    }
  }

  // ---------- Remembering edits per presentation ----------

  memoryFile(file) {
    const key = crypto.createHash('sha1').update(path.resolve(file).normalize('NFC').toLowerCase()).digest('hex').slice(0, 20);
    return path.join(this.memoryDir, `${key}.json`);
  }

  readMemory(file) {
    try {
      const data = JSON.parse(fs.readFileSync(this.memoryFile(file), 'utf8'));
      return samePath(data.file, file) ? data : null;
    } catch { return null; }
  }

  saveMemory() {
    this.clearTimer(this.saveTimer);
    this.saveTimer = null;
    if (!this.linked) return;
    try {
      fs.mkdirSync(this.memoryDir, { recursive: true });
      const file = this.memoryFile(this.linked.file);
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ file: this.linked.file, text: this.hub.script.text, base: this.linked.base, savedAt: Date.now() }));
      fs.renameSync(tmp, file);
      this.pruneMemory();
    } catch (err) { console.error('Could not remember the presentation edits', err.message); }
  }

  pruneMemory() {
    const files = fs.readdirSync(this.memoryDir).filter((f) => MEMORY_NAME.test(f))
      .map((f) => ({ f, t: fs.statSync(path.join(this.memoryDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
    for (const { f } of files.slice(MEMORY_LIMIT)) fs.rmSync(path.join(this.memoryDir, f), { force: true });
  }

  scriptChanged() {
    if (!this.linked || this.saveTimer) return;
    this.saveTimer = this.setTimer(() => this.saveMemory(), 1000);
  }

  settingsChanged() {
    const s = this.hub.settings;
    const opts = JSON.stringify(this.options());
    if (this.watcher) {
      if (s.followSlides && this.watcherStatus === 'off') { this.watcherStatus = 'starting'; this.watcher.start(); }
      else if (!s.followSlides && this.watcherStatus !== 'off') { this.watcher.stop(); this.watcherStatus = 'off'; this.showing = null; this.notice = ''; }
    }
    if (this.lastOptions && this.lastOptions !== opts && this.linked) this.refresh();
    this.lastOptions = opts;
    this.publish();
  }

  // ---------- Following the slide show ----------

  isFollowingShow() {
    return Boolean(this.hub.settings.followSlides && this.showing && this.linked && samePath(this.showing.file, this.linked.file));
  }

  onShow(state) {
    if (!state || state.status === 'busy') return;
    this.watcherStatus = state.status;
    const wasShowing = Boolean(this.showing);
    if (state.status === 'showing') {
      const file = localFile(state.file);
      const readable = Boolean(file && isPresentationFile(file) && fs.existsSync(file));
      this.showing = { file: file || state.file, name: deckName(file || state.file), number: state.number, id: state.id, total: state.total, readable };
      this.clearTimer(this.closeTimer);
      this.closeTimer = null;
      if (!wasShowing) this.notice = '';
      if (this.hub.settings.followSlides) {
        if (this.linked && samePath(this.linked.file, this.showing.file)) {
          this.jumpToCurrent(false);
        } else if (this.hub.settings.autoLoadShow && readable) {
          const r = this.open(file, { fromShow: true });
          if (!r.ok) this.message = r.error;
        } else if (!readable) {
          this.notice = /^https?:/i.test(state.file)
            ? `PowerPoint is showing “${this.showing.name}” from the web. Open a copy saved on this computer to follow it.`
            : `Save “${this.showing.name}” as a .pptx file so PrompterDeck can read its notes.`;
        }
        if (!wasShowing && this.isFollowingShow()) this.openForShow();
      }
    } else {
      this.showing = null;
      this.lastJump = '';
      if (state.status === 'off') {
        // Following was turned off, often to scroll by hand: the prompter stays.
        this.clearTimer(this.closeTimer);
        this.closeTimer = null;
        this.openedByShow = null;
      } else if (wasShowing) this.closeAfterShow();
      if (state.status === 'permission') this.notice = 'Allow PrompterDeck to control PowerPoint: System Settings → Privacy & Security → Automation → PrompterDeck → Microsoft PowerPoint.';
      else if (state.status === 'missing') this.notice = 'PowerPoint is not installed on this computer.';
      else this.notice = '';
    }
    this.publish();
  }

  // Puts the current slide's notes on the reading line.
  jumpToCurrent(force) {
    if (!this.isFollowingShow()) return false;
    const key = `${this.showing.file}\n${this.showing.number}\n${this.showing.id}`;
    if (!force && key === this.lastJump) return false;
    this.lastJump = key;
    // The slide ID still finds the right notes when slides were moved or added
    // in PowerPoint and the file is not saved yet.
    const known = this.linked.base && this.linked.base.slides && this.linked.base.slides[String(this.showing.id)];
    const index = sectionIndexForSlide(this.hub.script.text, known ? known.number : this.showing.number);
    if (index < 0) return false;
    this.hub.seek({ kind: 'section', index });
    return true;
  }

  // A new prompter view took over (for example the prompter screen opened):
  // place it on the current slide too.
  masterChanged() {
    if (this.isFollowingShow()) this.jumpToCurrent(true);
  }

  openForShow() {
    if (this.openedByShow) return;  // still open from the show just before
    const kind = this.hub.settings.showOpens;
    const w = this.windows;
    if (kind === 'output' && w.openOutput && !(w.outputOpen && w.outputOpen())) {
      if (w.openOutput(this.hub.settings.outputDisplay) !== false) this.openedByShow = 'output';
      else this.notice = 'The prompter screen did not open: its screen is not connected. Connect it and choose it under Prompter screen, or use the floating prompter on a single screen.';
    }
    else if (kind === 'overlay' && w.openOverlay && !(w.overlayOpen && w.overlayOpen())) { w.openOverlay(); this.openedByShow = 'overlay'; }
  }

  // StageDeck closes one show and starts the next within a moment, so wait
  // before closing what the show opened.
  closeAfterShow() {
    if (!this.openedByShow) return;
    this.clearTimer(this.closeTimer);
    this.closeTimer = this.setTimer(() => {
      this.closeTimer = null;
      if (this.showing) return;
      const kind = this.openedByShow;
      this.openedByShow = null;
      if (kind === 'output' && this.windows.closeOutput) this.windows.closeOutput();
      if (kind === 'overlay' && this.windows.closeOverlay) this.windows.closeOverlay();
    }, CLOSE_AFTER_SHOW_MS);
  }

  // The user closed the window the show opened: do not close or reopen it.
  windowClosed(kind) {
    if (this.openedByShow === kind) this.openedByShow = null;
  }

  // ---------- State for Control, the prompter and the phone ----------

  snapshot() {
    const s = this.hub.settings;
    return {
      linked: this.linked ? { name: this.linked.name, slides: this.linked.slides } : null,
      following: Boolean(s.followSlides),
      watcher: this.watcherStatus,
      showing: this.showing ? {
        name: this.showing.name,
        number: this.showing.number,
        total: this.showing.total,
        matches: this.isFollowingShow()
      } : null,
      message: this.notice || this.message,
      canUndo: this.undoText !== null
    };
  }

  publish() {
    this.hub.setPresentation(this.snapshot());
  }

  dispose() {
    this.saveMemory();
    this.unwatchFile();
    this.clearTimer(this.closeTimer);
    if (this.watcher) this.watcher.stop();
  }
}

module.exports = { Presentations, samePath };
