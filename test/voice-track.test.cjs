'use strict';
const test = require('node:test');
const assert = require('node:assert');
const VT = require('../ui/voice-track.js');

const SCRIPT = VT.tokenize(`Dobro veče i hvala vam što ste došli.
Danas ćemo pričati o tome kako crkva može bolje da služi zajednici.
Molim vas da isključite telefone.
Hvala vam. Sada molim pastora da izađe.
Danas ćemo pričati i o mladima, i o tome kako da ih uključimo.`);

const at = (word, from = 0) => SCRIPT.indexOf(VT.normalize(word), from);

test('one spelling for Latin, Cyrillic, diacritics and case', () => {
  assert.strictEqual(VT.normalize('Ђорђе'), 'djordje');
  assert.strictEqual(VT.normalize('Đorđe'), 'djordje');
  assert.strictEqual(VT.normalize('ČAŠA,'), 'casa');
  assert.strictEqual(VT.normalize('Љубав'), 'ljubav');
  assert.deepStrictEqual(VT.tokenize('Добро вече, hvala!'), ['dobro', 'vece', 'hvala']);
});

test('Whisper words with mistakes still find the place', () => {
  // What whisper-base really returned for the first two sentences.
  const heard = VT.tokenize('Dobro veče ih vala vam što ste dosili, da našćemo pričati o tom je kako cerkva mori bolje da služi za jednici');
  const r = VT.locate(SCRIPT, 0, heard);
  assert.ok(r, 'found');
  assert.strictEqual(r.next, at('zajednici') + 1);
});

test('follows word by word as the speaker goes on', () => {
  let cur = 0;
  const said = ['dobro veče i hvala', 'hvala vam što ste došli', 'došli danas ćemo pričati o tome'];
  for (const s of said) {
    const r = VT.locate(SCRIPT, cur, VT.tokenize(s));
    assert.ok(r && r.next >= cur, s);
    cur = r.next;
  }
  assert.strictEqual(cur, at('tome') + 1);
});

test('a phrase that comes twice matches the copy near the speaker, not the later one', () => {
  const second = at('danas', at('danas') + 1);
  const r = VT.locate(SCRIPT, at('danas'), VT.tokenize('danas ćemo pričati'));
  assert.strictEqual(r.next, at('pricati') + 1);
  // Near the second copy it follows the second copy.
  const r2 = VT.locate(SCRIPT, second, VT.tokenize('danas ćemo pričati'));
  assert.strictEqual(r2.next, at('pricati', second) + 1);
});

test('one word, or words from far away, do not move the prompter', () => {
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('hvala')), null);
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('ovo nema veze sa tekstom uopšte')), null);
  // The same two words exist far ahead; with only two words it waits.
  assert.strictEqual(VT.locate(SCRIPT, 0, VT.tokenize('mladima uključimo'), { ahead: 200 }), null);
});

test('a skipped sentence ahead is found when enough words match', () => {
  const r = VT.locate(SCRIPT, 0, VT.tokenize('molim vas da isključite telefone'));
  assert.strictEqual(r.next, at('telefone') + 1);
});

test('extra words from the speaker or noise at the end do not break it', () => {
  const r = VT.locate(SCRIPT, 0, VT.tokenize('hvala vam što ste došli eee'));
  assert.ok(r);
  assert.strictEqual(r.next, at('dosli') + 1);
});
