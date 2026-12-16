'use strict';
// Writes small but realistic .pptx packages for the tests. Slide parts are
// numbered in reverse of the show order, and notes parts get their own
// numbers, so a reader that matches files by number gets them wrong.
const AdmZip = require('adm-zip');

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function escapeXml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function paragraphsXml(text) {
  return String(text).split('\n').map((line) => (line ? `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>` : '<a:p><a:endParaRPr lang="en-US"/></a:p>')).join('');
}

// slides: [{ id, title, titleType, notes, notesXml: [paragraph xml], hidden, slideNumberPlaceholder }]
function makePptx(file, slides) {
  const zip = new AdmZip();
  const count = slides.length;
  const presRels = [];
  const ids = [];
  slides.forEach((s, i) => {
    const slidePart = `slide${count - i}.xml`;
    const rid = `rId${i + 10}`;
    presRels.push(`<Relationship Id="${rid}" Type="${REL}/slide" Target="slides/${slidePart}"/>`);
    ids.push(`<p:sldId id="${s.id}" r:id="${rid}"/>`);
    const title = s.title === undefined ? '' :
      `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${s.titleType || 'title'}"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>${s.title}</a:t></a:r></a:p></p:txBody></p:sp>`;
    const body = '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Content 2"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Bullet on the slide, not a note</a:t></a:r></a:p></p:txBody></p:sp>';
    zip.addFile(`ppt/slides/${slidePart}`, Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}${s.hidden ? ' show="0"' : ''}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${title}${body}</p:spTree></p:cSld></p:sld>`));
    const slideRels = [`<Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`];
    if (s.notes !== undefined || s.notesXml) {
      const notesPart = `notesSlide${i + 7}.xml`;
      slideRels.push(`<Relationship Id="rId2" Type="${REL}/notesSlide" Target="../notesSlides/${notesPart}"/>`);
      const paras = s.notesXml ? s.notesXml.join('') : paragraphsXml(s.notes);
      const number = s.slideNumberPlaceholder ? `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Slide Number"/><p:cNvSpPr/><p:nvPr><p:ph type="sldNum" idx="5"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:fld id="{1}" type="slidenum"><a:t>${i + 1}</a:t></a:fld></a:p></p:txBody></p:sp>` : '';
      zip.addFile(`ppt/notesSlides/${notesPart}`, Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notes ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image"/><p:cNvSpPr/><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp>${number}</p:spTree></p:cSld></p:notes>`));
    }
    zip.addFile(`ppt/slides/_rels/${slidePart}.rels`, Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${slideRels.join('')}</Relationships>`));
  });
  zip.addFile('ppt/presentation.xml', Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${NS}><p:sldIdLst>${ids.join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`));
  zip.addFile('ppt/_rels/presentation.xml.rels', Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels.join('')}</Relationships>`));
  zip.addFile('[Content_Types].xml', Buffer.from('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'));
  zip.writeZip(file);
  return file;
}

module.exports = { makePptx };
