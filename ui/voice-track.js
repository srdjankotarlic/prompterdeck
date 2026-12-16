// Follows a speaker through the script word by word. Speech recognition
// (Whisper) hears the last few seconds again and again; this file finds where
// those words are in the script. Shared by the prompter page and the Node tests.
//
// It looks only a little behind and a limited way ahead of the current place,
// and it needs several matching words before it moves, so a repeated phrase
// or a misheard word never throws the prompter to another part of the script.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VoiceTrack = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CYRILLIC = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k',
    л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u',
    ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's', й: 'j', ы: 'y', э: 'e', ю: 'ju', я: 'ja', ё: 'e',
    ь: '', ъ: '', ѓ: 'g', ќ: 'k', ѕ: 'dz', і: 'i', ї: 'ji', є: 'je', ґ: 'g'
  };

  // One spelling for every way a word can come back: Latin or Cyrillic,
  // with or without č ć š ž đ, any case, no punctuation.
  function normalize(word) {
    let w = String(word).toLowerCase();
    w = w.replace(/[Ѐ-ӿ]/g, (ch) => (ch in CYRILLIC ? CYRILLIC[ch] : ch));
    w = w.replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
    w = w.replace(/ß/g, 'ss').replace(/[æ]/g, 'ae').replace(/[ø]/g, 'o');
    return w.replace(/[^\p{L}\p{N}]+/gu, '');
  }

  const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu;

  function tokenize(text) {
    const out = [];
    for (const m of String(text).matchAll(WORD)) {
      const n = normalize(m[0]);
      if (n) out.push(n);
    }
    return out;
  }

  function distance(a, b) {
    if (a === b) return 0;
    const prev = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      let diag = prev[0];
      prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const keep = prev[j];
        prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
        diag = keep;
      }
    }
    return prev[b.length];
  }

  // 0..1: how alike two normalized words are. Short words must match exactly;
  // longer ones may differ by a letter or two (Whisper's "dosili" for "došli").
  function similarity(a, b) {
    if (a === b) return 1;
    if (!a || !b) return 0;
    const len = Math.max(a.length, b.length);
    if (Math.min(a.length, b.length) <= 2) return 0;
    const s = 1 - distance(a, b) / len;
    return s >= (len >= 6 ? 0.6 : 0.7) ? s : 0;
  }

  const DEFAULTS = { behind: 12, ahead: 60, tail: 10, minWords: 2, farWords: 3, far: 25 };

  // script: normalized words of the script; current: index of the word at the
  // reading line; heard: normalized words just recognized (newest last).
  // Returns { next, matched, score } where next is the index of the word that
  // comes after the last one spoken, or null when it is not sure.
  function locate(script, current, heard, options) {
    const o = Object.assign({}, DEFAULTS, options);
    const words = heard.slice(-o.tail);
    if (words.length < 2 || !script.length) return null;
    const cur = Math.min(Math.max(0, current | 0), script.length);
    const lo = Math.max(0, cur - o.behind);
    const hi = Math.min(script.length, cur + o.ahead);
    const cols = hi - lo;
    if (cols <= 0) return null;
    // Local alignment of the heard words against the script window; a word
    // the speaker skipped or Whisper added costs a little, a match earns more.
    const H = words.length;
    let prevScore = new Float64Array(cols + 1);
    let prevCount = new Int32Array(cols + 1);
    let best = null;
    for (let i = 1; i <= H; i++) {
      const score = new Float64Array(cols + 1);
      const count = new Int32Array(cols + 1);
      for (let j = 1; j <= cols; j++) {
        const sim = similarity(words[i - 1], script[lo + j - 1]);
        let s = 0;
        let c = 0;
        if (sim > 0 && prevScore[j - 1] + 1 + sim > s) { s = prevScore[j - 1] + 1 + sim; c = prevCount[j - 1] + 1; }
        if (prevScore[j] - 0.9 > s) { s = prevScore[j] - 0.9; c = prevCount[j]; }     // a word heard but not in the script
        if (score[j - 1] - 0.6 > s) { s = score[j - 1] - 0.6; c = count[j - 1]; }    // a script word skipped
        score[j] = s;
        count[j] = c;
        // Only alignments that reach the newest heard words say where the
        // speaker is now, and they must end on a matching word.
        if (i >= H - 1 && sim > 0 && c > 0) {
          const end = lo + j - 1;
          const jump = end + 1 - cur;
          const need = jump > o.far ? o.farWords : o.minWords;
          if (c >= need) {
            const ranked = s - Math.abs(jump) * 0.03 - (H - i) * 0.5;
            if (!best || ranked > best.ranked) best = { next: end + 1, matched: c, score: s, ranked };
          }
        }
      }
      prevScore = score;
      prevCount = count;
    }
    if (!best) return null;
    return { next: best.next, matched: best.matched, score: best.score };
  }

  return { normalize, tokenize, similarity, locate };
});
