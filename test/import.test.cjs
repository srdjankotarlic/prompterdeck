'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const AdmZip = require('adm-zip');
const { importFile, docxXmlToText } = require('../src/importers.cjs');

const XML = `<?xml version="1.0"?><w:document xmlns:w="x"><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Opening</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Good </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>evening</w:t></w:r><w:r><w:t> &amp; welcome</w:t></w:r></w:p>
<w:p/>
<w:p><w:r><w:t>Line one</w:t><w:br/><w:t>Line two</w:t></w:r></w:p>
</w:body></w:document>`;

test('reads headings, bold runs and entities from DOCX XML', () => {
  const text = docxXmlToText(XML);
  assert.match(text, /^# Opening/);
  assert.match(text, /Good \*\*evening\*\* & welcome/);
  assert.match(text, /Line one\nLine two/);
});

test('imports .docx, .txt and .md files and rejects others', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promptline-'));
  const zip = new AdmZip();
  zip.addFile('word/document.xml', Buffer.from(XML));
  zip.writeZip(path.join(dir, 's.docx'));
  fs.writeFileSync(path.join(dir, 's.txt'), '﻿Hello');
  fs.writeFileSync(path.join(dir, 's.md'), '# Hi');
  fs.writeFileSync(path.join(dir, 's.pdf'), 'x');
  assert.match(importFile(path.join(dir, 's.docx')), /# Opening/);
  assert.strictEqual(importFile(path.join(dir, 's.txt')), 'Hello');
  assert.strictEqual(importFile(path.join(dir, 's.md')), '# Hi');
  assert.throws(() => importFile(path.join(dir, 's.pdf')), /\.pdf/);
});
