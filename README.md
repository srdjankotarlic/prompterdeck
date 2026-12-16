# PromptLine

**Read your script while you look at the camera.** PromptLine is a teleprompter for Mac and Windows. It costs $4, paid once.

![PromptLine: the script editor with a live preview of the prompter, and the phone remote](docs/img/promptline-hero.png)

PromptLine scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock. You run it from the keyboard, a presentation clicker or your phone. It is made for anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events.

**[Get PromptLine on itch.io · $4](https://srdjankotarlic.itch.io/promptline)** · or [sponsor on GitHub](https://github.com/sponsors/srdjankotarlic) (the $4 one-time tier) · [Website and guides](https://srdjankotarlic.github.io/promptline/)

One payment, no subscription, no account. Works offline. Windows 10/11 (64-bit) and Macs with Apple silicon (macOS 12 or newer).

## What it does

- **Big, clear text on any screen**: fullscreen on a second monitor, a TV or teleprompter glass, with mirror and vertical flip. Yellow arrows mark the line to read.
- **Notes under your webcam**: a see-through floating prompter that stays on top during calls and recordings, with click-through. On Windows 10 (version 2004 or newer) and 11 it is hidden from screen sharing. On a Mac, newer macOS versions let screen-sharing apps capture it, so share a single window there.
- **Scrolls when you speak**: voice-activated scrolling waits when you pause. It listens to your voice level only, offline, so any language works.
- **Phone remote**: scan the QR code with a phone on the same Wi-Fi. Nothing to install.
- **Clickers, keyboard and global shortcuts**: Page Down / Page Up jump between sections, B or . play and pause, and Ctrl+Alt/Option+Shift shortcuts work while Zoom or OBS has focus.
- **OBS, Stream Deck and Companion**: add the prompter as a Custom Browser Dock or Browser Source (also as a transparent overlay), and send simple HTTP commands such as `http://127.0.0.1:7788/api/toggle`.
- **Your script, your way**: paste text or open `.docx`, `.txt` or `.md`. Headings become sections, `[notes]` become cues, `**bold**` stays bold, and you can edit while it runs.
- Time left at the current speed, jump to the editor cursor (Ctrl/Cmd+J), countdown, reading line, five fonts, colours, margins, line spacing, uppercase and dimmed text already read.

| | |
|---|---|
| ![Big, clear text on any screen](docs/img/promptline-prompter.png) | ![The floating prompter under the webcam](docs/img/promptline-floating.png) |
| ![The phone remote](docs/img/promptline-phone.png) | ![Mirror for teleprompter glass](docs/img/promptline-mirror.png) |

## Install

The installers are not code-signed yet, so the first start shows a warning.

- **Windows**: run the `PromptLine-…-Windows-Setup.exe` you downloaded. If SmartScreen appears, choose **More info → Run anyway**.
- **Mac**: open the DMG and drag PromptLine to Applications. If macOS says it can't verify the app, open **System Settings → Privacy & Security** and click **Open Anyway**. On macOS 14 and older you can also right-click PromptLine and choose **Open**.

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

Website and marketing images:

```bash
npm run screenshots   # real app screenshots with demo scripts, windows kept invisible
npm run graphics      # hero, gallery, itch.io cover, GitHub social preview, og:image
npm run site          # regenerates docs/ from scripts/gen-site.py
```

## License

MIT. The ready-to-install apps for Windows and Mac are sold for $4 to support development.
