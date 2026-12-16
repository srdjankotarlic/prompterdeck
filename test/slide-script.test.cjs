'use strict';
const test = require('node:test');
const assert = require('node:assert');
const {
  slideSections, sectionsText, slideNumberOf, parseScript, sectionIndexForSlide, mergeSlideScript
} = require('../src/slide-script.cjs');
const ScriptFormat = require('../ui/script-format.js');

const deck = (overrides = []) => {
  const slides = [
    { number: 1, id: 300, hidden: false, title: 'Dobro veče', notes: 'Pozdravi publiku.' },
    { number: 2, id: 256, hidden: false, title: 'Agenda', notes: 'Tri tačke.' },
    { number: 3, id: 301, hidden: true, title: 'Skriveno', notes: 'Tajna' },
    { number: 4, id: 302, hidden: false, title: '', notes: '' }
  ];
  for (const o of overrides) Object.assign(slides.find((s) => s.id === o.id), o);
  return slides;
};

test('one section per slide, headed by number and title', () => {
  const sections = slideSections(deck());
  assert.deepStrictEqual(sections.order, ['300', '256', '302']);
  assert.strictEqual(sectionsText(sections), '# 1 · Dobro veče\nPozdravi publiku.\n\n# 2 · Agenda\nTri tačke.\n\n# 4\n');
  const blocks = ScriptFormat.parse(sectionsText(sections)).filter((b) => b.type === 'heading').map((b) => b.text);
  assert.deepStrictEqual(blocks, ['1 · Dobro veče', '2 · Agenda', '4']);
});

test('options: hidden slides, slides without notes and titles', () => {
  assert.deepStrictEqual(slideSections(deck(), { skipHidden: false }).order, ['300', '256', '301', '302']);
  assert.deepStrictEqual(slideSections(deck(), { skipEmpty: true }).order, ['300', '256']);
  assert.strictEqual(sectionsText(slideSections(deck(), { titles: false })), '# 1\nPozdravi publiku.\n\n# 2\nTri tačke.\n\n# 4\n');
});

test('a heading belongs to a slide only when it starts with the slide number', () => {
  assert.strictEqual(slideNumberOf('3 · Opening'), 3);
  assert.strictEqual(slideNumberOf('3'), 3);
  assert.strictEqual(slideNumberOf('12. Q&A'), 12);
  assert.strictEqual(slideNumberOf('7 - Demo'), 7);
  assert.strictEqual(slideNumberOf('3 Reasons to come'), null);
  assert.strictEqual(slideNumberOf('Slide 3'), null);
  assert.strictEqual(slideNumberOf('Welcome'), null);
});

test('finds the section of a slide even with sections of your own', () => {
  const text = '# Before the show\nHello\n\n# 1 · Dobro veče\nA\n\n# 2 · Agenda\nB\n';
  assert.strictEqual(sectionIndexForSlide(text, 2), 2);
  assert.strictEqual(sectionIndexForSlide(text, 1), 1);
  assert.strictEqual(sectionIndexForSlide(text, 9), -1);
  assert.strictEqual(parseScript(text).sections[0].number, null);
});

test('merge: untouched slides take the new notes', () => {
  const base = slideSections(deck());
  const fresh = slideSections(deck([{ id: 256, notes: 'Četiri tačke.' }]));
  const r = mergeSlideScript({ text: sectionsText(base), base, fresh });
  assert.strictEqual(r.text, sectionsText(fresh));
  assert.deepStrictEqual(r.replaced, []);
  assert.ok(r.changed);
});

test('merge: your edit stays when PowerPoint did not change that slide', () => {
  const base = slideSections(deck());
  const edited = sectionsText(base).replace('Pozdravi publiku.', 'Pozdravi publiku. [OSMEH]\n**Polako.**');
  const fresh = slideSections(deck([{ id: 256, notes: 'Četiri tačke.' }]));
  const r = mergeSlideScript({ text: edited, base, fresh });
  assert.match(r.text, /Pozdravi publiku\. \[OSMEH\]\n\*\*Polako\.\*\*/);
  assert.match(r.text, /# 2 · Agenda\nČetiri tačke\./);
  assert.deepStrictEqual(r.replaced, []);
});

test('merge: when both changed the same slide, PowerPoint wins and says so', () => {
  const base = slideSections(deck());
  const edited = sectionsText(base).replace('Tri tačke.', 'Moja verzija.');
  const fresh = slideSections(deck([{ id: 256, notes: 'Nova verzija.' }]));
  const r = mergeSlideScript({ text: edited, base, fresh });
  assert.match(r.text, /# 2 · Agenda\nNova verzija\./);
  assert.doesNotMatch(r.text, /Moja verzija/);
  assert.deepStrictEqual(r.replaced, [2]);
});

test('merge: new and moved slides follow PowerPoint, your sections stay in place', () => {
  const base = slideSections(deck());
  const text = '# Before the show\nMic check.\n\n' + sectionsText(base).replace('# 2 · Agenda\nTri tačke.', '# 2 · Agenda\nTri tačke.\n\n# Questions\nTake three.')
    .replace('# 1 · Dobro veče', '# 1 · Pozdrav');
  // A new slide goes in at position 1, so every old slide moves down one.
  const slides = [{ number: 1, id: 303, hidden: false, title: 'Novi', notes: 'Novo.' }, ...deck().map((s) => ({ ...s, number: s.number + 1 }))];
  const fresh = slideSections(slides);
  const r = mergeSlideScript({ text, base, fresh });
  assert.strictEqual(r.text,
    '# Before the show\nMic check.\n\n# 1 · Novi\nNovo.\n\n# 2 · Pozdrav\nPozdravi publiku.\n\n# 3 · Agenda\nTri tačke.\n\n# Questions\nTake three.\n\n# 5\n');
  assert.deepStrictEqual(r.added, [1]);
});

test('merge: removed slides go away; a removed slide you had edited is reported', () => {
  const base = slideSections(deck());
  const edited = sectionsText(base).replace('Tri tačke.', 'Moja agenda.');
  const fresh = slideSections(deck().filter((s) => s.id !== 256).map((s) => ({ ...s, number: s.number > 2 ? s.number - 1 : s.number })));
  const r = mergeSlideScript({ text: edited, base, fresh });
  assert.strictEqual(r.text, '# 1 · Dobro veče\nPozdravi publiku.\n\n# 3\n');
  assert.deepStrictEqual(r.removed, [2]);
  assert.deepStrictEqual(r.replaced, [2]);
});

test('merge: a section you deleted stays deleted unless PowerPoint changes it', () => {
  const base = slideSections(deck());
  const without = '# 1 · Dobro veče\nPozdravi publiku.\n\n# 4\n';
  assert.strictEqual(mergeSlideScript({ text: without, base, fresh: base }).text, without);
  const fresh = slideSections(deck([{ id: 256, notes: 'Promenjeno.' }]));
  assert.match(mergeSlideScript({ text: without, base, fresh }).text, /# 2 · Agenda\nPromenjeno\./);
});

test('merge: changing an option rewrites only untouched headings', () => {
  const base = slideSections(deck());
  const text = sectionsText(base).replace('# 2 · Agenda', '# 2 · Plan for tonight');
  const r = mergeSlideScript({ text, base, fresh: slideSections(deck(), { titles: false }) });
  assert.strictEqual(r.text, '# 1\nPozdravi publiku.\n\n# 2 · Plan for tonight\nTri tačke.\n\n# 4\n');
});
