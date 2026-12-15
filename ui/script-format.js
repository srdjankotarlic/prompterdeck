// Turns a plain-text script into prompter blocks. Shared by the app windows,
// the browser views (phone, OBS) and the Node tests.
//
// Syntax, kept deliberately small so volunteers can type it:
//   # Heading        -> a section marker (PageUp/PageDown jump between them)
//   [note]           -> a cue for the speaker, shown smaller and in colour
//   **bold**         -> emphasis
//   blank line       -> new paragraph
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ScriptFormat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inline(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[([^\]\n]+)\]/g, '<span class="cue">$1</span>');
  }

  // Returns [{type: 'heading'|'paragraph', text, html}]
  function parse(source) {
    const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let para = [];
    const flush = () => {
      if (!para.length) return;
      const text = para.join('\n');
      blocks.push({ type: 'paragraph', text, html: para.map(inline).join('<br>') });
      para = [];
    };
    for (const raw of lines) {
      const line = raw.replace(/\s+$/, '');
      const heading = /^#{1,3}\s+(.+)$/.exec(line);
      if (heading) {
        flush();
        blocks.push({ type: 'heading', text: heading[1], html: inline(heading[1]) });
      } else if (!line.trim()) {
        flush();
      } else {
        para.push(line);
      }
    }
    flush();
    return blocks;
  }

  function toHtml(blocks) {
    let section = -1;
    return blocks.map((b) => {
      if (b.type === 'heading') {
        section += 1;
        return `<h2 class="section" data-section="${section}">${b.html}</h2>`;
      }
      return `<p>${b.html}</p>`;
    }).join('\n');
  }

  function stats(source) {
    const words = String(source || '').replace(/\[[^\]]*\]/g, ' ').replace(/[#*]/g, ' ')
      .split(/\s+/).filter(Boolean).length;
    return { words, minutesAt130wpm: words / 130 };
  }

  // Scroll speed in pixels per second for a speed setting (1-20) and font size.
  function pixelsPerSecond(speed, fontSize) {
    const s = Math.max(0, Math.min(20, Number(speed) || 0));
    return s * Math.max(12, Number(fontSize) || 64) * 0.12;
  }

  return { parse, toHtml, stats, escapeHtml, pixelsPerSecond };
});
