<img src="docs/img/icon-512.png" width="160" height="160" alt="PrompterDeck logo">

# PrompterDeck — voice-following teleprompter for Mac and Windows

![PrompterDeck: the script editor with a live preview of the prompter, and the phone remote](docs/img/prompterdeck-app-3200.webp)

**Read your script. Keep your eyes on the camera.** PrompterDeck scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock. You run it from the keyboard, a presentation clicker or your phone.

**[Try it for 30 days](https://github.com/srdjankotarlic/prompterdeck/releases/tag/trial-v1.4.1)** with one script of up to 250 words: [Windows x64](https://github.com/srdjankotarlic/prompterdeck/releases/download/trial-v1.4.1/PrompterDeck-Trial-Windows-x64.exe) · [Mac](https://github.com/srdjankotarlic/prompterdeck/releases/download/trial-v1.4.1/PrompterDeck-Trial-Mac-universal.dmg) · [SHA-256](https://github.com/srdjankotarlic/prompterdeck/releases/download/trial-v1.4.1/PrompterDeck-Trial-SHA256SUMS.txt)

**PrompterDeck Pro** follows your voice or PowerPoint slides, displays notes on a second screen and lets you control the script from a phone. One payment covers Windows and Mac: **[GitHub Sponsors, $20](https://github.com/sponsors/srdjankotarlic/sponsorships?tier_id=700555)** · **[itch.io, $19.95](https://srdjankotarlic.itch.io/prompterdeck/purchase?utm_source=github&utm_medium=referral&utm_campaign=prompterdeck&utm_content=readme_pro)** · **[Gumroad, $19.95](https://kotagimna.gumroad.com/l/prompterdeck)**. Already bought it? [You have Pro](#pro).

[Website and guides](https://srdjankotarlic.github.io/prompterdeck/) · [Install](https://srdjankotarlic.github.io/prompterdeck/license.html#install) · [Uninstall](https://srdjankotarlic.github.io/prompterdeck/license.html#uninstall) · [Software license](https://srdjankotarlic.github.io/prompterdeck/license.html#license) · [Windows privacy notice](https://srdjankotarlic.github.io/prompterdeck/privacy.html)

I'm [Srdjan Kotarlic](https://github.com/srdjankotarlic), a live event director. I built PrompterDeck for speakers who pause for a question and need to pick up the next line quickly.

## It follows your words, even when you skip a paragraph

[![Watch PrompterDeck Pro follow your words in the one-minute demo](docs/img/promo-play.jpg)](https://srdjankotarlic.github.io/prompterdeck/#demo)

The prompter listens on your own computer and keeps the next words on the reading line. When you stop, it waits. When you skip ahead or go back, it goes with you, in 26 languages. [Watch the 15-second demo and try skipping a paragraph](https://srdjankotarlic.github.io/prompterdeck/skip-a-paragraph.html), or read [how following works](#follow-my-words).

It is made for anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events. There is no subscription, no ads and no account. Voice following works offline after the initial model download (about 1.5 GB). Windows 10/11 (64-bit) and Macs with macOS 13 or newer (Apple silicon and Intel).

## Your speaker notes turn with the slides

![On the left the slide the room sees, on the right the speaker notes of the same slide in the prompter](docs/img/prompterdeck-slides-3200.webp)

Open or drop a `.pptx` and each slide's notes become a section. During the show the prompter jumps to the notes of the slide on screen and waits at the end of each slide. [Rehearse with a free two-slide PowerPoint file](https://srdjankotarlic.github.io/prompterdeck/powerpoint-speaker-notes.html).

## What Pro adds

- **PowerPoint speaker notes, automatically**: open or drop a `.pptx` and each slide's notes become a section. Turn on **Follow the slide show** and the prompter jumps to the notes of the slide on screen, waits at the end of each slide and loads the next presentation by itself, also when StageDeck runs the show. Save in PowerPoint and the notes update, with your PrompterDeck edits kept slide by slide.
- **Big, clear text on any screen**: fullscreen on a second monitor, a TV or teleprompter glass, with mirror and vertical flip. Yellow arrows mark the line to read.
- **Notes under your webcam**: a see-through floating prompter that stays on top during calls and recordings, with click-through, on any screen you pick (Control+Alt/Option+Shift+M moves it to the next screen). On Windows 10 (version 2004 or newer) and 11 it is hidden from screen sharing. On a Mac, newer macOS versions let screen-sharing apps capture it, so share a single window there.
- **Follows your words**: speech recognition on this computer keeps the next words on the reading line and follows you when you skip around, in 26 languages (see below).
- **Scrolls when you speak**: voice-activated scrolling waits when you pause. It listens to your voice level only, offline, so any language works.
- **Phone remote**: scan the QR code with a phone on the same Wi-Fi. Nothing to install.
- **Clickers, keyboard and global shortcuts**: Page Down / Page Up jump between sections, B or . play and pause, and Ctrl+Alt/Option+Shift shortcuts work while Zoom or OBS has focus.
- **OBS, Stream Deck and Companion**: add the prompter as a Custom Browser Dock or Browser Source (also as a transparent overlay), and send simple HTTP commands such as `http://127.0.0.1:7788/api/toggle`.
- **Your script, your way**: paste text or open `.pptx`, `.docx`, `.txt` or `.md`. Headings become sections, `[notes]` become cues, `**bold**` stays bold, and you can edit while it runs.
- Time left at the current speed, jump to the editor cursor (Ctrl/Cmd+J), countdown, reading line, five fonts, colours, margins, line spacing, uppercase and dimmed text already read.

| Big, clear text on any screen | Notes under your webcam |
| --- | --- |
| ![Big, clear text on any screen](docs/img/prompterdeck-prompter.png) | ![The floating prompter under the webcam](docs/img/prompterdeck-floating.png) |
| **Run it from your phone** | **Mirror for teleprompter glass** |
| ![The phone remote](docs/img/prompterdeck-phone.png) | ![Mirror for teleprompter glass](docs/img/prompterdeck-mirror.png) |

## Install

### 30-day trial · up to 250 words

Choose your platform in the [Trial release](https://github.com/srdjankotarlic/prompterdeck/releases/tag/trial-v1.4.1). Run the Windows .exe or open the Mac .dmg and drag **PrompterDeck Trial** to Applications. Paste or type a script and set the pace. Click outside the editor to play or pause with Space.

![PrompterDeck Trial showing a script, pace and text controls](docs/img/prompterdeck-free.png)

### Pro

The full installer gives you Pro without a key. Both editions can stay installed. Copy your script from Trial and paste it into the full app. They keep their data separately.

1. **[GitHub Sponsors](https://github.com/sponsors/srdjankotarlic/sponsorships?tier_id=700555)** — wait for the invitation and accept it with the personal account you used to pay. Then [open your downloads](https://github.com/protimer-downloads/prompterdeck-installers/releases/latest).
2. **[itch.io · Instant download](https://srdjankotarlic.itch.io/prompterdeck/purchase?utm_source=github&utm_medium=referral&utm_campaign=prompterdeck&utm_content=install)** — download on the confirmation page immediately after payment or use the link in your receipt.
3. [Gumroad](https://kotagimna.gumroad.com/l/prompterdeck) — if you use this alternative, keep the download link in your receipt.

If you already have Pro, use your GitHub invitation or your original itch.io or Gumroad receipt. Choose the full installer for your computer. The Mac build supports both Apple silicon and Intel.

**Windows**: open the Windows Setup `.exe`. It installs for your user, with no questions and no administrator password, adds a desktop and Start menu shortcut and starts PrompterDeck. The installer is not code-signed yet: if SmartScreen appears, choose **More info → Run anyway**. When Windows asks about network access, allow **Private networks** so the phone remote works.

**Mac**: open the `.dmg` and drag PrompterDeck to Applications, then open it from Applications. The app is not from the App Store: if macOS says it can't verify it, open **System Settings → Privacy & Security** and click **Open Anyway** (on macOS 14 and older you can also right-click PrompterDeck and choose **Open**). Started from somewhere else, PrompterDeck offers to move itself to Applications.

Leave PrompterDeck open on its first start: it downloads the speech model for **Follow my words** by itself, once (about 1.5 GB), and shows the progress at the bottom of its window. Everything else works meanwhile. If the connection breaks or you close the app, it goes on where it stopped. Then it checks that your computer keeps up with the model and says **Follow my words is ready**. From then on everything works offline.

To update the same edition, install the new version over the old one. Your scripts and settings stay.

Do you use PrompterDeck? [Tell me how it works for you](https://github.com/srdjankotarlic/prompterdeck/issues/new?template=feedback.yml), good or bad. Something does not work? [Report a problem](https://github.com/srdjankotarlic/prompterdeck/issues/new?template=problem.yml).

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

Turn on **Follow my words** and press Play. PrompterDeck listens to the microphone, recognizes what you say with Whisper on this computer, and keeps the next words on the reading line. When you stop or ad-lib, it waits. When you skip ahead or go back, even several paragraphs, it follows with a smooth move and lights up the words to say next; it needs several clear words before it moves far, so a phrase that appears twice or sounds alike elsewhere never throws it off. Whisper is given the script just before your place, so it spells names and words as your script does and keeps its alphabet (Latin or Cyrillic). Digits and spoken numbers count as the same. The operator sees in Control what it hears, can click a word in the preview or move a line back or on, and following goes on from there.

Languages: Serbian, Croatian, Bosnian, Slovenian, Macedonian, English, German, French, Spanish, Italian, Portuguese, Dutch, Polish, Czech, Slovak, Hungarian, Romanian, Bulgarian, Russian, Ukrainian, Greek, Turkish, Swedish, Norwegian, Danish and Finnish. By default PrompterDeck recognizes the language from the script; you can also pick it.

The speech model is Whisper large-v3-turbo, the most accurate one that runs on a normal computer. It runs on the graphics card (WebGPU: any Apple silicon Mac and most Windows PCs from the last few years) and takes about 1.6 s per pass on an M1 Pro. It is downloaded once, about 1.5 GB, the first time PrompterDeck starts; every file is checked after the download. On a computer whose graphics cannot run it, or where a pass takes more than 3 seconds, PrompterDeck uses the lighter Whisper small by itself; Control then shows **Ready · lighter model**. Without a suitable graphics card (Intel Macs, older or very basic PCs) that model runs on the processor: following lags behind the speaker and can lose the place, so use manual or voice-activated scrolling there. Everything else in PrompterDeck runs the same.

The phone remote and the HTTP API (`/api/words`, `/api/wordsOn`, `/api/wordsOff`, `/api/word?value=N` to put word N on the reading line) can turn it on and off.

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

# Separate Trial edition
npm run start:free
npm run build:free:mac
npm run build:free:win
```

Website and marketing images:

```bash
npm run screenshots   # real app screenshots with a made-up talk, windows kept invisible
npm run graphics      # puts them on a plain background: website, README, itch.io cover, GitHub social preview, og:image
```

The website is plain HTML. Edit `docs/*.html` and `docs/style.css`. [Picture credits](docs/CREDITS.md)

## License

The source code is open under the [MIT license](LICENSE). The full source remains available. One Pro purchase covers both Windows and Mac. Your purchase supports this work. Speech recognition uses OpenAI's [Whisper](https://github.com/openai/whisper) models (MIT).
