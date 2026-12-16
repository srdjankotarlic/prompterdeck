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
  // Numbers: Whisper writes digits ("30") where the script may have words
  // ("trideset"), and the other way round. Digits become the spoken words,
  // joined into one token so a script word keeps one token.
  const SR_ONES = ['nula', 'jedan', 'dva', 'tri', 'cetiri', 'pet', 'sest', 'sedam', 'osam', 'devet', 'deset',
    'jedanaest', 'dvanaest', 'trinaest', 'cetrnaest', 'petnaest', 'sesnaest', 'sedamnaest', 'osamnaest', 'devetnaest'];
  const SR_TENS = ['', '', 'dvadeset', 'trideset', 'cetrdeset', 'pedeset', 'sezdeset', 'sedamdeset', 'osamdeset', 'devedeset'];
  const SR_HUNDREDS = ['', 'sto', 'dvesta', 'trista', 'cetiristo', 'petsto', 'seststo', 'sedamsto', 'osamsto', 'devetsto'];
  const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  let numberLanguage = 'sr';

  function setLanguage(lang) {
    numberLanguage = lang === 'en' ? 'en' : ['sr', 'hr', 'bs', 'mk', 'sl', 'auto'].includes(lang) ? 'sr' : '';
  }

  function under1000(n, en) {
    const out = [];
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (h) out.push(en ? `${EN_ONES[h]}hundred` : SR_HUNDREDS[h]);
    if (r || !out.length) {
      if (r < 20) out.push(en ? EN_ONES[r] : SR_ONES[r]);
      else {
        out.push(en ? EN_TENS[Math.floor(r / 10)] : SR_TENS[Math.floor(r / 10)]);
        if (r % 10) out.push(en ? EN_ONES[r % 10] : SR_ONES[r % 10]);
      }
    }
    return out.join('');
  }

  function spellNumber(digits) {
    if (!numberLanguage || digits.length > 6) return digits;
    const n = Number(digits);
    const en = numberLanguage === 'en';
    if (n < 1000) return under1000(n, en);
    const k = Math.floor(n / 1000);
    const rest = n % 1000;
    let thousands;
    if (en) thousands = `${under1000(k, true)}thousand`;
    else if (k === 1) thousands = 'hiljadu';
    else if (k % 10 >= 2 && k % 10 <= 4 && (k % 100 < 12 || k % 100 > 14)) thousands = `${under1000(k, false).replace(/dva$/, 'dve')}hiljade`;
    else thousands = `${under1000(k, false)}hiljada`;
    return thousands + (rest ? under1000(rest, en) : '');
  }

  function normalize(word) {
    if (/^\d+$/.test(String(word))) return spellNumber(String(word));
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

  // Sounds that come back spelled differently: a dropped h ("vala"),
  // ijekavian and ekavian forms, doubled letters.
  function fold(word) {
    return word.replace(/ije/g, 'e').replace(/h/g, '').replace(/(.)\1+/g, '$1');
  }

  const CHAR_DEFAULTS = { behind: 12, ahead: 60, tailChars: 36, minScore: 14, quality: 0.45, farQuality: 0.75, far: 20 };

  // Letter by letter: the newest heard letters (spaces removed, so split or
  // joined words do not matter) are aligned against the script window. A
  // swallowed or misheard letter costs a little; a run of matching letters
  // earns more. Returns the same shape as locate().
  function locateLetters(script, current, heard, options) {
    const o = Object.assign({}, CHAR_DEFAULTS, options);
    if (heard.length < 2 || !script.length) return null;
    const cur = Math.min(Math.max(0, current | 0), script.length);
    const lo = Math.max(0, cur - o.behind);
    const hi = Math.min(script.length, cur + o.ahead);
    let text = '';
    const owner = [];
    for (let w = lo; w < hi; w++) {
      const f = fold(script[w]);
      text += f;
      for (let k = 0; k < f.length; k++) owner.push(w);
    }
    let said = heard.map(fold).join('');
    if (said.length > o.tailChars) said = said.slice(-o.tailChars);
    const H = said.length;
    const C = text.length;
    if (H < 4 || !C) return null;
    let prev = new Float64Array(C + 1);
    let best = null;
    for (let i = 1; i <= H; i++) {
      const row = new Float64Array(C + 1);
      const ch = said.charCodeAt(i - 1);
      for (let j = 1; j <= C; j++) {
        const m = prev[j - 1] + (ch === text.charCodeAt(j - 1) ? 2 : -1);
        const v = Math.max(0, m, prev[j] - 1, row[j - 1] - 1);
        row[j] = v;
        // Only alignments that reach the newest letters tell where the
        // speaker is now, and they end on a matching letter.
        if (i >= H - 2 && v > 0 && ch === text.charCodeAt(j - 1)) {
          const end = owner[j - 1];
          const jump = end + 1 - cur;
          const quality = v / (2 * H);
          const need = jump > o.far ? o.farQuality : o.quality;
          if (v >= o.minScore && quality >= need) {
            const ranked = v - Math.abs(jump) * 0.25 - (H - i);
            // matched counts words, like locate(): matching letters over the
            // average word length in the window.
            if (!best || ranked > best.ranked) best = { next: end + 1, matched: Math.round(v / 2 / (C / (hi - lo))), score: v, ranked };
          }
        }
      }
      prev = row;
    }
    if (!best) return null;
    return { next: best.next, matched: best.matched, score: best.score };
  }

  // Words first (exact and close words), letters when the words are too
  // mangled; the more certain answer wins when both find a place.
  function follow(script, current, heard, options) {
    const byWords = locate(script, current, heard, options);
    const byLetters = locateLetters(script, current, heard, options);
    if (byWords && byLetters) {
      if (Math.abs(byWords.next - byLetters.next) <= 2) return byWords;
      // They disagree: the place nearer the speaker wins unless the other is
      // clearly better supported.
      const cur = current | 0;
      const [near, far] = Math.abs(byWords.next - cur) <= Math.abs(byLetters.next - cur) ? [byWords, byLetters] : [byLetters, byWords];
      return far.matched >= near.matched * 2 && far.matched >= 5 ? far : near;
    }
    return byWords || byLetters;
  }

  // Follows a speaker who may skip around. Near the current place the
  // ordinary rules apply. Anywhere else in the script a place is accepted
  // only with strong evidence: many matching words at once, or the same far
  // place heard twice in a row. A phrase that merely sounds alike somewhere
  // else never moves the prompter.
  class Tracker {
    constructor(tokens, options) {
      this.tokens = tokens;
      this.o = Object.assign({ confirmWithin: 6000, sure: 6 }, options);
      this.candidate = null;
    }

    // current: word at the reading line; heard: the recognized text.
    // Returns { next, jump } or null.
    hear(text, current, now = Date.now()) {
      const heard = tokenize(text);
      const n = this.tokens.length;
      const near = follow(this.tokens, current, heard);
      if (near) { this.candidate = null; return { next: near.next, jump: false }; }
      const anywhere = follow(this.tokens, current, heard, {
        behind: n, ahead: n, far: 0, farWords: 4, minWords: 4, farQuality: 0.8, minScore: 24
      });
      if (!anywhere) return null;
      // The same words elsewhere in the script (a repeated title or phrase):
      // wait for more words before choosing.
      const hidden = this.tokens.slice();
      for (let i = Math.max(0, anywhere.next - anywhere.matched - 4); i < Math.min(n, anywhere.next + 4); i++) hidden[i] = '\u0000';
      const other = follow(hidden, current, heard, {
        behind: n, ahead: n, far: 0, farWords: 3, minWords: 3, farQuality: 0.7, minScore: 18
      });
      if (other && other.matched >= anywhere.matched - 1) { this.candidate = null; return null; }
      if (anywhere.matched >= this.o.sure) { this.candidate = null; return { next: anywhere.next, jump: true }; }
      const c = this.candidate;
      if (c && now - c.at <= this.o.confirmWithin && anywhere.next >= c.next - 3 && anywhere.next <= c.next + 12) {
        this.candidate = null;
        return { next: anywhere.next, jump: true };
      }
      this.candidate = { next: anywhere.next, at: now };
      return null;
    }
  }

  return { normalize, tokenize, similarity, locate, locateLetters, follow, fold, Tracker, setLanguage, spellNumber };
});
