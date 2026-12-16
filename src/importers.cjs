'use strict';
// Reads scripts from .txt, .md and .docx files into PrompterDeck's plain-text format.
const fs = require('fs');
const path = require('path');

function decodeXml(text) {
  return text
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}

// Minimal DOCX reader: paragraphs, headings (Heading1-3 / Title styles) and bold runs.
function docxXmlToText(xml) {
  const out = [];
  const paragraphs = xml.match(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g) || [];
  for (const p of paragraphs) {
    const style = /<w:pStyle w:val="([^"]+)"/.exec(p);
    const isHeading = style && /^(Heading[1-3]|Title|Naslov|berschrift)/i.test(style[1]);
    let text = '';
    const runs = p.match(/<w:r[ >][\s\S]*?<\/w:r>/g) || [];
    for (const r of runs) {
      const bold = /<w:b(?:\s+w:val="(?:1|true|on)")?\s*\/>/.test(r) && !/<w:b w:val="(?:0|false|off)"/.test(r);
      let piece = '';
      for (const m of r.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) {
        if (m[0] === '<w:tab/>') piece += ' ';
        else if (m[0] === '<w:br/>') piece += '\n';
        else piece += decodeXml(m[1]);
      }
      if (bold && piece.trim() && !isHeading) piece = `**${piece}**`;
      text += piece;
    }
    text = text.replace(/\*\*\*\*/g, '');
    out.push(isHeading && text.trim() ? `# ${text.trim()}` : text);
  }
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function readDocx(file) {
  const AdmZip = require('adm-zip');
  const zip = new AdmZip(file);
  const entry = zip.getEntry('word/document.xml');
  if (!entry) throw new Error('This .docx file has no document text.');
  return docxXmlToText(entry.getData().toString('utf8'));
}

function importFile(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.docx') return readDocx(file);
  if (ext === '.txt' || ext === '.md' || ext === '.text' || ext === '') {
    return fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  }
  throw new Error(`PrompterDeck can open .pptx, .docx, .txt and .md files, not ${ext}.`);
}

module.exports = { importFile, docxXmlToText };
