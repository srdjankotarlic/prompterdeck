# PromptLine

A teleprompter for Windows and Mac, built for live events, churches, studios and streamers.

- **Floating prompter for video calls**: a see-through window that stays on top under your webcam, with click-through and **hidden from screen sharing** (Zoom, Teams, Meet, OBS window capture).
- **Voice-activated scrolling**: the text moves while you speak and waits when you pause. Offline; audio never leaves the computer.
- **Global shortcuts** that work while Zoom or OBS has focus: Ctrl+Alt/Option+Shift+Space play/pause, +Up/Down speed, +Left/Right sections, +L lock the floating prompter.
- **Prompter on any screen**: send the script fullscreen to a second monitor or the screen under your teleprompter glass.
- **Mirror and flip** for beam-splitter glass.
- **Live preview**: Control shows exactly what the prompter shows. Edits appear instantly, even while it scrolls.
- **Phone remote**: scan the QR code, then play, pause, change speed and jump between sections from your phone. No app to install.
- **OBS**: add the prompter as a Custom Browser Dock or Browser Source, including a transparent overlay.
- **Clickers and keyboard**: Page Down / Page Up jump sections, B or . play and pause, arrow keys change speed.
- **Stream Deck and Bitfocus Companion**: simple HTTP commands such as `http://127.0.0.1:7788/api/toggle`.
- Opens `.txt`, `.md` and `.docx` scripts. Section headings, speaker cues and bold emphasis.
- Time left at the current speed (Control and phone), jump to the editor cursor (Ctrl/Cmd+J), five fonts, dim text already read.
- Countdown before start, reading-line arrows, colours, margins, line spacing and uppercase.

## Script format

```
# Section heading
Normal text. **Bold** for emphasis.
[Cue for the speaker: look at camera 2]

A blank line starts a new paragraph.
```

## HTTP commands

`GET http://127.0.0.1:7788/api/<command>` where the command is one of `play`, `pause`, `toggle`, `faster`, `slower`, `speed?value=8`, `bigger`, `smaller`, `mirror`, `flip`, `top`, `nextSection`, `prevSection`, `forward`, `back`, `seek?value=0.5`, `state`.

Requests from other devices need the session key from the app's QR code (`?t=…`). Only this computer can change the script and settings.

## Develop

```bash
npm install
npm start
npm test
npm run smoke
npm run stress
npm run build:mac
npm run build:win
```

## License

MIT. Official signed builds are sold to support development.
