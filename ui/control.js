/* global ScriptFormat */
(function () {
  'use strict';
  const api = window.promptline;
  const $ = (id) => document.getElementById(id);
  const port = new URLSearchParams(location.search).get('port');

  let state = null;
  let typingTimer = null;
  let localEdit = false;   // true while the editor has changes not yet sent
  let urls = null;

  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---------- Script editing ----------
  function updateStats(text) {
    const s = ScriptFormat.stats(text);
    const min = s.minutesAt130wpm;
    $('stats').textContent = `${s.words} ${s.words === 1 ? 'word' : 'words'} · about ${min < 1 ? '<1' : Math.round(min)} min spoken`;
  }

  $('script').addEventListener('input', () => {
    localEdit = true;
    updateStats($('script').value);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      api.command('script', { text: $('script').value });
      localEdit = false;
    }, 250);
  });
  $('title').addEventListener('change', () => api.command('script', { title: $('title').value.trim() || 'Untitled script' }));

  // ---------- Library and files ----------
  async function refreshLibrary(selected) {
    const list = await api.listScripts();
    const sel = $('library');
    sel.innerHTML = '<option value="">Saved scripts…</option>' +
      list.map((s) => `<option value="${ScriptFormat.escapeHtml(s.name)}">${ScriptFormat.escapeHtml(s.name)}</option>`).join('');
    if (selected) sel.value = selected;
  }
  $('library').addEventListener('change', async (e) => {
    if (!e.target.value) return;
    await api.loadScript(e.target.value);
    toast(`Opened “${e.target.value}”`);
  });
  $('btnNew').addEventListener('click', async () => {
    await api.unlinkPresentation();
    api.command('top');
    api.command('script', { title: 'Untitled script', text: '' });
    $('library').value = '';
    $('script').focus();
  });
  $('btnOpen').addEventListener('click', async () => {
    const r = await api.importScript();
    if (r.ok) toast(r.presentation ? `Notes from “${r.name}”` : 'Script opened');
    else if (r.error) toast(r.error);
  });

  // Drop a .pptx (or a .txt, .md or .docx) anywhere on the window.
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  let dragDepth = 0;
  document.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; dragDepth += 1; document.body.classList.add('dropping'); });
  document.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('dropping'); });
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dropping');
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const r = await api.openPath(api.pathForFile(file));
    if (r.ok) toast(r.presentation ? `Notes from “${r.name}”` : 'Script opened');
    else if (r.error) toast(r.error);
  });
  $('btnSave').addEventListener('click', async () => {
    if (localEdit) { clearTimeout(typingTimer); await api.command('script', { text: $('script').value }); localEdit = false; }
    const r = await api.saveScript();
    await refreshLibrary(r.name);
    toast(`Saved “${r.name}”`);
  });
  $('btnExport').addEventListener('click', async () => { if (await api.exportScript()) toast('Exported'); });

  // ---------- Transport ----------
  $('btnPlay').addEventListener('click', () => api.command('toggle'));
  $('btnTop').addEventListener('click', () => api.command('top'));
  $('btnPrev').addEventListener('click', () => api.command('prevSection'));
  $('btnNext').addEventListener('click', () => api.command('nextSection'));
  $('speed').addEventListener('input', (e) => api.command('speed', Number(e.target.value)));

  // Shortcuts work in Control too, except while typing in the editor or a field.
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (['TEXTAREA', 'INPUT', 'SELECT'].includes(tag) && !(e.key === 'Escape')) return;
    const map = { ' ': 'toggle', ArrowUp: 'faster', ArrowDown: 'slower', PageDown: 'nextSection', PageUp: 'prevSection', Home: 'top' };
    if (e.key === 'Escape' && tag === 'TEXTAREA') { e.target.blur(); return; }
    if (map[e.key]) { e.preventDefault(); api.command(map[e.key]); }
  });

  // ---------- Look ----------
  const ranges = ['fontSize', 'margin', 'lineHeight', 'marker', 'countdown', 'overlayOpacity', 'overlayFontScale', 'voiceThreshold'];
  const format = {
    fontSize: (v) => `${v}px`, margin: (v) => `${v}%`, lineHeight: (v) => Number(v).toFixed(2),
    marker: (v) => `${Math.round(v * 100)}%`, countdown: (v) => (Number(v) ? `${v}s` : 'off'),
    overlayOpacity: (v) => `${Math.round((1 - v) * 100)}%`, overlayFontScale: (v) => `${Math.round(v * 100)}%`,
    voiceThreshold: (v) => `${Math.round((0.3 - v) / 0.3 * 100)}%`
  };
  for (const key of ranges) {
    $(key).addEventListener('input', (e) => api.command('settings', { [key]: Number(e.target.value) }));
  }
  const checks = ['mirrorH', 'mirrorV', 'showMarker', 'uppercase', 'dimRead', 'clickThrough', 'hideFromCapture', 'globalShortcuts',
    'followSlides', 'autoLoadShow', 'pauseAtSlideEnd', 'skipHidden', 'skipEmpty', 'slideTitles'];
  $('font').addEventListener('change', (e) => api.command('settings', { font: e.target.value }));
  for (const key of checks) {
    $(key).addEventListener('change', (e) => api.command('settings', { [key]: e.target.checked }));
  }
  // Newer macOS versions let screen-sharing apps capture a window that asks to
  // be left out, so on a Mac say that instead of promising it.
  if (/Mac/i.test(navigator.platform)) {
    $('hideFromCaptureLabel').title = 'Newer macOS versions let screen-sharing apps capture the floating prompter anyway. Share one window instead of your whole screen.';
    $('macShareHint').hidden = false;
  }
  $('alignCenter').addEventListener('change', (e) => api.command('settings', { align: e.target.checked ? 'center' : 'left' }));
  for (const key of ['textColor', 'background', 'cueColor']) {
    $(key).addEventListener('input', (e) => api.command('settings', { [key]: e.target.value }));
  }

  // ---------- Output ----------
  function fillDisplays(list) {
    const sel = $('display');
    const saved = state && state.settings.outputDisplay ? String(state.settings.outputDisplay) : '';
    const prev = sel.value || saved;
    sel.innerHTML = list.map((d) => `<option value="${d.id}">${ScriptFormat.escapeHtml(d.label)}</option>`).join('');
    const external = list.find((d) => !d.primary);
    sel.value = list.some((d) => String(d.id) === prev) ? prev : String((external || list[0] || {}).id || '');
    fillOverlayDisplays(list);
  }
  // Floating prompter screen: 0 follows the Control window.
  function fillOverlayDisplays(list) {
    const sel = $('overlayDisplay');
    const want = state ? String(state.settings.overlayDisplay || 0) : '0';
    sel.innerHTML = '<option value="0">Same screen as this window</option>' +
      list.map((d) => `<option value="${d.id}">${ScriptFormat.escapeHtml(d.label)}</option>`).join('');
    sel.value = want === '0' || list.some((d) => String(d.id) === want) ? want : '0';
  }
  $('overlayDisplay').addEventListener('change', (e) => api.command('settings', { overlayDisplay: Number(e.target.value) }));
  // The screen chosen here is also where a starting slide show opens the prompter.
  $('display').addEventListener('change', (e) => api.command('settings', { outputDisplay: Number(e.target.value) }));
  function setOutput(open) {
    $('outState').textContent = open ? 'Prompter on screen' : 'Prompter window closed';
    $('outState').classList.toggle('on', open);
  }
  $('outputArea').addEventListener('change', (e) => api.command('settings', { outputArea: e.target.value }));
  $('btnOutput').addEventListener('click', () => api.openOutput(Number($('display').value)));
  $('btnCloseOutput').addEventListener('click', () => api.closeOutput());
  api.onOutput((o) => setOutput(o.open));
  api.onDisplays(fillDisplays);

  // ---------- PowerPoint notes ----------
  function showPresentation(p) {
    if (!p) return;
    if (p.linked) $('library').value = '';
    const pill = $('pptState');
    let text = 'Off';
    let cls = '';
    if (p.following) {
      if (p.watcher === 'permission') { text = 'Needs access'; cls = 'warn'; }
      else if (p.watcher === 'missing') { text = 'No PowerPoint'; cls = 'warn'; }
      else if (p.showing && p.showing.matches) { text = `Slide ${p.showing.number} of ${p.showing.total}`; cls = 'on'; }
      else if (p.showing) { text = 'Another file is showing'; cls = 'listen'; }
      else text = p.watcher === 'starting' ? 'Starting…' : 'Waiting for a show';
    }
    pill.textContent = text;
    pill.className = `pill${cls ? ` ${cls}` : ''}`;
    $('pptLinked').innerHTML = p.linked
      ? `<b>${ScriptFormat.escapeHtml(p.linked.name)}</b> · ${p.linked.slides} slide${p.linked.slides === 1 ? '' : 's'} · updates when you save it`
      : 'The speaker notes become your script, one section per slide. You can also drop a .pptx file on this window.';
    $('btnPptRefresh').disabled = !p.linked;
    $('btnPptUndo').hidden = !p.canUndo;
    $('pptMessage').hidden = !p.message;
    $('pptMessage').textContent = p.message || '';
  }
  $('btnPpt').addEventListener('click', async () => {
    const r = await api.choosePresentation();
    if (r.ok) toast(`Notes from “${r.name}”`);
    else if (r.error) toast(r.error);
  });
  $('btnPptRefresh').addEventListener('click', async () => {
    const r = await api.refreshPresentation();
    toast(r.ok ? 'Notes read again' : r.error);
  });
  $('btnPptUndo').addEventListener('click', () => api.undoPresentation());
  // Opening the prompter screen for a show uses the screen chosen in the Prompter screen card.
  $('showOpens').addEventListener('change', (e) => api.command('settings', e.target.value === 'output' && Number($('display').value)
    ? { showOpens: 'output', outputDisplay: Number($('display').value) }
    : { showOpens: e.target.value }));

  // ---------- Links ----------
  $('copyRemote').addEventListener('click', () => { if (urls && urls.remote[0]) { api.copy(urls.remote[0]); toast('Remote link copied'); } });
  $('copyObs').addEventListener('click', () => { api.copy(urls.obs); toast('OBS link copied'); });
  $('copyOverlay').addEventListener('click', () => { api.copy(urls.obsOverlay); toast('Transparent overlay link copied'); });

  // ---------- Floating prompter ----------
  function setOverlay(open) {
    $('ovState').textContent = open ? 'On top' : 'Off';
    $('ovState').classList.toggle('on', open);
  }
  $('btnOverlay').addEventListener('click', () => api.openOverlay(0));
  $('btnCloseOverlay').addEventListener('click', () => api.closeOverlay());
  api.onOverlay((o) => setOverlay(o.open));

  // ---------- Jump to the editor cursor ----------
  function jumpToCursor() {
    const text = $('script').value;
    const before = text.slice(0, $('script').selectionStart);
    // The block that contains the cursor: count blocks in the text up to the
    // end of the cursor's line, so a cursor at a line start still counts it.
    const lineEnd = text.indexOf('\n', before.length);
    const upto = text.slice(0, lineEnd === -1 ? text.length : lineEnd);
    const n = ScriptFormat.parse(upto).length;
    if (localEdit) { clearTimeout(typingTimer); api.command('script', { text }); localEdit = false; }
    api.command('block', Math.max(0, n - 1));
  }
  $('btnCursor').addEventListener('click', jumpToCursor);
  $('script').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); jumpToCursor(); }
  });

  // ---------- Time left ----------
  function showEta(seconds) {
    const sec = Math.max(0, Math.round(Number(seconds) || 0));
    const m = Math.floor(sec / 60);
    $('eta').textContent = state && state.settings.speed === 0 ? 'speed 0' : `${m}:${String(sec % 60).padStart(2, '0')} left`;
  }
  api.onHub((msg) => {
    if (msg.type === 'eta') showEta(msg.seconds);
    else if (msg.type === 'voice') showVoice(msg.speaking);
    else if (msg.type === 'presentation') showPresentation(msg.presentation);
    else if (msg.type === 'speech') { if (state) state.speech = msg.speech; showSpeech(msg.speech); showModels(state && state.models); }
    else if (msg.type === 'heard') showHeard(msg.text);
    else if (msg.type === 'models') { if (state) state.models = msg.models; showModels(msg.models); showSpeech(state && state.speech); }
  });

  // What the recognizer heard last, so the operator sees what it follows.
  let heardTimer = 0;
  function showHeard(text) {
    $('speechHeardText').textContent = String(text).trim().slice(-120);
    $('speechHeard').hidden = false;
    clearTimeout(heardTimer);
    heardTimer = setTimeout(() => { $('speechHeard').hidden = true; }, 6000);
  }
  $('btnWordBack').addEventListener('click', () => api.command('back', 1));
  $('btnWordFwd').addEventListener('click', () => api.command('forward', 1));

  // ---------- Following the speaker's words ----------
  function showSpeech(sp) {
    const on = Boolean(state && state.settings.wordFollow);
    const st = sp || { state: 'off' };
    const models = (state && state.models) || { state: 'idle' };
    const done = models.total ? models.loaded / models.total : 0;
    const label = !on ? 'Off' : st.state === 'loading' ? (['downloading', 'waiting'].includes(models.state) ? `Downloading ${Math.floor(done * 100)}%` : models.state === 'disk' ? 'Disk full' : 'Starting') :
      st.state === 'ready' ? (st.model && st.model !== 'best' ? 'Ready · lighter model' : 'Ready') +
        (st.ms ? ` · ${(st.ms / 1000).toFixed(1)} s` : '') : st.state === 'error' ? 'Problem' : 'Starting';
    $('speechState').textContent = label;
    $('speechState').classList.toggle('on', on && st.state === 'ready');
    $('speechProgressBox').hidden = !(on && st.state === 'loading' && done > 0 && done < 1);
    $('speechProgress').style.width = `${Math.round(done * 100)}%`;
    // A pass that takes long makes following lag. The best model switches to
    // the lighter one by itself; slower than that, other apps are the cause.
    const slow = on && st.state === 'ready' && st.ms > 3000 && st.model !== 'best';
    $('speechMessage').hidden = !((on && st.state === 'error' && st.message) || slow);
    $('speechMessage').textContent = slow ? `Recognition takes ${(st.ms / 1000).toFixed(1)} s on this computer, so following lags. Closing other heavy apps helps.` : st.message || '';
  }

  // ---------- Getting the speech models on this computer ----------
  const gb = (bytes) => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;
  const timeLeft = (s) => s >= 5400 ? `about ${Math.round(s / 3600)} hours left` : s >= 90 ? `about ${Math.round(s / 60)} min left` : s > 0 ? 'about a minute left' : '';
  let modelsSeen = false;   // a download ran since this window opened
  let modelsHide = 0;
  function showModels(m) {
    if (!m) return;
    const part = m.total ? `${Math.floor(m.loaded / m.total * 100)}% of ${gb(m.total)}` : '';
    const checking = m.state === 'ready' && state && !state.settings.wordFollow && state.speech && state.speech.state === 'loading';
    if (['downloading', 'waiting', 'disk', 'paused'].includes(m.state) || checking) { modelsSeen = true; clearTimeout(modelsHide); modelsHide = 0; }
    const view = checking ? ['Almost ready.', 'Checking speech recognition on this computer…', '', ''] : {
      downloading: ['Getting Follow my words ready.', `Downloading speech recognition, once: ${part}${timeLeft(m.secondsLeft) ? `, ${timeLeft(m.secondsLeft)}` : ''}. Everything else works meanwhile.`, 'Pause', ''],
      waiting: ['Waiting for the internet.', `The speech recognition download (${part}) goes on by itself. If other sites open, a firewall may be blocking huggingface.co.`, 'Pause', 'problem'],
      disk: ['Not enough free space.', `Speech recognition needs about ${gb(m.total - m.loaded + 500e6)} free on this computer. The download goes on by itself once there is room.`, 'Pause', 'problem'],
      paused: ['Follow my words is not ready.', `It needs speech recognition, downloaded once (${part}).`, 'Download now', 'problem'],
      ready: ['Follow my words is ready.', 'It works offline from now on.', 'OK', 'done']
    }[m.state];
    $('models').hidden = !view || !modelsSeen;
    if (!view) return;
    $('modelsTitle').textContent = view[0];
    $('modelsText').textContent = view[1];
    $('btnModels').textContent = view[2];
    $('btnModels').hidden = !view[2];
    $('models').className = `models ${view[3]}`;
    $('modelsMeter').hidden = m.state === 'ready' || !m.total;
    $('modelsProgress').style.width = `${m.total ? m.loaded / m.total * 100 : 0}%`;
    if (m.state === 'ready' && !checking && modelsSeen && !modelsHide) modelsHide = setTimeout(() => { modelsSeen = false; modelsHide = 0; $('models').hidden = true; }, 20000);
  }
  $('btnModels').addEventListener('click', () => {
    const now = state && state.models ? state.models.state : '';
    if (now === 'paused') api.resumeModels();
    else if (now === 'ready') { modelsSeen = false; $('models').hidden = true; }
    else api.pauseModels();
  });

  // The two voice modes exclude each other.
  $('wordFollow').addEventListener('change', (e) => api.command('settings', e.target.checked ? { wordFollow: true, voiceMode: false } : { wordFollow: false }));
  $('speechLanguage').addEventListener('change', (e) => api.command('settings', { speechLanguage: e.target.value }));

  // ---------- Voice-activated scrolling ----------
  // Measures the microphone level only; nothing is recorded or sent anywhere.
  const voice = { on: false, threshold: 0.04, stream: null, ctx: null, timer: null, speaking: false, lastLoud: 0 };
  function showVoice(speaking) {
    $('voiceState').textContent = !voice.on ? 'Off' : speaking ? 'Speaking' : 'Listening';
    $('voiceState').classList.toggle('on', voice.on && speaking);
    $('voiceState').classList.toggle('listen', voice.on && !speaking);
    $('micLevel').classList.toggle('speaking', speaking);
  }
  async function listMics() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const sel = $('micSelect');
      const prev = sel.value;
      sel.innerHTML = '<option value="">Default microphone</option>' + devices.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')
        .map((d, i) => `<option value="${ScriptFormat.escapeHtml(d.deviceId)}">${ScriptFormat.escapeHtml(d.label || `Microphone ${i + 1}`)}</option>`).join('');
      sel.value = prev;
    } catch { /* no devices */ }
  }
  async function startMic() {
    stopMic();
    const ok = await api.micAccess();
    if (!ok) { toast('Allow PrompterDeck to use the microphone in System Settings → Privacy'); api.command('settings', { voiceMode: false }); return; }
    try {
      const deviceId = $('micSelect').value;
      voice.stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
    } catch (err) {
      toast(`Microphone not available: ${err.message}`);
      api.command('settings', { voiceMode: false });
      return;
    }
    listMics();
    voice.ctx = new AudioContext();
    const src = voice.ctx.createMediaStreamSource(voice.stream);
    const analyser = voice.ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    voice.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      $('micLevel').style.width = `${Math.min(100, rms / 0.3 * 100)}%`;
      const now = Date.now();
      if (rms > voice.threshold) voice.lastLoud = now;
      // Keep moving through short gaps between words.
      const speaking = now - voice.lastLoud < 700;
      if (speaking !== voice.speaking) {
        voice.speaking = speaking;
        api.command('voice', speaking);
        showVoice(speaking);
      }
    }, 40);
  }
  function stopMic() {
    clearInterval(voice.timer);
    if (voice.stream) voice.stream.getTracks().forEach((t) => t.stop());
    if (voice.ctx) voice.ctx.close().catch(() => {});
    voice.stream = voice.ctx = voice.timer = null;
    $('micLevel').style.width = '0';
    if (voice.speaking) { voice.speaking = false; api.command('voice', false); }
  }
  function setVoice(on) {
    voice.on = on;
    if (on) startMic(); else stopMic();
    showVoice(false);
  }
  $('voiceMode').addEventListener('change', (e) => api.command('settings', e.target.checked ? { voiceMode: true, wordFollow: false } : { voiceMode: false }));
  $('micSelect').addEventListener('change', () => { if (voice.on) startMic(); });

  // ---------- State from the hub ----------
  function applyState(s) {
    state = s;
    if (document.activeElement !== $('title')) $('title').value = s.script.title;
    if (!localEdit && $('script').value !== s.script.text) {
      $('script').value = s.script.text;
      updateStats(s.script.text);
    }
    const st = s.settings;
    $('speed').value = st.speed;
    $('speedVal').textContent = st.speed;
    for (const key of ranges) {
      if (document.activeElement !== $(key)) $(key).value = st[key];
      const label = document.querySelector(`b[data-for="${key}"]`);
      if (label) label.textContent = format[key](st[key]);
    }
    for (const key of checks) $(key).checked = Boolean(st[key]);
    $('voiceMode').checked = st.voiceMode;
    $('wordFollow').checked = st.wordFollow;
    if (document.activeElement !== $('speechLanguage')) $('speechLanguage').value = st.speechLanguage;
    showSpeech(s.speech);
    showModels(s.models);
    if (document.activeElement !== $('font')) $('font').value = st.font;
    $('micThreshold').style.left = `${Math.min(100, st.voiceThreshold / 0.3 * 100)}%`;
    voice.threshold = st.voiceThreshold;
    if (st.voiceMode !== voice.on) setVoice(st.voiceMode);
    showEta(s.transport.eta);
    $('alignCenter').checked = st.align === 'center';
    for (const key of ['textColor', 'background', 'cueColor']) if (document.activeElement !== $(key)) $(key).value = st[key];
    if (document.activeElement !== $('showOpens')) $('showOpens').value = st.showOpens;
    if (document.activeElement !== $('outputArea')) $('outputArea').value = st.outputArea;
    if (document.activeElement !== $('overlayDisplay') && [...$('overlayDisplay').options].some((o) => o.value === String(st.overlayDisplay))) $('overlayDisplay').value = String(st.overlayDisplay);
    showPresentation(s.presentation);
    const playing = s.transport.playing;
    $('btnPlay').textContent = playing ? '❚❚ Pause' : '▶ Play';
    $('btnPlay').classList.toggle('playing', playing);
  }
  api.onState(applyState);

  (async function init() {
    const info = await api.info();
    urls = info.urls;
    $('preview').src = `http://127.0.0.1:${info.port || port}/prompter?role=preview`;
    state = await api.state();
    fillDisplays(info.displays);
    setOutput(info.outputOpen);
    setOverlay(info.overlayOpen);
    $('shortcuts').innerHTML = info.shortcuts.map((k) => `<li><kbd>${ScriptFormat.escapeHtml(k.accel)}</kbd> ${ScriptFormat.escapeHtml(k.label)}</li>`).join('');
    if (info.qr) $('qr').src = info.qr; else $('qr').alt = 'Connect this computer to a network to use the phone remote';
    $('remoteUrl').textContent = urls.remote[0] || 'No network connection';
    $('obsUrl').textContent = urls.obs;
    $('apiUrl').textContent = urls.api;
    document.title = `PrompterDeck ${info.version}`;
    applyState(await api.state());
    await refreshLibrary();
  })();
})();
