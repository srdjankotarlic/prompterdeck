'use strict';
// The talk in every public picture: Maya Chen at Ferry Days, a made-up conference.
// The same show is on the StageDeck pages, so the pictures of both programs belong together.
const talk = {
  title: 'The boat that still runs on time',
  text: `# 1 · The boat that still runs on time
Good morning. I'm Maya, and I have taken the same boat to work for nineteen years.

[Wait for the room to settle]

It leaves at ten past six. It has never once waited for me.

# 2 · 6:10, every morning
At ten past six the harbour is still dark. There are eleven of us on the lower deck, and nobody talks.
**Then the horn goes**, and we all look up at the same time.

[Click for the photo]

That is the moment I want to talk about today.

# 3 · What the crew told us
We asked the crew how people know when to run.
"Nobody waits for the timetable," the captain said. "They wait for the horn."

[Pause]

So we moved the horn. Two minutes earlier, every morning, for one winter.
`
};
// The same words as speaker notes, one part per slide, with the bold kept as bold.
const xml = (line) => `<a:p>${line.split('**').map((t, i) => t && `<a:r><a:rPr lang="en-US"${i % 2 ? ' b="1"' : ''}/><a:t>${t}</a:t></a:r>`).join('')}</a:p>`;
const slides = talk.text.split(/^# \d · /m).slice(1).map((part, i) => {
  const [title, ...lines] = part.trim().split('\n');
  return { id: 256 + i, title, notesXml: lines.filter(Boolean).map(xml) };
});
const call = {
  title: 'Monday call',
  text: `# Opening
Morning, everyone. Three things, and then I'll let you go.

[Look at the camera]

The harbour office has moved the rehearsal to Thursday at nine. Same pier, same entrance.
Second, I still need two people for the lunch desk.
`
};
module.exports = { talk, slides, call };
