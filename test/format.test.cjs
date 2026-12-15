'use strict';
const test = require('node:test');
const assert = require('node:assert');
const F = require('../ui/script-format.js');

test('parses headings, paragraphs, cues and bold', () => {
  const blocks = F.parse('# Intro\nHello **there**\n[smile]\n\nSecond');
  assert.deepStrictEqual(blocks.map((b) => b.type), ['heading', 'paragraph', 'paragraph']);
  assert.match(blocks[1].html, /<strong>there<\/strong>/);
  assert.match(blocks[1].html, /<span class="cue">smile<\/span>/);
});

test('escapes HTML in scripts', () => {
  const html = F.toHtml(F.parse('<img src=x onerror=alert(1)>'));
  assert.ok(!html.includes('<img'));
  assert.match(html, /&lt;img/);
});

test('numbers sections in order', () => {
  const html = F.toHtml(F.parse('# A\nx\n# B\ny'));
  assert.match(html, /data-section="0"[\s\S]*data-section="1"/);
});

test('counts words without cues and markup', () => {
  assert.strictEqual(F.stats('# Title\none two [cue here] **three**').words, 4);
});

test('speed scales with font size and stops at 0', () => {
  assert.strictEqual(F.pixelsPerSecond(0, 64), 0);
  assert.ok(F.pixelsPerSecond(10, 100) > F.pixelsPerSecond(10, 50));
  assert.strictEqual(F.pixelsPerSecond(99, 64), F.pixelsPerSecond(20, 64));
});
