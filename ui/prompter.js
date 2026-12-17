/* global ScriptFormat, VoiceTrack */
// The prompter view. The same page runs as the app's prompter window
// (role=output), the preview inside Control (role=preview) and an OBS
// browser source or dock (role=obs).
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const role = ['output', 'overlay', 'preview', 'obs'].includes(params.get('role')) ? params.get('role') : 'obs';
  const token = params.get('t') || '';
  const transparent = params.get('transparent') === '1';
  document.body.classList.add(role);
  if (transparent) document.body.classList.add('transparent');

  const stage = document.getElementById('stage');
  const content = document.getElementById('content');
  const marker = document.getElementById('marker');
  const countdownEl = document.getElementById('countdown');
  const statusEl = document.getElementById('status');
  const offlineEl = document.getElementById('offline');
  const fade = document.getElementById('fade');

  let settings = null;
  let scriptText = null;
  let playing = false;
  let countdownUntil = 0;
  let isMaster = false;
  let pos = 0;          // pixels scrolled; 0 = first line at the reading marker
  let target = 0;       // followers ease towards this
  let lastReport = 0;
  let lastReported = -1;
  let ws = null;
  let endedSent = false;
  let speaking = false;
  let lastEta = -1;
  let lastEtaAt = 0;
  let presentation = null;  // PowerPoint link and slide show, from the hub
  let sectionCache = null;  // section positions; reset when the layout changes
  let atSlideEnd = false;
  let wordCache = null;     // spoken words of the script and where they are
  let wordLanguage = null;  // the language setting wordCache was made for
  let contextIndex = -1;    // the place last given to the speech page
  let voiceTarget = null;   // where following the speaker's words is heading
  let voiceAnchor = null;   // the last place confirmed by recognized words
  let voiceAnchorAt = 0;
  let voiceSeenAt = 0;       // when recognized words last confirmed a place
  let voiceLimit = 0;        // gliding at the speaker's pace stops here
  let voicePace = 0;        // the speaker's pace in pixels per second
  let tracker = null;       // follows the speaker, also when they skip ahead or back
  let glide = null;         // a smooth move to a far place: { from, to, start, dur }
  let voiceQuietUntil = 0;  // after the operator moves the text, older speech is ignored
  const FONT_STACKS = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    serif: 'Georgia, "Times New Roman", Cambria, serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif',
    condensed: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif'
  };
  // The overlay and the preview draw smaller copies of a 1920-pixel prompter.
  function scaleFactor() {
    if (role === 'preview') return window.innerWidth / 1920;
    if (role === 'overlay' && settings) return settings.overlayFontScale;
    return 1;
  }

  function send(cmd, value) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ cmd, value }));
  }

  function viewport() { return window.innerHeight; }
  function markerY() { return viewport() * (settings ? settings.marker : 0.33); }
  function maxPos() { return Math.max(1, content.scrollHeight - viewport()); }

  function applySettings() {
    const s = settings;
    const root = document.documentElement.style;
    root.setProperty('--bg', s.background);
    root.setProperty('--fg', s.textColor);
    root.setProperty('--cue', s.cueColor);
    // In the Control preview the text is scaled to the preview's width so the
    // line breaks match a 1920-pixel-wide prompter screen.
    const scale = scaleFactor();
    const line = s.fontSize * s.lineHeight * scale;
    root.setProperty('--line', `${line}px`);
    root.setProperty('--marker-size', `${Math.max(role === 'preview' ? 10 : 18, s.fontSize * 0.6 * scale)}px`);
    content.style.fontSize = `${s.fontSize * scale}px`;
    content.style.lineHeight = String(s.lineHeight);
    content.style.paddingLeft = content.style.paddingRight = `${s.margin}vw`;
    // The first line starts in the middle of the reading line.
    content.style.paddingTop = `${Math.max(0, markerY() - line / 2)}px`;
    content.style.paddingBottom = `${viewport() - markerY()}px`;
    content.style.textAlign = s.align;
    content.style.textTransform = s.uppercase ? 'uppercase' : 'none';
    content.style.fontWeight = '600';
    content.style.fontFamily = FONT_STACKS[s.font] || FONT_STACKS.sans;
    fade.style.display = s.dimRead ? 'block' : 'none';
    fade.style.height = `${Math.max(0, markerY() - s.fontSize * scale * s.lineHeight * 0.6)}px`;
    if (role === 'overlay') {
      root.setProperty('--overlay-alpha', String(s.overlayOpacity));
      document.body.classList.toggle('locked', s.clickThrough);
    }
    marker.style.top = `${markerY()}px`;
    marker.style.display = s.showMarker ? 'block' : 'none';
    const sx = s.mirrorH ? -1 : 1;
    const sy = s.mirrorV ? -1 : 1;
    stage.style.transform = `scale(${sx}, ${sy})`;
    sectionCache = null;
    wordCache = null;
    contextIndex = -1;
    voiceTarget = null;
    glide = null;
    voiceAnchor = null;
  }

  function render() {
    const blocks = ScriptFormat.parse(scriptText);
    const html = ScriptFormat.toHtml(blocks);
    content.innerHTML = (html || '<p class="end">Type or open a script in PrompterDeck.</p>') +
      (blocks.length ? '<p class="end">— END —</p>' : '');
    sectionCache = null;
    wordCache = null;
    contextIndex = -1;
    voiceTarget = null;
    glide = null;
    voiceAnchor = null;
  }

  // Scroll position that puts the middle of an element's first line on the
  // reading line, inside the marker band.
  function linePos(el) {
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * (settings ? settings.lineHeight : 1.35);
    return el.offsetTop + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.paddingTop) || 0) + line / 2 - markerY();
  }

  function sectionPositions() {
    if (!sectionCache) sectionCache = [...content.querySelectorAll('h2.section')].map(linePos);
    return sectionCache;
  }

  // Following a PowerPoint show: the prompter is on the current slide's notes.
  function followingShow() {
    return Boolean(presentation && presentation.following && presentation.showing && presentation.showing.matches);
  }

  // While following a show, scrolling waits with the last line of the current
  // slide's notes on the reading line until the next slide comes up.
  function slideEndLimit() {
    if (!settings || !settings.pauseAtSlideEnd || !followingShow()) return Infinity;
    const next = sectionPositions().find((p) => p > pos + 4);
    return next === undefined ? Infinity : next - lineHeightPx();
  }

  // ---------- Following the speaker word by word ----------
  // The words the speaker says: the script text and headings (a slide title
  // is often what the speaker reads), without cues and the end mark.
  function words() {
    if (wordCache) return wordCache;
    const lang = settings ? settings.speechLanguage : 'sr';
    VoiceTrack.setLanguage(lang === 'auto' ? VoiceTrack.detectLanguage(scriptText) : lang);
    wordLanguage = lang;
    const list = [];
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest('.cue, .end') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const re = /[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const m of n.data.matchAll(re)) {
        const norm = VoiceTrack.normalize(m[0]);
        if (norm) list.push({ node: n, start: m.index, end: m.index + m[0].length, norm, y: null });
      }
    }
    wordCache = { list, tokens: list.map((w) => w.norm) };
    tracker = new VoiceTrack.Tracker(wordCache.tokens);
    return wordCache;
  }

  // Scroll position that puts word i on the reading line.
  function wordPos(i) {
    const w = words().list[i];
    if (!w) return maxPos();
    if (w.y === null) {
      const range = document.createRange();
      range.setStart(w.node, w.start);
      range.setEnd(w.node, w.end);
      const r = range.getBoundingClientRect();
      w.y = r.top + r.height / 2 - content.getBoundingClientRect().top;
    }
    return w.y - markerY();
  }

  // The first word on or after the reading line.
  function wordAtReadingLine() {
    const n = words().list.length;
    let lo = 0;
    let hi = n;
    const limit = pos - lineHeightPx() / 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (wordPos(mid) < limit) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  // Whisper hears better when it knows what was just read: the master sends
  // the script words before the speaker's place to the speech page.
  function sendContext() {
    if (!isMaster || !settings || !settings.wordFollow) return;
    if (wordCache && wordLanguage !== settings.speechLanguage) wordCache = null;
    const list = words().list;
    if (!list.length) return;
    const i = glide ? wordAtPosition(glide.to) : voiceAnchor === null ? wordAtReadingLine() : wordAtPosition(voiceAnchor);
    if (i === contextIndex) return;
    contextIndex = i;
    const text = list.slice(Math.max(0, i - 30), i).map((w) => w.node.data.slice(w.start, w.end)).join(' ');
    send('context', text);
  }
  setInterval(sendContext, 300);

  function heard(text) {
    if (!isMaster || !settings || !settings.wordFollow || !playing) return;
    // Right after the operator moved the text, the recognizer still holds
    // words said before: they must not pull the text back.
    if (performance.now() < voiceQuietUntil) return;
    if (wordCache && wordLanguage !== settings.speechLanguage) wordCache = null;
    const w = words();
    if (!w.tokens.length) return;
    // The place is searched around the last confirmed place, not around
    // where gliding has taken the text since.
    const from = glide ? wordAtPosition(glide.to) : voiceAnchor === null ? wordAtReadingLine() : wordAtPosition(voiceAnchor);
    const found = tracker.hear(text, from);
    if (!found) return;
    // The next word to say goes on the reading line.
    const next = Math.min(found.next, w.tokens.length - 1);
    const place = Math.min(maxPos(), Math.max(0, found.next >= w.tokens.length ? maxPos() : wordPos(next)));
    const now = performance.now();
    voiceSeenAt = now;
    // Learn the speaker's pace from how far confirmed places move over time.
    if (voiceAnchor !== null && place > voiceAnchor && now - voiceAnchorAt < 8000) {
      const sample = (place - voiceAnchor) / Math.max(0.3, (now - voiceAnchorAt) / 1000);
      voicePace = voicePace ? voicePace * 0.6 + sample * 0.4 : sample;
    }
    if (found.jump || Math.abs(place - pos) > lineHeightPx() * 3) {
      // The speaker skipped ahead or back: a smooth move there, and the
      // words to say next light up so the eye finds them.
      voicePace = 0;
      startGlide(place);
      send('landing', next);
      voiceAnchor = place;
      voiceAnchorAt = now;
      voiceTarget = place;
      voiceLimit = glideLimit(next, place);
      return;
    }
    if (voiceAnchor === null || place !== voiceAnchor) { voiceAnchor = place; voiceAnchorAt = now; }
    voiceTarget = place;
    voiceLimit = glideLimit(next, place);
    if (glide) glide.to = place;
  }

  // Gliding at the speaker's pace goes at most most of a line past the
  // confirmed place and never past the end of its paragraph.
  function glideLimit(i, place) {
    const list = words().list;
    const block = list[i] && list[i].node.parentElement.closest('p, h2, li, div');
    let last = i;
    while (list[last + 1] && list[last + 1].node.parentElement.closest('p, h2, li, div') === block) last += 1;
    return Math.min(place + lineHeightPx() * 0.8, Math.max(place, wordPos(last)));
  }

  function startGlide(to) {
    const distance = Math.abs(to - pos);
    const dur = Math.min(1600, 700 + (distance / Math.max(1, viewport())) * 250);
    glide = { from: pos, to, start: performance.now(), dur };
  }

  // Lights up the words from index i on, then fades them out.
  function showLanding(i) {
    const list = words().list;
    if (!list[i]) return;
    content.querySelectorAll('.landing').forEach((el) => el.remove());
    const last = list[Math.min(list.length - 1, i + 3)];
    const range = document.createRange();
    range.setStart(list[i].node, list[i].start);
    range.setEnd(last.node, last.end);
    const box = content.getBoundingClientRect();
    for (const r of range.getClientRects()) {
      if (r.width < 2) continue;
      const el = document.createElement('div');
      el.className = 'landing';
      el.style.cssText = `left:${r.left - box.left - 6}px;top:${r.top - box.top - 2}px;width:${r.width + 12}px;height:${r.height + 4}px`;
      content.appendChild(el);
      requestAnimationFrame(() => el.classList.add('on'));
      setTimeout(() => el.classList.remove('on'), 1800);
      setTimeout(() => el.remove(), 3000);
    }
  }

  // The operator moved the text while it follows the speaker: following
  // goes on from the new place.
  function operatorMoved() {
    glide = null;
    voiceTarget = null;
    glide = null;
    voiceAnchor = settings && settings.wordFollow ? pos : null;
    voiceLimit = pos;
    voiceAnchorAt = voiceSeenAt = performance.now();
    voiceQuietUntil = performance.now() + 3000;
    if (tracker) tracker.candidate = tracker.back = null;
  }

  function wordAtPosition(p) {
    const n = words().list.length;
    let lo = 0;
    let hi = n;
    const limit = p - lineHeightPx() / 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (wordPos(mid) < limit) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  function lineHeightPx() {
    return parseFloat(getComputedStyle(content).fontSize) * (settings ? settings.lineHeight : 1.35);
  }

  function seek(msg) {
    if (!isMaster) return;
    if (msg.kind === 'fraction') pos = msg.value * maxPos();
    else if (msg.kind === 'lines') pos += msg.delta * lineHeightPx();
    else if (msg.kind === 'block') {
      const el = content.children[msg.value];
      if (el) pos = linePos(el);
    } else if (msg.kind === 'word') {
      if (words().list[msg.value]) pos = wordPos(msg.value);
    } else if (msg.kind === 'section' && Number.isInteger(msg.index)) {
      const list = sectionPositions();
      if (list[msg.index] !== undefined) pos = list[msg.index];
    } else if (msg.kind === 'section') {
      const list = sectionPositions();
      if (!list.length) pos += msg.delta * viewport() * 0.5;
      else if (msg.delta > 0) {
        const next = list.find((p) => p > pos + 4);
        pos = next === undefined ? maxPos() : next;
      } else {
        const prev = list.filter((p) => p < pos - 4).pop();
        pos = prev === undefined ? 0 : prev;
      }
    }
    pos = Math.min(maxPos(), Math.max(0, pos));
    target = pos;
    operatorMoved();
    endedSent = false;
    report(true);
    reportEta(true);
  }

  function report(force) {
    if (!isMaster) return;
    const fraction = pos / maxPos();
    const now = performance.now();
    if (force || (now - lastReport > 100 && Math.abs(fraction - lastReported) > 0.00005)) {
      lastReport = now;
      lastReported = fraction;
      send('pos', fraction);
    }
  }

  function etaSeconds() {
    if (!settings) return 0;
    const pps = ScriptFormat.pixelsPerSecond(settings.speed, settings.fontSize) * scaleFactor();
    return pps > 0 ? (maxPos() - pos) / pps : 0;
  }

  function reportEta(force) {
    if (!isMaster) return;
    const now = performance.now();
    if (!force && now - lastEtaAt < 1000) return;
    const eta = Math.round(etaSeconds());
    lastEtaAt = now;
    if (eta !== lastEta || force) { lastEta = eta; send('eta', eta); }
  }

  function showStatus() {
    if (!settings) return;
    let state = countdownUntil > Date.now() ? 'Starting' : playing ? (settings.wordFollow ? 'Following your voice' : settings.voiceMode && !speaking ? 'Listening' : 'Playing') : 'Paused';
    if (playing && atSlideEnd) state = 'Next slide';
    const slide = followingShow() ? ` · slide ${presentation.showing.number}/${presentation.showing.total}` : '';
    statusEl.textContent = `${state} · speed ${settings.speed}${slide}${isMaster ? '' : ' · following'}`;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (settings) {
      const remaining = countdownUntil - Date.now();
      if (remaining > 0) {
        countdownEl.style.display = 'flex';
        countdownEl.textContent = String(Math.ceil(remaining / 1000));
      } else {
        countdownEl.style.display = 'none';
      }
      if (isMaster) {
        let waiting = false;
        if (settings.wordFollow) {
          // Recognized words set the place; while the speaker talks the text
          // also glides on at their pace, but never more than about a line
          // past the last confirmed place, and it stops when they pause.
          if (playing) {
            const line = lineHeightPx();
            const before = pos;
            if (glide) {
              const t = Math.min(1, (performance.now() - glide.start) / glide.dur);
              const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
              pos = glide.from + (glide.to - glide.from) * ease;
              if (t >= 1) glide = null;
            } else if (voiceTarget !== null && (voiceTarget > pos + 1 || voiceTarget < pos - line * 1.5)) {
              pos += (voiceTarget - pos) * Math.min(1, dt * 4);
            } else if (speaking && voiceAnchor !== null && performance.now() - voiceAnchorAt < 1500) {
              // Only while recognized words keep confirming the place: a
              // speaker who skipped or went off script is not run ahead of.
              const pace = voicePace || ScriptFormat.pixelsPerSecond(settings.speed, settings.fontSize) * scaleFactor();
              pos = Math.max(pos, Math.min(pos + pace * dt, voiceLimit));
            }
            pos = Math.min(maxPos(), Math.max(0, pos));
            if (pos !== before) report(false);
            if (pos >= maxPos() - 0.5 && !endedSent) { endedSent = true; send('ended'); }
          }
        } else if (playing && remaining <= 0 && (!settings.voiceMode || speaking)) {
          const scale = scaleFactor();
          let step = ScriptFormat.pixelsPerSecond(settings.speed, settings.fontSize) * scale * dt;
          const limit = slideEndLimit();
          if (pos + step >= limit) { step = Math.max(0, limit - pos); waiting = true; }
          pos += step;
          if (pos >= maxPos()) {
            pos = maxPos();
            if (!endedSent) { endedSent = true; send('ended'); }
          }
          report(false);
        }
        if (waiting !== atSlideEnd) { atSlideEnd = waiting; showStatus(); }
        reportEta(false);
      } else {
        // Follow the master smoothly; jump if it is far away (a seek).
        const diff = target - pos;
        pos = Math.abs(diff) > viewport() ? target : pos + diff * Math.min(1, dt * 10);
      }
      content.style.transform = `translate3d(0, ${-pos}px, 0)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function onMessage(msg) {
    if (msg.type === 'state') {
      const textChanged = msg.script.text !== scriptText;
      const fraction = pos / maxPos();
      settings = msg.settings;
      playing = msg.transport.playing;
      speaking = Boolean(msg.transport.speaking);
      countdownUntil = msg.transport.countdownMs > 0 ? Date.now() + msg.transport.countdownMs : 0;
      if (playing) endedSent = false;
      if (textChanged) { scriptText = msg.script.text; render(); }
      if (msg.presentation) presentation = msg.presentation;
      applySettings();
      // Keep the same place in the script after a font or layout change.
      if (scriptText !== null) {
        const f = isMaster ? fraction : msg.transport.fraction;
        pos = target = Math.min(maxPos(), Math.max(0, (Number.isFinite(f) ? f : 0) * maxPos()));
      }
      showStatus();
      reportEta(true);
    } else if (msg.type === 'role') {
      isMaster = msg.master;
      showStatus();
      reportEta(true);
    } else if (msg.type === 'pos') {
      if (!isMaster) target = msg.fraction * maxPos();
    } else if (msg.type === 'seek') {
      seek(msg);
    } else if (msg.type === 'heard') {
      heard(msg.text);
    } else if (msg.type === 'landing') {
      showLanding(msg.index);
    } else if (msg.type === 'voice') {
      speaking = msg.speaking;
      showStatus();
    } else if (msg.type === 'presentation') {
      presentation = msg.presentation;
      showStatus();
    }
  }

  function connect() {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=${role}${token ? `&t=${encodeURIComponent(token)}` : ''}`;
    ws = new WebSocket(url);
    ws.onopen = () => { offlineEl.style.display = 'none'; };
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    ws.onclose = () => {
      if (role !== 'preview') offlineEl.style.display = 'flex';
      isMaster = false;
      setTimeout(connect, 1000);
    };
  }
  connect();

  window.addEventListener('resize', () => {
    if (!settings) return;
    const fraction = pos / maxPos();
    applySettings();
    pos = target = fraction * maxPos();
  });

  // Keyboard, presentation clickers (PageUp/PageDown, B, period) and the mouse wheel.
  window.addEventListener('keydown', (e) => {
    if (role === 'obs' && !e.isTrusted) return;
    const map = {
      ' ': 'toggle', b: 'toggle', B: 'toggle', '.': 'toggle', Enter: 'toggle',
      ArrowUp: 'faster', ArrowDown: 'slower',
      PageDown: 'nextSection', ArrowRight: 'nextSection',
      PageUp: 'prevSection', ArrowLeft: 'prevSection',
      Home: 'top', '+': 'bigger', '=': 'bigger', '-': 'smaller', m: 'mirror', M: 'mirror'
    };
    if (e.key === 'Escape' && (role === 'output' || role === 'overlay')) { window.close(); return; }
    const cmd = map[e.key];
    if (!cmd) return;
    e.preventDefault();
    send(cmd);
  });
  window.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!settings) return;
    const delta = (settings.mirrorV ? -1 : 1) * e.deltaY;
    if (isMaster) { pos = Math.min(maxPos(), Math.max(0, pos + delta)); target = pos; operatorMoved(); report(true); reportEta(true); }
    else send('seek', Math.min(1, Math.max(0, (pos + delta) / maxPos())));
  }, { passive: false });
  if (role === 'preview') {
    document.addEventListener('dblclick', () => send('toggle'));
    // Click a word in the preview: the prompter moves there, and following
    // the speaker goes on from that word.
    document.addEventListener('click', (e) => {
      if (e.detail > 1) return;
      const caret = document.caretRangeFromPoint(e.clientX, e.clientY);
      if (!caret) return;
      const list = words().list;
      const i = list.findIndex((w) => w.node === caret.startContainer && caret.startOffset <= w.end);
      if (i >= 0) send('word', i);
    });
  }
})();
