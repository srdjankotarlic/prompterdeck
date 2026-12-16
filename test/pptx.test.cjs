'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readPresentation, isPresentationFile } = require('../src/pptx.cjs');
const { makePptx } = require('./pptx-fixture.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-pptx-'));

test('reads slides in show order with titles, hidden flags and notes', () => {
  const file = path.join(dir, 'deck.pptx');
  makePptx(file, [
    { id: 300, title: 'Dobro ve&#x10D;e', titleType: 'ctrTitle', notesXml: [
      '<a:p><a:r><a:rPr lang="sr"/><a:t>Pozdravi </a:t></a:r><a:r><a:rPr lang="sr" b="1"/><a:t>publiku</a:t></a:r><a:r><a:t> &amp; zahvali</a:t></a:r></a:p>',
      '<a:p><a:endParaRPr lang="sr"/></a:p>',
      '<a:p><a:r><a:t>Prvi red</a:t></a:r><a:br><a:rPr lang="sr"/></a:br><a:r><a:t>drugi red</a:t></a:r></a:p>',
      '<a:p><a:r><a:t># Deo dva</a:t></a:r></a:p>',
      '<a:p><a:r><a:t>[PAUZA] &lt;tiho&gt;</a:t></a:r></a:p>'
    ] },
    { id: 256, title: 'Agenda', notes: 'Tri tačke.', slideNumberPlaceholder: true },
    { id: 301, title: 'Skriveno', notes: 'Tajna', hidden: true },
    { id: 302 }
  ]);
  const { slides } = readPresentation(file);
  assert.deepStrictEqual(slides, [
    { number: 1, id: 300, hidden: false, title: 'Dobro veče', notes: 'Pozdravi **publiku** & zahvali\n\nPrvi red\ndrugi red\n**Deo dva**\n[PAUZA] <tiho>' },
    { number: 2, id: 256, hidden: false, title: 'Agenda', notes: 'Tri tačke.' },
    { number: 3, id: 301, hidden: true, title: 'Skriveno', notes: 'Tajna' },
    { number: 4, id: 302, hidden: false, title: '', notes: '' }
  ]);
});

test('bold that spans a line break is marked on each line', () => {
  const file = path.join(dir, 'bold.pptx');
  makePptx(file, [{ id: 256, notesXml: ['<a:p><a:r><a:rPr b="1"/><a:t>Jedan\nDva </a:t></a:r><a:r><a:t>tri</a:t></a:r></a:p>'] }]);
  assert.strictEqual(readPresentation(file).slides[0].notes, '**Jedan**\n**Dva** tri');
});

test('explains files it cannot read', () => {
  assert.ok(isPresentationFile('a/b/Show.PPTX'));
  assert.ok(isPresentationFile('show.ppsx'));
  assert.ok(!isPresentationFile('show.ppt'));
  assert.throws(() => readPresentation(path.join(dir, 'old.ppt')), /save it as \.pptx/);
  assert.throws(() => readPresentation(path.join(dir, 'talk.key')), /Keynote/);
  const notZip = path.join(dir, 'locked.pptx');
  fs.writeFileSync(notZip, Buffer.from('D0CF11E0A1B11AE1', 'hex'));
  assert.throws(() => readPresentation(notZip), /password/);
  assert.throws(() => readPresentation(path.join(dir, 'missing.pptx')), /no longer there/);
});
