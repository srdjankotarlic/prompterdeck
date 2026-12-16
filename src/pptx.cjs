'use strict';
// Reads slides, slide titles and speaker notes from PowerPoint files. It
// follows the package relationships (presentation -> slide -> notes slide),
// so each note stays with its slide even after slides were moved around.
const fs = require('fs');
const path = require('path');

const EXTENSIONS = new Set(['.pptx', '.pptm', '.ppsx', '.ppsm', '.potx', '.potm']);

function isPresentationFile(file) {
  return EXTENSIONS.has(path.extname(String(file || '')).toLowerCase());
}

function decodeXml(text) {
  return String(text)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}

function attributes(source) {
  const out = {};
  for (const m of String(source).matchAll(/([\w:]+)="([^"]*)"/g)) out[m[1]] = decodeXml(m[2]);
  return out;
}

function readPart(zip, part) {
  const entry = part && zip.getEntry(part);
  return entry ? entry.getData().toString('utf8') : null;
}

// Relationship id -> { type, target } for one package part.
function relationships(zip, part) {
  const dir = path.posix.dirname(part);
  const xml = readPart(zip, path.posix.join(dir, '_rels', `${path.posix.basename(part)}.rels`));
  const out = {};
  if (!xml) return out;
  for (const m of xml.matchAll(/<Relationship\b([^>]*?)\/?>/g)) {
    const a = attributes(m[1]);
    if (!a.Id || !a.Target || a.TargetMode === 'External') continue;
    const target = a.Target.startsWith('/') ? a.Target.slice(1) : path.posix.join(dir, a.Target);
    out[a.Id] = { type: a.Type || '', target: path.posix.normalize(target) };
  }
  return out;
}

// Shapes whose placeholder type is one of `types`. A placeholder without a
// type is a body placeholder.
function placeholderShapes(xml, types) {
  return (xml.match(/<p:sp\b[^>]*>[\s\S]*?<\/p:sp>/g) || []).filter((sp) => {
    const ph = /<p:ph\b([^>]*?)\/?>/.exec(sp);
    if (!ph) return false;
    return types.includes(attributes(ph[1]).type || 'body');
  });
}

function cleanText(text) {
  return decodeXml(text).replace(/\r\n?|\u000b|\u2028|\u2029/g, '\n').replace(/\t/g, ' ');
}

// One text run, wrapped in **…** when bold. Bold is marked line by line,
// because PrompterDeck reads emphasis within a line.
function runText(xml, keepBold) {
  const t = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/.exec(xml);
  const text = t ? cleanText(t[1]) : '';
  const props = /<a:rPr\b([^>]*?)\/?>/.exec(xml);
  const b = props ? attributes(props[1]).b : undefined;
  if (!keepBold || !(b === '1' || b === 'true')) return text;
  return text.split('\n').map((line) => {
    const m = /^(\s*)(.*?)(\s*)$/.exec(line);
    return m[2] ? `${m[1]}**${m[2]}**${m[3]}` : line;
  }).join('\n');
}

// Text of a shape: one string per paragraph, line breaks kept as "\n".
function shapeParagraphs(sp, keepBold) {
  const out = [];
  for (const p of sp.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>|<a:p\b[^>]*\/>/g)) {
    let line = '';
    const body = p[1] || '';
    for (const m of body.matchAll(/<a:r\b[^>]*>([\s\S]*?)<\/a:r>|<a:fld\b[^>]*>([\s\S]*?)<\/a:fld>|<a:br\b[^>]*\/>|<a:br\b[^>]*>[\s\S]*?<\/a:br>/g)) {
      if (m[0].startsWith('<a:br')) line += '\n';
      else line += runText(m[1] !== undefined ? m[1] : m[2], keepBold);
    }
    out.push(line.replace(/\*\*\*\*/g, ''));
  }
  return out;
}

// Speaker notes as PrompterDeck text. A notes line written like a heading
// ("# Part two") becomes bold, so notes never add sections of their own.
function notesText(paragraphs) {
  return paragraphs.join('\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .map((line) => {
      const heading = /^\s*#{1,3}\s+(.*\S)\s*$/.exec(line);
      return heading ? `**${heading[1].replace(/\*\*/g, '')}**` : line;
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '');
}

function titleText(slideXml) {
  return placeholderShapes(slideXml, ['title', 'ctrTitle'])
    .map((sp) => shapeParagraphs(sp, false).join(' '))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fail(message) {
  const err = new Error(message);
  err.code = 'PPTX_UNREADABLE';
  return err;
}

// Reads a presentation file. Returns { slides: [{ number, id, hidden, title, notes }] }
// where number is the slide's position (PowerPoint's slide index) and id is
// PowerPoint's slide ID, which stays the same when slides are moved.
function readPresentation(file) {
  const ext = path.extname(String(file || '')).toLowerCase();
  if (ext === '.ppt' || ext === '.pps') throw fail('PrompterDeck reads .pptx files. Open this presentation in PowerPoint and save it as .pptx.');
  if (ext === '.key') throw fail('Export this Keynote presentation as PowerPoint (.pptx), then open the .pptx.');
  if (!fs.existsSync(file)) throw fail('The presentation file is no longer there.');
  const AdmZip = require('adm-zip');
  let zip;
  try {
    zip = new AdmZip(file);
  } catch {
    throw fail('PrompterDeck cannot read this file. If the presentation has a password, remove it in PowerPoint and save again.');
  }
  const presentationXml = readPart(zip, 'ppt/presentation.xml');
  if (!presentationXml) throw fail('This file is not a PowerPoint presentation.');
  const presentationRels = relationships(zip, 'ppt/presentation.xml');
  const list = /<p:sldIdLst\b[^>]*>([\s\S]*?)<\/p:sldIdLst>/.exec(presentationXml);
  const slides = [];
  for (const m of ((list && list[1]) || '').matchAll(/<p:sldId\b([^>]*?)\/?>/g)) {
    const a = attributes(m[1]);
    const rel = presentationRels[a['r:id']];
    const slideXml = rel ? readPart(zip, rel.target) : null;
    const slide = {
      number: slides.length + 1,
      id: Number(a.id) || 0,
      hidden: Boolean(slideXml && /<p:sld\b[^>]*\sshow="(?:0|false)"/.test(slideXml)),
      title: slideXml ? titleText(slideXml) : '',
      notes: ''
    };
    if (slideXml) {
      const notesRel = Object.values(relationships(zip, rel.target)).find((r) => /\/notesSlide$/.test(r.type));
      const notesXml = notesRel ? readPart(zip, notesRel.target) : null;
      if (notesXml) {
        slide.notes = notesText(placeholderShapes(notesXml, ['body']).flatMap((sp) => shapeParagraphs(sp, true)));
      }
    }
    slides.push(slide);
  }
  return { slides };
}

module.exports = { readPresentation, isPresentationFile, EXTENSIONS };
