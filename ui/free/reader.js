'use strict';
const el = id => document.getElementById(id);
const script = el('script'), stage = el('stage'), text = el('text');
const speed = el('speed'), size = el('size'), position = el('position');
const upgrade = el('upgrade');
const storageKey = 'prompterdeck-free-draft';
const example = `Welcome to the show.

[Look into the lens]

Tonight we’re going behind the scenes. It starts with an empty room, a roll of tape and a very early call.

By the time the doors open, there’ll be a thousand people in the audience.

Let me show you how we got here.`;
let offset = 0, distance = 0, line = 0, frame = 0, lastTime = 0;
let hasText = false, expires = 0;
async function checkTrial() {
  const end = await window.prompterFree.status().catch(() => 0);
  if (end === expires && script.readOnly) return;
  if (!end || end !== expires) {
    expires = end;
    script.readOnly = !end;
    document.querySelector('.badge').textContent = end ? 'Trial until ' + new Date(end).toLocaleDateString() : 'Trial ended';
    pause();
    render();
  }
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ script: script.value, size: size.value, speed: speed.value }));
    el('saved').textContent = 'Saved on this device';
  } catch {
    el('saved').textContent = 'Not saved · Copy your text';
  }
}

function restore() {
  let draft;
  try { draft = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  if (typeof draft?.script === 'string') {
    script.value = draft.script;
    size.value = draft.size;
    speed.value = draft.speed;
    el('saved').textContent = 'Saved on this device';
  } else {
    script.value = example;
    el('saved').textContent = 'Sample script';
  }
}

function updateControls() {
  const ended = hasText && offset >= distance;
  el('playText').textContent = frame ? 'Pause' : ended ? 'Replay' : 'Play';
  el('state').textContent = frame ? 'Reading' : !hasText ? 'Add a script' : ended ? 'Finished' : offset ? 'Paused' : 'Ready';
  el('state').classList.toggle('playing', !!frame);
  el('play').classList.toggle('playing', !!frame);
  for (const control of [position, el('play'), el('rewind'), el('full')]) control.disabled = !hasText;
}

function seek(value) {
  offset = Math.max(0, Math.min(distance, value));
  text.style.transform = 'translateY(' + (-offset) + 'px)';
  position.value = distance ? 1000 * offset / distance : 0;
  position.style.setProperty('--pct', position.value / 10 + '%');
}

// Preserve relative progress when line wrapping changes.
function measure() {
  const fraction = distance ? offset / distance : 0;
  line = parseFloat(getComputedStyle(stage).lineHeight);
  distance = hasText ? text.getBoundingClientRect().height : 0;
  seek(fraction * distance);
  updateControls();
}

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  updateControls();
}

function tick(time) {
  const seconds = Math.max(0, Math.min(100, time - lastTime)) / 1000;
  lastTime = time;
  seek(offset + ScriptFormat.pixelsPerSecond(speed.value, Number(size.value)) * seconds);
  if (offset >= distance) pause();
  else frame = requestAnimationFrame(tick);
}

function play() {
  if (!hasText) return;
  stage.focus({ preventScroll: true });
  if (frame) return pause();
  if (offset >= distance) seek(0);
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
  updateControls();
}

function jump(value) {
  seek(value);
  if (offset >= distance) pause();
  else updateControls();
}

function rewind() {
  seek(0);
  pause();
  stage.focus();
}

function render() {
  const blocks = ScriptFormat.parse(script.value);
  hasText = blocks.length > 0;
  const words = (script.value.match(/\S+/gu) || []).length;
  if (!expires || Date.now() >= expires || words > 250) {
    hasText = false;
    pause();
    el('count').textContent = words + ' / 250';
    text.textContent = expires && Date.now() < expires ? 'Shorten to 250 words or get Pro.' : 'Trial unavailable. Copy your script and open it in Pro.';
    measure();
    return;
  }
  el('count').textContent = words + ' / 250 words';
  // The shared formatter escapes raw tags before adding cue and emphasis markup.
  text.innerHTML = ScriptFormat.toHtml(blocks);
  measure();
}

function preferences() {
  el('rate').value = speed.value;
  el('points').value = size.value + ' px';
  stage.style.fontSize = size.value + 'px';
  measure();
}

el('select').onclick = () => { script.focus(); script.select(); };
script.onfocus = pause;
script.oninput = () => {
  seek(0);
  pause();
  render();
  save();
};
for (const slider of [speed, size]) slider.oninput = () => { preferences(); save(); };
position.oninput = () => jump(distance * position.value / 1000);
stage.onwheel = event => {
  event.preventDefault();
  jump(offset + event.deltaY * (event.deltaMode === 1 ? line : event.deltaMode === 2 ? stage.clientHeight : 1));
};
stage.onclick = el('play').onclick = play;
el('rewind').onclick = rewind;
el('edit').onclick = () => {
  const editor = el('editor');
  editor.hidden = !editor.hidden;
  el('edit').setAttribute('aria-expanded', String(!editor.hidden));
  el('edit').textContent = editor.hidden ? 'Edit script' : 'Hide script';
  stage.focus();
};
el('full').onclick = async () => {
  try { await stage.requestFullscreen(); }
  catch { el('state').textContent = 'Full screen unavailable'; }
};
document.addEventListener('fullscreenchange', () => stage.focus());
el('license').onclick = async () => {
  pause();
  if (!await window.prompterFree.openLicense()) el('state').textContent = 'Could not open the license page';
};
el('pro').onclick = () => { pause(); upgrade.showModal(); };
upgrade.onclose = () => stage.focus();
el('buy').onclick = async () => {
  if (!await window.prompterFree.openCheckout()) {
    el('checkoutStatus').textContent = 'Open https://srdjankotarlic.itch.io/prompterdeck/purchase in your browser.';
  }
};
document.addEventListener('keydown', event => {
  if (upgrade.open || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (event.target === script) return;
  if (event.target.tagName === 'BUTTON' && event.code === 'Space') return;
  if (event.target.tagName === 'INPUT' && event.code !== 'Space') return;
  switch (event.code) {
    case 'Escape':
      if (!document.fullscreenElement) return;
      document.exitFullscreen();
      break;
    case 'Space': if (!event.repeat) play(); break;
    case 'Home': rewind(); break;
    case 'ArrowLeft': jump(offset - line); break;
    case 'ArrowRight': jump(offset + line); break;
    case 'ArrowUp':
    case 'ArrowDown':
      speed.value = Number(speed.value) + (event.code === 'ArrowUp' ? 1 : -1);
      preferences();
      save();
      break;
    default: return;
  }
  event.preventDefault();
});
restore();
preferences();
checkTrial();
setInterval(checkTrial, 1000);
new ResizeObserver(measure).observe(stage);
