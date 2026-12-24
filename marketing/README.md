# PrompterDeck marketing

Images and the exact text used outside this repo. Keep them in step with the app: claim only what PrompterDeck does.

## Images

All images show the real app with one made-up talk (`scripts/sample-talk.cjs`): `npm run screenshots`, then `npm run graphics`.

| File | Size | Where it goes |
|---|---|---|
| `docs/img/prompterdeck-app-*.webp` | 1600 and 3200 wide | Site opening, README |
| `docs/img/prompterdeck-hero.png` | 1600×900 | Structured data, guides |
| `docs/img/prompterdeck-*.png` and `.webp` | 1600×1000, 3200×2000 | Site and README |
| `docs/img/og-image.png` | 1200×630 | `og:image` and `twitter:image` on every site page |
| `docs/img/promo-poster.jpg`, `promo-play.jpg` | 1600×900 | Video poster on the site, video link in the README and on itch.io |
| `marketing/github-social-preview.png` | 1280×640 | GitHub repo → Settings → Social preview |
| `marketing/itch-cover.png` | 630×500 | itch.io cover image |
| `marketing/render/` (not in git) | 2560 wide | itch.io and Gumroad: `cover-16x9`, `cover-itch`, `thumb-square`, `app-*` |

Style: the app itself, large and sharp, on plain black (`#0c0c0c`, the page colour) with room around it. Drawn frames (window, display, laptop, phone), the system font, the name and one line. No glow, no badges, no text on top of the app.

## Positioning

- **What**: a teleprompter for Mac and Windows. It scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock, and you run it from the keyboard, a presentation clicker or your phone.
- **Who**: anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events.
- **Price** — The trial scrolls one local script of up to 250 words on one screen for 30 days. Pro costs $19.95 once on [itch.io](https://srdjankotarlic.itch.io/prompterdeck) and includes both Windows and Mac. Earlier buyers keep Pro. The full source stays open (MIT).
- **Screen sharing** (say it exactly like this): hidden from screen sharing on Windows 10 (version 2004 or newer) and Windows 11. On a Mac, newer macOS versions let screen-sharing apps capture it, so share a single window there.

## itch.io

Title: `PrompterDeck Trial & Pro – Teleprompter for Mac and Windows`

Short description: `Try one script up to 250 words for 30 days. Pro adds voice following, PowerPoint notes and OBS for $19.95 once.`

Description (HTML):

```html
<p><img src="https://img.itch.zone/aW1hZ2UvNTYyNjgyNi8zNDcwNDI3OS5qcGc=/original/OIpU5A.jpg" alt="PrompterDeck on a Mac: the script on the left, the live prompter preview and the PowerPoint notes on the right, and the phone remote"></p>
<p><strong>Read your script. Keep your eyes on the camera.</strong> PrompterDeck is a teleprompter for Mac and Windows. It scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, over PowerPoint Presenter View or in an OBS dock. $19.95 once for both systems.</p>
<p>I’m Srdjan Kotarlic, a live event director. I built PrompterDeck so a speaker can pause for a question without losing their place.</p>
<h2>It follows your words, even when you skip a paragraph</h2>
<p>Speech recognition on your own computer (Whisper) keeps the next words on the reading line. Stop, and it waits. Skip ahead or go back, and it goes with you, in 26 languages including English, Spanish, German, French, Serbian and Croatian. After one model download it works offline.</p>
<p><a href="https://srdjankotarlic.github.io/prompterdeck/#demo"><strong>Watch the 1-minute demo</strong></a>: paste a script, show it on a second screen, and watch it follow a speaker who skips a paragraph.</p>
<p><img src="https://img.itch.zone/aW1hZ2UvNTYyNjgyNi8zNDcwNDI3OC5qcGc=/original/BPtGb%2B.jpg" alt="The prompter on a full screen: large white text, the line to read between two yellow arrows"></p>
<h2>Notes under your webcam</h2>
<p>A see-through strip stays on top during Zoom, Teams and Meet calls, on any screen you pick. You read next to the lens, so you look at the people on the call. Click-through keeps the apps underneath usable.</p>
<p><img src="https://img.itch.zone/aW1hZ2UvNTYyNjgyNi8zNDcwNDI4MS5qcGc=/original/QkijtP.jpg" alt="The floating prompter just under the webcam of a laptop"></p>
<p><strong>Screen sharing:</strong> on Windows 10 (version 2004 or newer) and Windows 11 the strip is hidden from screen sharing and recordings. On a Mac, newer versions of macOS let screen-sharing apps capture it, so share a single window instead of the whole screen.</p>
<h2>PowerPoint speaker notes that turn with the slides</h2>
<p>Open a .pptx and your notes become the script, one section per slide. The prompter follows the slide show, on a second screen or over Presenter View, and waits at the end of each slide.</p>
<h2>Run it from your phone</h2>
<p>Scan the QR code on the same Wi-Fi to play, pause, change speed and jump between sections. Nothing to install.</p>
<p><img src="https://img.itch.zone/aW1hZ2UvNTYyNjgyNi8zNDcwNDI3Ny5qcGc=/original/EmZLKy.jpg" alt="The phone remote next to the prompter screen"></p>
<h2>Mirror for teleprompter glass</h2>
<p>Mirror and flip the text, and the reflection in the glass reads the right way round. Yellow arrows mark the line to read.</p>
<p><img src="https://img.itch.zone/aW1hZ2UvNTYyNjgyNi8zNDcwNDI3Ni5qcGc=/original/lLxVLg.jpg" alt="Mirrored text for teleprompter glass"></p>
<h2>Also in the box</h2>
<ul><li>Voice-activated scrolling moves while you talk and waits when you pause. Offline, any language.</li><li>Presentation clickers, the keyboard, global shortcuts, an OBS dock or Browser Source, Stream Deck and Bitfocus Companion (HTTP commands).</li><li>Paste text or open .docx, .txt or .md. Headings become sections, [notes] become cues, and you can edit while it runs.</li></ul>
<h2>Trial and Pro</h2>
<p><strong>Download demo</strong> gives you the 30-day trial for Windows or Mac: one script of up to 250 words on one screen. Paste your text, set the speed and type size, then play or pause. The trial starts on first launch and charges nothing when it ends. You can still copy your text after that.</p>
<p><strong>Buy Now</strong> is for Pro, with everything above, for both systems. Install Pro separately and paste in your script. No subscription and no activation key.</p>
<p><strong>Already bought PrompterDeck?</strong> You have Pro. Download the full app again from your receipt at no extra cost.</p>
<h2>What you need</h2>
<ul><li>Windows 10 or 11 (64-bit), or a Mac with macOS 13 or newer (Apple silicon and Intel, one download).</li><li>Following your words needs a graphics card that can run it: any Apple silicon Mac and most Windows PCs from the last few years. Without one (Intel Macs, older or very basic PCs) it uses a lighter speech model, lags and can lose the place. Everything else works the same.</li></ul>
<h2>Installing</h2>
<p><strong>Trial:</strong> on Windows, open the Trial .exe. On a Mac, open the Trial .dmg and drag the app to Applications.</p>
<p><strong>Windows:</strong> open the PrompterDeck Windows Setup .exe. It installs for your user and starts PrompterDeck. The installer is unsigned. If SmartScreen appears, choose More info, then Run anyway.<br><strong>Mac:</strong> open the DMG and drag PrompterDeck to Applications. The app is not notarized. If macOS says it can’t verify the app, open System Settings, Privacy &amp; Security and click Open Anyway.<br><strong>Follow my words:</strong> on the first start PrompterDeck downloads its speech model once (about 1.5 GB) and shows the progress at the bottom of its window. Start it once before your event.</p>
<p><a href="https://srdjankotarlic.github.io/prompterdeck/license.html#install">Installation</a> · <a href="https://srdjankotarlic.github.io/prompterdeck/license.html#license">Software license (MIT)</a> · <a href="https://srdjankotarlic.github.io/prompterdeck/license.html#uninstall">Uninstall</a> · <a href="https://srdjankotarlic.github.io/prompterdeck/privacy.html">Windows privacy notice</a></p>
<p>Website and guides: <a href="https://srdjankotarlic.github.io/prompterdeck/">srdjankotarlic.github.io/prompterdeck</a><br>Source code: <a href="https://github.com/srdjankotarlic/prompterdeck">github.com/srdjankotarlic/prompterdeck</a>, open source (MIT)</p>
<p>If you use PrompterDeck, leave a comment below, good or bad. It decides what I fix next. If something doesn’t work, write what you saw, or <a href="https://github.com/srdjankotarlic/prompterdeck/issues/new?template=problem.yml">report it on GitHub</a>.</p>
<p>The pictures show PrompterDeck’s own screens. The talk in them is made up.</p>
<h2>More tools for live production</h2>
<ul><li><a href="https://srdjankotarlic.itch.io/stagedeck">StageDeck</a>: every speaker’s PowerPoint and PDF on one desk</li><li><a href="https://srdjankotarlic.itch.io/protimer">ProTimer</a>: stage timer with speaker confidence monitor, OBS overlay and Stream Deck control</li><li><a href="https://srdjankotarlic.itch.io/pptbridge-sk">PPTBridge SK</a>: PDF and PowerPoint slides in OBS, with presenter notes on your own screen</li><li><a href="https://itch.io/c/8628453">All tools in one collection</a></li></ul>
```

Pictures, in this order: `app-phone`, `app-screen`, `app-webcam`, `app-remote`, `app-mirror`, `app-window`. They sit inside the description, so the theme hides the side column.

Theme colours: BG and BG 2 `#0c0c0c`, text, links and buttons `#f5f5f7`, headers `#ffffff`.

Collection: also listed in [Live Production & Stream Deck Tools](https://itch.io/c/8628453/live-production-stream-deck-tools).

Profile list entry: `PrompterDeck – teleprompter for Mac and Windows: second screen, under your webcam or in OBS, with a phone remote.`

## GitHub repository

Description: `Teleprompter for Mac and Windows that follows your words (26 languages, offline): second screen or glass, under your webcam, over PowerPoint Presenter View, OBS dock, phone remote and Stream Deck.`

## srdjankotarlic.github.io card

```html
<article class="card"><h3>PrompterDeck — teleprompter</h3><p class="price">Free scrolling · Pro $19.95 once · Windows 10/11 x64 &amp; Mac (Apple silicon and Intel)</p>
<p>Read your script while you look at the camera, and let it follow your words: on a second monitor or teleprompter glass, in a see-through strip under your webcam for video calls, or in an OBS dock. Run it from a clicker, the keyboard or your phone.</p>
<a class="btn p" href="https://srdjankotarlic.itch.io/prompterdeck">Free and Pro on itch.io</a><a class="btn" href="https://srdjankotarlic.github.io/prompterdeck/">PrompterDeck website</a></article>
```
