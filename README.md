# PrompterDeck

**Read your script while you look at the camera.** PrompterDeck is a teleprompter for Mac and Windows. It costs $4, paid once.

![PrompterDeck: the script editor with a live preview of the prompter, and the phone remote](docs/img/prompterdeck-hero.png)

PrompterDeck scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock. You run it from the keyboard, a presentation clicker or your phone. It is made for anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events.

**[Get PrompterDeck on itch.io · $4](https://srdjankotarlic.itch.io/prompterdeck)** · or [sponsor on GitHub](https://github.com/sponsors/srdjankotarlic) (the $4 one-time tier) · [Website and guides](https://srdjankotarlic.github.io/prompterdeck/)

One payment, no subscription, no account. Works offline. Windows 10/11 (64-bit) and Macs with Apple silicon (macOS 12 or newer).

## What it does

- **PowerPoint speaker notes, automatically**: open or drop a `.pptx` and each slide's notes become a section. Turn on **Follow the slide show** and the prompter jumps to the notes of the slide on screen, waits at the end of each slide and loads the next presentation by itself, also when StageDeck runs the show. Save in PowerPoint and the notes update, with your PrompterDeck edits kept slide by slide.
- **Big, clear text on any screen**: fullscreen on a second monitor, a TV or teleprompter glass, with mirror and vertical flip. Yellow arrows mark the line to read.
- **Notes under your webcam**: a see-through floating prompter that stays on top during calls and recordings, with click-through. On Windows 10 (version 2004 or newer) and 11 it is hidden from screen sharing. On a Mac, newer macOS versions let screen-sharing apps capture it, so share a single window there.
- **Scrolls when you speak**: voice-activated scrolling waits when you pause. It listens to your voice level only, offline, so any language works.
- **Phone remote**: scan the QR code with a phone on the same Wi-Fi. Nothing to install.
- **Clickers, keyboard and global shortcuts**: Page Down / Page Up jump between sections, B or . play and pause, and Ctrl+Alt/Option+Shift shortcuts work while Zoom or OBS has focus.
- **OBS, Stream Deck and Companion**: add the prompter as a Custom Browser Dock or Browser Source (also as a transparent overlay), and send simple HTTP commands such as `http://127.0.0.1:7788/api/toggle`.
- **Your script, your way**: paste text or open `.pptx`, `.docx`, `.txt` or `.md`. Headings become sections, `[notes]` become cues, `**bold**` stays bold, and you can edit while it runs.
- Time left at the current speed, jump to the editor cursor (Ctrl/Cmd+J), countdown, reading line, five fonts, colours, margins, line spacing, uppercase and dimmed text already read.

| | |
|---|---|
| ![Big, clear text on any screen](docs/img/prompterdeck-prompter.png) | ![The floating prompter under the webcam](docs/img/prompterdeck-floating.png) |
| ![The phone remote](docs/img/prompterdeck-phone.png) | ![Mirror for teleprompter glass](docs/img/prompterdeck-mirror.png) |

## Install

The installers are not code-signed yet, so the first start shows a warning.

- **Windows**: run the `PrompterDeck-…-Windows-Setup.exe` you downloaded. If SmartScreen appears, choose **More info → Run anyway**.
- **Mac**: open the DMG and drag PrompterDeck to Applications. If macOS says it can't verify the app, open **System Settings → Privacy & Security** and click **Open Anyway**. On macOS 14 and older you can also right-click PrompterDeck and choose **Open**.

## PowerPoint notes

1. Click **Open presentation…** in the PowerPoint notes card, or drop a `.pptx` on the PrompterDeck window. The notes of every slide become a section named after the slide, such as `# 2 · Agenda`.
2. Turn on **Follow the slide show**. Start the show in PowerPoint, in StageDeck or from a Stream Deck: PrompterDeck loads that presentation's notes and shows the notes of the slide on screen. With **Wait at the end of each slide**, scrolling stops after the last line of a slide's notes until the next slide.
3. Choose what happens **when a show starts**:
   - **Open the prompter screen**: fullscreen on the screen chosen under *Prompter screen*, usually the extended monitor, instead of PowerPoint's Presenter View. In StageDeck, give that monitor the role *none*. The prompter does not take the focus, so your clicker keeps driving PowerPoint. It closes a few seconds after the show ends.
   - **Over Presenter View on your own screen**: pick the screen with PowerPoint's notes under *Prompter screen* and set **Area** to **Right half**. The prompter covers the notes column and leaves the current and next slide visible; the whole screen, the left half, or the top or bottom half work too. If that screen is mirrored to a stage monitor, the talent reads the same prompter. Control it from the phone remote, the clicker (with *Follow the slide show*) or the global shortcuts.
   - **Open the floating prompter**: for a single screen, on top of the slide show.
   - **Do nothing**: read on the phone remote, in OBS or in a prompter you opened yourself.
4. On a Mac, the first time macOS asks whether PrompterDeck may control Microsoft PowerPoint. Click **OK**. To change it later: **System Settings → Privacy & Security → Automation**.

Write your notes in PowerPoint: `[cues]` become cues and bold stays bold. When you save the presentation, PrompterDeck reads the notes again. Your edits in PrompterDeck stay on the slides you edited; when the same slide changed in PowerPoint too, PowerPoint's notes win and **Undo update** brings your version back. Edits are remembered per presentation.

Options: skip hidden slides, skip slides without notes, slide titles in the headings. Stream Deck and the phone remote can turn following on and off (`follow`), and `slide?value=3` jumps to the notes of slide 3.

PowerPoint must run on the same computer. PrompterDeck reads `.pptx` files (save older `.ppt` files as `.pptx`). Files in a personal OneDrive are read from the OneDrive folder on the computer; for a presentation opened from SharePoint or the web, open a copy saved on the computer. Password-protected presentations cannot be read.


## Follow my words

Turn on **Follow my words**, pick the language and press Play. PrompterDeck listens to the microphone, recognizes what you say with Whisper on this computer, and keeps the next words on the reading line. When you stop or ad-lib, it waits. When you skip ahead or go back, even several paragraphs, it follows with a smooth move and lights up the words to say next; it needs several clear words before it moves far, so a phrase that appears twice or sounds alike elsewhere never throws it off. Digits and spoken numbers count as the same. The operator sees in Control what it hears, can click a word in the preview or move a line back or on, and following goes on from there. Serbian, Croatian, English and about twenty more languages work. The first time, it downloads its speech model once (about 80 MB); after that it works without the internet. The phone remote and the HTTP API (`/api/words`, `/api/wordsOn`, `/api/wordsOff`, `/api/word?value=N` to put word N on the reading line) can turn it on and off.

## Script format

```
# Section heading
Normal text. **Bold** for emphasis.
[Cue for the speaker: look at camera 2]

A blank line starts a new paragraph.
```

## HTTP commands

`GET http://127.0.0.1:7788/api/<command>` where the command is one of `play`, `pause`, `toggle`, `faster`, `slower`, `speed?value=8`, `bigger`, `smaller`, `mirror`, `flip`, `top`, `nextSection`, `prevSection`, `forward`, `back`, `seek?value=0.5`, `follow`, `followOn`, `followOff`, `slide?value=3`, `state`.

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
