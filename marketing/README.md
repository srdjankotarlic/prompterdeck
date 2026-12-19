# PrompterDeck marketing

Images and the exact text used outside this repo. Keep them in step with the app: claim only what PrompterDeck does.

## Images

All images come from the real app with demo scripts: `npm run screenshots`, then `npm run graphics`.

| File | Size | Where it goes |
|---|---|---|
| `marketing/itch-cover.png` | 630×500 | itch.io cover image |
| `marketing/github-social-preview.png` | 1280×640 | GitHub repo → Settings → Social preview |
| `docs/img/og-image.png` | 1200×630 | `og:image` and `twitter:image` on every site page |
| `docs/img/prompterdeck-hero.png` | 1600×900 | Site hero, README |
| `docs/img/prompterdeck-prompter.png` | 1600×1000 | Site gallery, README, itch.io screenshot 1 |
| `docs/img/prompterdeck-floating.png` | 1600×1000 | Site gallery, README, itch.io screenshot 2 |
| `docs/img/prompterdeck-phone.png` | 1600×1000 | Site gallery, README, itch.io screenshot 3 |
| `docs/img/prompterdeck-control.png` | 1600×1000 | itch.io screenshot 4 |
| `docs/img/prompterdeck-mirror.png` | 1600×1000 | Site gallery, README, itch.io screenshot 5 |

Style: PrompterDeck navy `#0b0f17`, white type, the yellow reading-line accent `#ffd84d`, system font (SF Pro on a Mac), real app screens in simple frames.

## Positioning

- **What**: a teleprompter for Mac and Windows. It scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock, and you run it from the keyboard, a presentation clicker or your phone.
- **Who**: anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events.
- **Price** (since 1.4.0): one payment, $2 on itch.io, $7 on Gumroad, $7 through GitHub Sponsors. No subscription, no ads, the app needs no account, works offline. The source code stays open (MIT); the installers are paid.
- **Screen sharing** (say it exactly like this): hidden from screen sharing on Windows 10 (version 2004 or newer) and Windows 11. On a Mac, newer macOS versions let screen-sharing apps capture it, so share a single window there.

## itch.io

Title: `PrompterDeck — Teleprompter for Mac & Windows`

Short description: `Teleprompter that follows your words. Second screen, under your webcam, over Presenter View or in OBS.`

Description (HTML):

```html
<h2>Read your script while you look at the camera</h2>
<p><a href="https://srdjankotarlic.github.io/prompterdeck/#demo"><img src="https://srdjankotarlic.github.io/prompterdeck/img/promo-play.jpg" alt="Watch the 1-minute demo of PrompterDeck"></a></p>
<p><a href="https://srdjankotarlic.github.io/prompterdeck/#demo"><strong>Watch the 1-minute demo</strong></a>: paste a script, show it on a second screen, and watch it follow a speaker who skips a paragraph.</p>
<p>PrompterDeck is a teleprompter for Mac and Windows. It scrolls your script on a second monitor, on teleprompter glass, in a see-through strip under your webcam, or in an OBS dock. You run it from the keyboard, a presentation clicker or your phone.</p>
<p>Made for anyone who speaks on camera or on stage: video calls and webinars, YouTube and live streams, churches, schools and events.</p>
<p><strong>One payment.</strong> No subscription, no ads, no account in the app, works offline. Everything is included, for Windows and Mac.</p>
<h3>What it does</h3>
<ul>
<li><strong>Big, clear text on any screen</strong>: fullscreen on a second monitor, a TV or teleprompter glass, with mirror and flip. Yellow arrows mark the line to read.</li>
<li><strong>Notes under your webcam</strong>: a see-through strip that stays on top during Zoom, Teams and Meet calls, on any screen you pick. Click-through keeps the apps underneath usable.</li>
<li><strong>Follows your words</strong>: speech recognition on your computer keeps the next words on the reading line, waits when you stop and follows you when you skip ahead, in 26 languages including Serbian, Croatian, English, German and Spanish. Offline after a one-time model download.</li>
<li><strong>PowerPoint speaker notes</strong>: your notes become the script, one section per slide, and the prompter follows the slide show, on a second screen or over Presenter View.</li>
<li><strong>Scrolls when you speak</strong>: voice-activated scrolling waits when you pause. Offline, any language.</li>
<li><strong>Phone remote</strong>: scan the QR code on the same Wi-Fi. Nothing to install.</li>
<li><strong>Works with your gear</strong>: presentation clickers, keyboard and global shortcuts, OBS dock or Browser Source, Stream Deck and Bitfocus Companion (HTTP commands).</li>
<li><strong>Your script, your way</strong>: paste text or open .docx, .txt or .md. Headings become sections, [notes] become cues, and you can edit while it runs.</li>
</ul>
<p><strong>Screen sharing:</strong> on Windows 10 (version 2004 or newer) and Windows 11 the floating strip is hidden from screen sharing and recordings. On a Mac, newer versions of macOS let screen-sharing apps capture it, so share a single window instead of the whole screen.</p>
<h3>Requirements</h3>
<p>Windows 10 or 11 (64-bit), or a Mac with macOS 12 or newer (Apple silicon and Intel, one download).</p>
<p><strong>Follow my words</strong> needs a graphics card that can run it: any Apple silicon Mac and most Windows PCs from the last few years. Without one (Intel Macs, older or very basic PCs) it uses a lighter speech model, lags and can lose the place; everything else works the same.</p>
<h3>Install</h3>
<p><strong>Windows:</strong> open the PrompterDeck Windows Setup .exe. It installs for your user with no questions and starts PrompterDeck. The installer is not code-signed yet, so if SmartScreen appears, choose <em>More info → Run anyway</em>.<br>
<strong>Mac:</strong> open the DMG, drag PrompterDeck to Applications and open it from there. If macOS says it can't verify the app, open <em>System Settings → Privacy &amp; Security</em> and click <em>Open Anyway</em>. On macOS 14 and older you can also right-click PrompterDeck and choose <em>Open</em>.<br>
<strong>Follow my words:</strong> on the first start PrompterDeck downloads its speech model by itself, once (about 1.5 GB), and shows the progress at the bottom of its window. If the connection breaks it goes on where it stopped. After that it works offline, so start it once before your event.</p>
<p>Guides: <a href="https://srdjankotarlic.github.io/prompterdeck/">srdjankotarlic.github.io/prompterdeck</a> · Source code (MIT): <a href="https://github.com/srdjankotarlic/prompterdeck">github.com/srdjankotarlic/prompterdeck</a></p>
<p>Also by me: <a href="https://srdjankotarlic.itch.io/protimer">ProTimer</a> stage timer, <a href="https://srdjankotarlic.itch.io/stagedeck">StageDeck</a> presentation player and <a href="https://srdjankotarlic.itch.io/pptbridge-sk">PPTBridge SK</a> for PowerPoint in OBS.</p>
```

Screenshots, in this order: prompter, floating, phone, control, mirror.

Theme colours: BG `#0b0f17`, BG 2 `#121826`, text `#eef2f7`, headers `#ffffff`, links and buttons `#ffd84d`.

Collection: also listed in [Live Production & Stream Deck Tools](https://itch.io/c/8628453/live-production-stream-deck-tools).

Profile list entry: `PrompterDeck – teleprompter for Mac and Windows: second screen, under your webcam or in OBS, with a phone remote.`

## GitHub Sponsors

One-time tier, $7: https://github.com/sponsors/srdjankotarlic/sponsorships?tier_id=699148

Description: `PrompterDeck — $7 once. Official installers for Windows 10/11 x64 and macOS 12+ (Apple silicon and Intel). The teleprompter that follows your words: second screen or glass, under your webcam, PowerPoint notes, OBS and phone remote. Offline speech recognition in 26 languages included. Pay with a personal GitHub account. After payment, a read-only invitation to the private installer repository is sent automatically, usually within a few hours.`

`srdjankotarlic/sponsor-delivery` invites the buyer to `protimer-downloads/prompterdeck-installers`.

## GitHub repository

Description: `Teleprompter for Mac and Windows that follows your words (26 languages, offline): second screen or glass, under your webcam, over PowerPoint Presenter View, OBS dock, phone remote and Stream Deck.`

## srdjankotarlic.github.io card

```html
<article class="card"><h3>PrompterDeck — teleprompter</h3><p class="price">From $2 once · Windows 10/11 x64 &amp; Mac (Apple silicon and Intel)</p>
<p>Read your script while you look at the camera, and let it follow your words: on a second monitor or teleprompter glass, in a see-through strip under your webcam for video calls, or in an OBS dock. Run it from a clicker, the keyboard or your phone.</p>
<a class="btn p" href="https://srdjankotarlic.itch.io/prompterdeck">Buy on itch.io · $2</a><a class="btn" href="https://srdjankotarlic.github.io/prompterdeck/">PrompterDeck website</a></article>
```
