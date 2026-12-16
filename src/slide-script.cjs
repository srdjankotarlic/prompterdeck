'use strict';
// Turns PowerPoint slides into a PrompterDeck script (one section per slide)
// and merges a new version of the presentation into a script the user has
// edited, slide by slide.
//
// A section belongs to a slide when its heading starts with the slide number:
// "# 3 · Opening", "# 3", "# 3. Opening". Users can keep that number and change
// the rest of the heading, or write their own sections without a number.

const HEADING = /^#{1,3}\s+(.+?)\s*$/;
const SLIDE_NUMBER = /^(\d{1,4})(?=\s*$|\s*[·.:)\-–—|])/;

function slideNumberOf(heading) {
  const m = SLIDE_NUMBER.exec(String(heading || '').trim());
  return m ? Number(m[1]) : null;
}

function slideHeading(slide, options = {}) {
  return options.titles !== false && slide.title ? `${slide.number} · ${slide.title}` : String(slide.number);
}

// The slides that get a section, as { order: [id], slides: { id: { number, heading, body } } }.
function slideSections(slides, options = {}) {
  const out = { order: [], slides: {} };
  for (const slide of slides || []) {
    if (options.skipHidden !== false && slide.hidden) continue;
    if (options.skipEmpty && !String(slide.notes || '').trim()) continue;
    const id = String(slide.id || `n${slide.number}`);
    if (out.slides[id]) continue;
    out.order.push(id);
    out.slides[id] = { number: slide.number, heading: slideHeading(slide, options), body: String(slide.notes || '') };
  }
  return out;
}

function sectionText(heading, body) {
  return body ? `# ${heading}\n${body}` : `# ${heading}`;
}

function sectionsText(sections) {
  const parts = sections.order.map((id) => sectionText(sections.slides[id].heading, sections.slides[id].body));
  return parts.length ? `${parts.join('\n\n')}\n` : '';
}

// Compares section bodies the way the prompter shows them: trailing spaces
// and extra blank lines do not count as edits.
function normalize(body) {
  return String(body || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''))
    .join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}

// Splits a script into the text before the first heading and its sections.
function parseScript(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const preamble = [];
  const sections = [];
  let current = null;
  for (const line of lines) {
    const h = HEADING.exec(line.replace(/\s+$/, ''));
    if (h) {
      current = { heading: h[1], number: slideNumberOf(h[1]), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  for (const s of sections) s.body = normalize(s.lines.join('\n'));
  return { preamble: normalize(preamble.join('\n')), sections };
}

// Index (among all headings) of the section that belongs to a slide number.
function sectionIndexForSlide(text, number) {
  const { sections } = parseScript(text);
  return sections.findIndex((s) => s.number === Number(number));
}

function renumber(heading, number) {
  return String(heading).replace(SLIDE_NUMBER, String(number));
}

// Three-way merge, slide by slide.
//   text:  the script as it is now in PrompterDeck (maybe edited by the user)
//   base:  the sections PowerPoint gave last time (slideSections output)
//   fresh: the sections PowerPoint gives now
// A slide the user did not edit takes the new notes. A slide the user edited
// keeps the edit unless PowerPoint changed that slide's notes too: then
// PowerPoint wins and the slide is listed in `replaced`. Sections the user
// wrote without a slide number stay after the slide they followed.
function mergeSlideScript({ text, base, fresh }) {
  base = base || { order: [], slides: {} };
  const parsed = parseScript(text);
  const byNumber = new Map();
  for (const id of base.order) if (base.slides[id]) byNumber.set(base.slides[id].number, id);

  const current = new Map();          // slide id -> section
  const after = new Map([['', []]]);  // slide id ('' = top) -> sections without a slide
  let anchor = '';
  for (const s of parsed.sections) {
    const id = s.number !== null ? byNumber.get(s.number) : undefined;
    if (id !== undefined && !current.has(id)) {
      current.set(id, s);
      if (fresh.slides[id]) { anchor = id; if (!after.has(id)) after.set(id, []); }
      else if (s.body !== normalize(base.slides[id].body)) {
        // Removed in PowerPoint after the user edited it: nothing to merge into.
        s.removedWithEdits = true;
      }
    } else {
      after.get(anchor).push(s);
    }
  }

  const replaced = [];
  const removed = [];
  const added = [];
  const out = [];
  if (parsed.preamble) out.push(parsed.preamble);
  for (const s of after.get('')) out.push(sectionText(s.heading, s.body));

  for (const id of fresh.order) {
    const f = fresh.slides[id];
    const b = base.slides[id];
    const cur = current.get(id);
    if (b && cur) {
      let body;
      if (cur.body === normalize(b.body)) body = f.body;
      else if (normalize(f.body) === normalize(b.body)) body = cur.body;
      else { body = f.body; replaced.push(f.number); }
      const heading = cur.heading === b.heading ? f.heading : renumber(cur.heading, f.number);
      out.push(sectionText(heading, body));
    } else if (b && !cur) {
      // The user deleted this section. Bring it back only if PowerPoint changed it.
      if (normalize(f.body) !== normalize(b.body) || f.heading !== b.heading) { out.push(sectionText(f.heading, f.body)); added.push(f.number); }
    } else {
      out.push(sectionText(f.heading, f.body));
      added.push(f.number);
    }
    for (const s of after.get(id) || []) out.push(sectionText(s.heading, s.body));
  }
  for (const id of base.order) {
    if (fresh.slides[id]) continue;
    removed.push(base.slides[id].number);
    const cur = current.get(id);
    if (cur && cur.removedWithEdits) replaced.push(base.slides[id].number);
  }

  const merged = out.length ? `${out.join('\n\n')}\n` : '';
  return {
    text: merged,
    base: { order: [...fresh.order], slides: JSON.parse(JSON.stringify(fresh.slides)) },
    replaced,
    removed,
    added,
    changed: normalize(merged) !== normalize(text)
  };
}

module.exports = {
  slideSections, sectionsText, slideHeading, slideNumberOf, parseScript, sectionIndexForSlide, mergeSlideScript, normalize
};
