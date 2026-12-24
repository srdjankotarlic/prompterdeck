# The site is plain HTML now: edit docs/*.html and docs/style.css.
# This was its first generator. It is kept for reference and would overwrite newer pages.
import sys
if "--old-layout" not in sys.argv:
    sys.exit("The site is plain HTML now. Edit docs/*.html and docs/style.css.")

# Generates the PrompterDeck website in docs/. Edit the text here, not the HTML.
# Images come from `npm run screenshots` and `npm run graphics`.
import json, html, os, sys
from pathlib import Path
BASE = "https://srdjankotarlic.github.io/prompterdeck/"
# GitHub directs all new purchases to itch.io.
PRICE_ITCH = "$19.95"
ITCH = "https://srdjankotarlic.itch.io/prompterdeck"
REPO = "https://github.com/srdjankotarlic/prompterdeck"
FEEDBACK = REPO + "/issues/new?template=feedback.yml"
PROBLEM = REPO + "/issues/new?template=problem.yml"
DATE = "2026-12-21"
VIDEO_DATE = "2026-12-17"
OG_IMAGE = "img/og-image.png"
VIDEO = "video/prompterdeck-promo.mp4"
POSTER = "img/promo-poster.jpg"
OUT = os.path.join(os.path.dirname(__file__), "..", "docs")

CSS = """
:root{--bg:#0b0f17;--panel:#121926;--line:#263044;--text:#eef2f7;--dim:#9aa4b2;--accent:#ffd84d;--link:#93c5fd}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
a{color:var(--link)}header.nav{display:flex;align-items:center;gap:18px;max-width:1100px;margin:0 auto;padding:16px 20px}
header.nav .brand{display:flex;align-items:center;gap:10px;font-weight:800;color:var(--text);text-decoration:none;font-size:18px}
header.nav .brand img{width:30px;height:30px;border-radius:7px}header.nav nav{margin-left:auto;display:flex;gap:16px;flex-wrap:wrap}
header.nav nav a{color:var(--dim);text-decoration:none;font-size:15px}header.nav nav a:hover{color:var(--text)}
main{max-width:1100px;margin:0 auto;padding:10px 20px 60px}
h1{font-size:46px;line-height:1.1;letter-spacing:-.02em;margin:26px 0 14px;max-width:860px}h2{font-size:28px;margin:52px 0 14px}h3{font-size:19px;margin:0 0 6px}
.lead{font-size:20px;color:#cbd5e1;max-width:820px;margin:0 0 10px}.who{color:var(--dim);margin:0 0 4px}
.cta{display:flex;gap:12px;flex-wrap:wrap;margin:22px 0 8px}
.btn{display:inline-block;padding:12px 20px;border-radius:10px;font-weight:700;text-decoration:none;border:1px solid var(--line);color:var(--text);background:var(--panel)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#0b0f17}.small{color:var(--dim);font-size:14px}ul.small{padding-left:20px;margin:6px 0}ul.small li{margin:3px 0}.small b{color:#cbd5e1}.terms{margin:14px 0 0}
img.shot{width:100%;height:auto;border-radius:12px;border:1px solid var(--line);display:block;margin:18px 0}
.hero-shot{margin-top:30px}
.video{margin-top:30px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#000;aspect-ratio:16/9}
.video video{display:block;width:100%;height:100%}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.gallery{display:grid;grid-template-columns:1fr 1fr;gap:16px}.gallery img.shot{margin:0}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px}.card p{margin:0;color:#cbd5e1;font-size:15.5px}
.note{background:var(--panel);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:14px 18px}
.note p{margin:0}
table{width:100%;border-collapse:collapse;font-size:15.5px}td,th{border-bottom:1px solid var(--line);padding:9px 8px;text-align:left}th{color:var(--dim);font-weight:600}
code{background:#0a0e15;border:1px solid var(--line);border-radius:5px;padding:1px 6px;font-size:14px}
pre{background:#0a0e15;border:1px solid var(--line);border-radius:10px;padding:14px;overflow:auto;font-size:14px}
ol li,ul li{margin:6px 0}details{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:10px 0}summary{font-weight:700;cursor:pointer}
footer{border-top:1px solid var(--line);color:var(--dim);font-size:14px;text-align:center;padding:26px 20px}
@media(max-width:860px){h1{font-size:34px}.gallery{grid-template-columns:1fr}header.nav{flex-wrap:wrap}header.nav nav{margin-left:0;width:100%;gap:6px 14px}}
"""

NAV = [("Zoom & Teams", "teleprompter-for-zoom.html"), ("Mac", "teleprompter-for-mac.html"), ("Windows PC", "teleprompter-for-pc.html"), ("OBS", "obs-teleprompter.html"), ("Church", "church-teleprompter.html")]

def shot(src, alt, lazy=True):
    load = ' loading="lazy"' if lazy else ""
    height = 900 if src == "prompterdeck-hero.png" else 1000
    return f'<img class="shot" src="img/{src}" alt="{html.escape(alt)}" width="1600" height="{height}"{load}>'

def video():
    return f"""<div class="video" id="demo"><video controls playsinline preload="none" poster="{POSTER}" width="1920" height="1080" aria-label="PrompterDeck Pro in one minute: paste a script, show it on a second screen, follow the speaker's words, video calls, PowerPoint notes and the phone remote">
<source src="{VIDEO}" type="video/mp4">
<a href="{VIDEO}">Watch the PrompterDeck demo (MP4, one minute)</a></video></div>"""

VIDEO_LD = {"@context": "https://schema.org", "@type": "VideoObject", "name": "PrompterDeck: the teleprompter that follows your words",
    "description": "One minute with PrompterDeck: paste a script, show it full screen or mirrored for teleprompter glass, let it follow the speaker's words, read notes under your webcam on calls, follow PowerPoint speaker notes, and run it from a phone, clicker, Stream Deck or OBS.",
    "thumbnailUrl": BASE + POSTER, "contentUrl": BASE + VIDEO, "uploadDate": VIDEO_DATE, "duration": "PT1M4S"}

def buttons(context):
    track = f"?utm_source=github_pages&amp;utm_medium=referral&amp;utm_campaign=prompterdeck&amp;utm_content={context}"
    return f"""<div class="cta"><a class="btn primary" href="{ITCH}{track}_free#demo">Try for 30 days</a>
<a class="btn" href="{ITCH}/purchase{track}_pro">Get Pro · {PRICE_ITCH} once</a></div>"""

def buy():
    return f"""<p class="small"><b>This guide uses Pro.</b> The 30-day trial gives you one local script of up to 250 words with manual scrolling, text size and speed controls.</p>
{buttons("guide")}
<p class="small">On itch.io, choose <b>Download demo</b> for a 30-day trial with one script of up to 250 words. <a href="#get">Already own Pro?</a> · <a href="./#install">Install on Mac or Windows</a></p>"""

def cta():
    return f"""<p>Try one script of up to 250 words for 30 days. Choose Pro for voice following, PowerPoint notes, mirrored text, an OBS dock or a phone remote.</p>
{buttons("footer")}
<p class="terms">Both editions run on Windows 10/11 x64 and macOS 13 or newer. No subscription. <a href="./#install">Installation guide</a></p>
<ul class="small"><li><b>Already bought PrompterDeck?</b> You have Pro. Use your original itch.io or Gumroad receipt, or your private GitHub Sponsors download invitation. No second payment is needed.</li>
<li><b>Moving up from Trial?</b> After you pay, itch.io provides the full installer on the purchase page and by email. Install it and copy your script across. The apps keep separate data. No activation key is required.</li>
<li><b>Voice following in Pro</b> needs a one-time model download of about 1.5 GB. It works best on Apple silicon or a recent PC with a compatible GPU. Older machines can lag and lose your place.</li>
<li><b>First start</b> · The installers are unsigned. Windows or macOS may show a warning. Check the <a href="./#install">installation steps</a> before your event.</li>
<li>No ads or account in the app. <a href="{REPO}">Full source on GitHub</a> (MIT).</li></ul>"""

MEASUREMENT = '<script defer src="/measure.js" data-site="85478251-37a9-4b6a-b9f1-23c482b2c2d3"></script>\n'

def with_measurement(content):
    anchor = '<link rel="canonical"'
    if content.count(anchor) != 1:
        raise ValueError("Expected one canonical link")
    if MEASUREMENT in content:
        return content
    return content.replace(anchor, MEASUREMENT + anchor, 1)

def page(slug, title, desc, h1, body, faq):
    url = BASE + ("" if slug == "index.html" else slug)
    ld = [
        {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "PrompterDeck",
         "applicationCategory": "MultimediaApplication", "operatingSystem": "Windows 10, Windows 11, macOS 13+",
         "author": {"@type": "Person", "name": "Srdjan Kotarlic", "jobTitle": "Live Event Director", "url": "https://github.com/srdjankotarlic"},
         "offers": [{"@type": "Offer", "name": "PrompterDeck Trial", "price": "0", "priceCurrency": "USD", "url": ITCH},
                    {"@type": "Offer", "name": "PrompterDeck Pro", "price": PRICE_ITCH[1:], "priceCurrency": "USD", "url": ITCH + "/purchase"}],
         "description": desc, "image": BASE + "img/prompterdeck-hero.png", "url": BASE},
        {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
    ]
    if slug == "index.html":
        ld.append(VIDEO_LD)
    nav = "".join(f'<a href="{h}">{html.escape(n)}</a>' for n, h in NAV)
    faq_html = "".join(f"<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>" for q, a in faq)
    return with_measurement(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}"><link rel="icon" href="img/icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="PrompterDeck"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{BASE + OG_IMAGE}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="PrompterDeck, teleprompter for Mac and Windows"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{BASE + OG_IMAGE}">
<script type="application/ld+json">{json.dumps(ld)}</script><style>{CSS}</style></head>
<body><header class="nav"><a class="brand" href="./"><img src="img/icon.png" alt="">PrompterDeck</a><nav>{nav}<a href="{"" if slug == "index.html" else "./"}#install">Install</a></nav></header>
<main><h1>{h1}</h1>{body}<h2>Questions</h2>{faq_html}
<h2 id="get">Choose your edition</h2>{cta()}
<h2 id="feedback">Do you use PrompterDeck?</h2><p>Tell me how it works for you, good or bad. It takes two minutes and decides what I fix next.</p>
<div class="cta"><a class="btn" href="{FEEDBACK}">Tell me how it works</a><a class="btn" href="{PROBLEM}">Report a problem</a></div>
<p class="small">Both open a short public form on GitHub. No GitHub account? Leave a comment on <a href="{ITCH}">the itch.io page</a>.</p>

</main><footer>PrompterDeck by <a href="https://github.com/srdjankotarlic">Srdjan Kotarlic</a>, live event director · <a href="{REPO}">Source on GitHub</a> · MIT license</footer></body></html>
""")

LEAD = "Paste your script, choose a speed and start reading full screen for 30 days (up to 250 words). Pro follows your voice, changes notes with your PowerPoint slides and puts your script right under the webcam."
WHO = "By Srdjan Kotarlic, live event director and software developer."

FEATURES = """<div class="grid">
<div class="card"><h3>Big, clear text on any screen</h3><p>Fullscreen on a second monitor, a TV or teleprompter glass. Mirror and flip for glass, and yellow arrows that mark the line to read.</p></div>
<div class="card"><h3>Notes under your webcam</h3><p>A see-through floating prompter stays on top during Zoom, Teams and Meet calls and recordings, on any screen you pick. Click-through keeps the apps underneath usable.</p></div>
<div class="card"><h3>Follows your words</h3><p>Speech recognition on your computer keeps the next words on the reading line, waits when you stop and follows you when you skip ahead, in 26 languages including Serbian, Croatian, English, German and Spanish. Offline after a one-time download.</p></div>
<div class="card"><h3>PowerPoint speaker notes</h3><p>Your notes become the script, one section per slide, and the prompter follows the slide show, on a second screen or over Presenter View.</p><p><a href="powerpoint-speaker-notes.html">Try the two-slide rehearsal and download the free PPTX</a></p></div>
<div class="card"><h3>Scrolls when you speak</h3><p>Voice-activated scrolling moves the text while you talk and waits when you pause. It only listens to your voice level, so any language works.</p></div>
<div class="card"><h3>Run it from your phone</h3><p>Scan the QR code with a phone on the same Wi-Fi to play, pause, change speed and jump between sections. Nothing to install.</p></div>
<div class="card"><h3>Works with the gear you have</h3><p>Presentation clickers, the keyboard, global shortcuts while another app has focus, OBS (dock or Browser Source), and Stream Deck or Companion through simple HTTP commands.</p></div>
<div class="card"><h3>Your script, your way</h3><p>Paste text or open Word, .txt or Markdown files. Headings become sections, [notes] become yellow cues, and you can edit while it runs. It shows the time left.</p></div>
</div>"""

SHARING = """<div class="note"><p><b>Screen sharing:</b> on Windows 10 (version 2004 or newer) and Windows 11, the floating prompter is hidden from screen sharing and recordings, so you can share your whole screen. On a Mac, newer versions of macOS let screen-sharing apps capture it. There, share a single window or app instead of the whole screen, and your script stays private.</p></div>"""

INSTALL = """<h3>PrompterDeck Trial</h3>
<p>Select <b>Download demo</b> on itch.io. On Windows, run the Trial .exe. On Mac, open the Trial .dmg and drag PrompterDeck Trial into Applications. Type or paste your script. Adjust speed and text size, then play full screen. No model download is needed.</p>
<h3>PrompterDeck Pro</h3>
<p>Use your purchase link to install the full app. The Pro and Trial editions can coexist. Copy your script into Pro when you switch.</p>
<p>Windows 10 or 11 (64-bit), or a Mac with macOS 13 or newer: one download for Apple silicon and Intel.</p>
<ul><li><b>Windows:</b> open <code>PrompterDeck-Windows-Setup.exe</code>. It installs for your user with no questions and no administrator password, adds desktop and Start menu shortcuts and starts PrompterDeck. The installer is not code-signed yet: if SmartScreen appears, choose <b>More info → Run anyway</b>. When Windows asks about network access, allow <b>Private networks</b> so the phone remote works.</li>
<li><b>Mac:</b> open <code>PrompterDeck-Mac.dmg</code>, drag PrompterDeck to Applications and open it from there. It is not from the App Store: if macOS says it can't verify it, open <b>System Settings → Privacy &amp; Security</b> and click <b>Open Anyway</b>. On macOS 14 and older you can also right-click PrompterDeck and choose <b>Open</b>.</li>
<li><b>Speech recognition:</b> on the first start PrompterDeck downloads the speech model for Follow my words by itself, once (about 1.5 GB), and shows the progress at the bottom of its window. Everything else works meanwhile. If the connection breaks, it goes on where it stopped. After that it works offline.</li></ul>
<p>When updating the same edition, install the new version over the old one. Your scripts and settings stay.</p>"""

ZOOM_FAQ = ("Will people on the call see my script?", "On Windows 10 (version 2004 or newer) and Windows 11, no: with Hide from screen share on, the floating prompter is left out of screen sharing and recordings. On a Mac, newer versions of macOS let screen-sharing apps capture it, so share a single window or app instead of your whole screen.")

pages = {}

pages["index.html"] = page("index.html",
    f"PrompterDeck | 30-Day Teleprompter Trial for Mac and Windows",
    "Read one script full screen for 30 days (up to 250 words) on Mac or Windows. PrompterDeck Pro adds voice tracking, PowerPoint notes and OBS for $19.95 once.",
    "Read your script while you look at the camera",
    f"""<p class="lead">{LEAD}</p><p class="who">{WHO}</p>{buttons("hero")}
<p class="small">Choose <b>Download demo</b> on itch.io for free scrolling. No expiry. The video below shows Pro features. <a href="#get">Already bought it?</a></p>
{video()}
<p class="small"><a href="skip-a-paragraph.html">Watch the 15-second voice tracking demo and try skipping a paragraph</a></p>
<h2>Rehearse up to 250 words for 30 days</h2>
<p>Paste a first draft and put the editor away. Press Space to pause as you rehearse. Your last script is saved locally.</p>
<img class="shot" loading="lazy" width="1180" height="724" src="img/prompterdeck-free.png" alt="PrompterDeck Trial with a sample script, reading line, speed control and text size slider">
<h2>What Pro adds</h2>{FEATURES}
<div class="hero-shot">{shot("prompterdeck-hero.png", "PrompterDeck: the script editor with a live preview of the prompter, and the phone remote")}</div>
<h2>See it in action</h2><div class="gallery">
{shot("prompterdeck-prompter.png", "Big, clear prompter text on a second screen, with yellow arrows at the reading line")}
{shot("prompterdeck-floating.png", "The see-through floating prompter at the top of a laptop screen, right under the webcam")}
{shot("prompterdeck-phone.png", "The phone remote next to the prompter screen")}
{shot("prompterdeck-mirror.png", "Mirrored text for teleprompter glass")}</div>
<h2>Video calls and screen sharing</h2>{SHARING}
<h2>Pick your setup</h2><div class="grid">
<div class="card"><h3><a href="teleprompter-for-zoom.html">Teleprompter for Zoom</a></h3><p>Notes under your webcam for calls, webinars and recordings.</p></div>
<div class="card"><h3><a href="teleprompter-for-mac.html">Teleprompter for Mac</a></h3><p>A MacBook plus a second display or teleprompter glass.</p></div>
<div class="card"><h3><a href="teleprompter-for-pc.html">Teleprompter for PC</a></h3><p>Windows 10 and 11 laptops and studio PCs.</p></div>
<div class="card"><h3><a href="obs-teleprompter.html">OBS teleprompter</a></h3><p>Read your script inside OBS while you stream.</p></div>
<div class="card"><h3><a href="church-teleprompter.html">Church teleprompter</a></h3><p>Sermon notes and announcements on a confidence monitor.</p></div></div>
<h2 id="install">Requirements and install</h2>{INSTALL}""",
    [("How much does PrompterDeck cost?", f"Try scrolling one local script of up to 250 words for 30 days. Pro costs {PRICE_ITCH} once on itch.io and includes Windows and Mac. There is no subscription or in-app account."),
     ("Does it follow my words?", "In Pro, turn on Follow my words. The prompter keeps the next words on the reading line as you speak, waits when you stop and follows you when you skip ahead or go back. Speech recognition (Whisper) runs on your computer, offline after a one-time model download, in 26 languages including Serbian, Croatian, Bosnian, English, German, Spanish and French."),
     ("Can it read my PowerPoint speaker notes?", "Yes. Choose a .pptx file and its speaker notes become the script, one section per slide. During the slide show the prompter follows your slides, on a second screen or over Presenter View."),
     ("Who is PrompterDeck for?", "Anyone who reads a script while speaking: presenters on video calls and webinars, YouTubers and streamers, pastors and worship leaders, teachers and event hosts."),
     ("Does it work with teleprompter glass (a beam splitter)?", "Yes. Turn on Mirror so the reflection reads correctly. Vertical flip is there for rigs that need it."),
     ("Can I control it from my phone?", "Yes. Scan the QR code in PrompterDeck with a phone on the same Wi-Fi. The remote opens in the phone's browser, so there is nothing to install."),
     ("Does PrompterDeck need the internet?", "Trial works offline. On first launch Pro downloads the speech model for Follow my words (about 1.5 GB). After that everything runs on your computer, offline. The phone remote uses your local network only."),
     ("Can I use it on Zoom, Teams or Google Meet?", "Yes. The floating prompter stays on top under your webcam during the call. On Windows 10 (version 2004 or newer) and Windows 11 it is hidden from screen sharing. On a Mac, share a single window or app instead of your whole screen, because newer versions of macOS let screen-sharing apps capture it."),
     ("Does it scroll with my voice?", "Voice-activated scrolling moves the text while you speak and waits when you pause. It listens to your voice level only, offline, so it works in any language."),
     ("Which presentation clickers work?", "Clickers that send Page Down / Page Up or B, which is what most presentation clickers send.")])

pages["teleprompter-for-mac.html"] = page("teleprompter-for-mac.html",
    f"Teleprompter for Mac · Mirrored, Phone Remote, OBS",
    "A teleprompter app for Mac (Apple silicon and Intel): fullscreen prompter on a second display, mirror for glass, phone remote, clicker and OBS support. One payment, no subscription.",
    "Teleprompter for Mac",
    f"""<p class="lead">PrompterDeck runs natively on Macs with Apple silicon and Intel (macOS 13 or newer). Write on the MacBook, read on any connected display.</p>{buy()}
{shot("prompterdeck-hero.png", "PrompterDeck on a Mac: script editor, live preview and phone remote", lazy=False)}
<h2>Set up a Mac teleprompter in two minutes</h2><ol>
<li>Connect the prompter screen (HDMI, USB-C or AirPlay display) and open PrompterDeck.</li>
<li>Paste your script, or use <b>Open file…</b> for Word (.docx, also exported from Pages), .txt or Markdown.</li>
<li>Under <b>Prompter screen</b> pick the display and click <b>Show on screen</b>.</li>
<li>Behind glass, tick <b>Mirror (glass)</b>. Press <b>Space</b> to start.</li></ol>
<p>On a single-screen Mac, the prompter opens as a borderless window over the whole screen; Esc returns to Control.</p>
<h2>Controls on the Mac</h2><table><tr><th>Key</th><th>Action</th></tr>
<tr><td>Space, B, .</td><td>Play / pause</td></tr><tr><td>↑ / ↓</td><td>Faster / slower</td></tr>
<tr><td>Page Down / Page Up, → / ←</td><td>Next / previous section</td></tr><tr><td>Home</td><td>Back to the top</td></tr>
<tr><td>+ / −</td><td>Bigger / smaller text</td></tr><tr><td>Mouse wheel / trackpad</td><td>Nudge the position</td></tr></table>
<h2>Features</h2>{FEATURES}
<h2>Install on a Mac</h2>{INSTALL}""",
    [("Does PrompterDeck run on Intel Macs?", "Yes. One download runs natively on Apple silicon and Intel Macs with macOS 13 or newer. Follow my words is made for Apple silicon and recent PCs: on an Intel Mac it uses a lighter speech model by itself and can lag behind the speaker. Everything else runs the same."),
     ("Can I use an iPad as the prompter screen?", "Yes. Use the iPad as a Sidecar display and choose it under Prompter screen."),
     ("Is it a Mac App Store app?", f"No. You buy it once on itch.io and download it directly. There is no subscription."),
     ZOOM_FAQ])

pages["teleprompter-for-pc.html"] = page("teleprompter-for-pc.html",
    f"Teleprompter for PC · Windows 10 & 11 Teleprompter Software",
    "Teleprompter software for Windows PC: fullscreen mirrored prompter on a second monitor, floating notes under your webcam, phone remote, clicker, OBS dock and Stream Deck commands. One payment, no subscription.",
    "Teleprompter for PC (Windows 10 and 11)",
    f"""<p class="lead">PrompterDeck is a Windows teleprompter for studios, schools, churches and streamers. It installs like any Windows app and works offline.</p>{buy()}
{shot("prompterdeck-prompter.png", "Fullscreen PrompterDeck text on a second monitor", lazy=False)}
<h2>Windows teleprompter setup</h2><ol>
<li>Install PrompterDeck and open it. Windows may ask to allow network access: allow <b>Private networks</b> so the phone remote works.</li>
<li>Extend your desktop to the prompter monitor (Win + P → Extend).</li>
<li>Pick that monitor under <b>Prompter screen</b> and click <b>Show on screen</b>.</li>
<li>Run it from the keyboard, a clicker, your phone or a Stream Deck.</li></ol>
<h2>Video calls on Windows</h2><p>The floating prompter sits under your webcam and, on Windows 10 (version 2004 or newer) and Windows 11, it is hidden from screen sharing and recordings, so you can share your whole screen in Zoom, Teams or Meet.</p>
<h2>Stream Deck and Bitfocus Companion</h2><p>Add a <b>Generic HTTP</b> button (Companion) or a website/HTTP action (Stream Deck) with these URLs:</p>
<pre>http://127.0.0.1:7788/api/toggle
http://127.0.0.1:7788/api/faster
http://127.0.0.1:7788/api/slower
http://127.0.0.1:7788/api/nextSection
http://127.0.0.1:7788/api/top</pre>
<p>From another computer, use the address shown in PrompterDeck with its session key.</p>
<h2>Features</h2>{FEATURES}""",
    [("Which Windows versions are supported?", "Windows 10 and Windows 11, 64-bit (x64)."),
     ("Does it work with two monitors?", "Yes. Control stays on your main monitor and the prompter goes fullscreen on the other one."),
     ("Will it work without internet at a venue?", "Yes. Start PrompterDeck once at home so it can download its speech model; after that it needs no internet. The phone remote only needs the PC and phone on the same network, which can be a simple travel router."),
     ("Why does Windows show a SmartScreen warning?", "The installer is not code-signed yet. Choose More info → Run anyway.")])

pages["obs-teleprompter.html"] = page("obs-teleprompter.html",
    f"OBS Teleprompter · Script Dock & Browser Source for OBS Studio",
    "Use PrompterDeck as an OBS teleprompter: add your script as a Custom Browser Dock or Browser Source, control it from a phone or Stream Deck, and read while you stream.",
    "OBS teleprompter: read your script inside OBS",
    f"""<p class="lead">Streamers and presenters can keep the script right inside OBS Studio. PrompterDeck serves the prompter as a web page on your computer, so OBS can show it as a dock or a source.</p>{buy()}
<h2>Add the teleprompter as an OBS dock</h2><ol>
<li>Open PrompterDeck and click <b>Copy OBS link</b> (it looks like <code>http://127.0.0.1:7788/prompter?role=obs</code>).</li>
<li>In OBS Studio choose <b>Docks → Custom Browser Docks…</b>, name it <i>Prompter</i> and paste the link.</li>
<li>Dock it next to your preview, close to the camera, and press Space in PrompterDeck to start.</li></ol>
<h2>As a Browser Source</h2><p>Add a <b>Browser</b> source with the same link for a confidence screen on a projector or a multiview. Use <b>Copy transparent overlay</b> to place the text over video with no background.</p>
{shot("prompterdeck-prompter.png", "PrompterDeck prompter text with the yellow reading arrows")}
<h2>Control it while live</h2><ul>
<li><b>Phone</b>: scan the QR code; the remote shows progress and speed.</li>
<li><b>Stream Deck</b>: HTTP buttons for play, speed and sections.</li>
<li><b>Hotkeys</b>: global shortcuts (Ctrl + Alt/Option + Shift + Space and arrows) work while OBS has focus.</li></ul>
<p>Every view stays in sync: the dock in OBS, the preview in PrompterDeck and a separate prompter screen all show the same line.</p>""",
    [("Does the OBS teleprompter show on stream?", "Only if you add it as a source to a scene. As a Custom Browser Dock it is visible only to you."),
     ("Is there an OBS plugin to install?", "No. OBS's built-in browser dock and Browser Source are enough."),
     ("Can I put the text over my camera?", "Yes. Use the transparent overlay link as a Browser Source above your camera.")])

pages["church-teleprompter.html"] = page("church-teleprompter.html",
    f"Church Teleprompter · Sermon Notes on a Confidence Monitor",
    "A simple church teleprompter for sermons, announcements and live-stream hosts: confidence monitor on any screen, volunteer-friendly phone remote, clicker and OBS support. One payment, no subscription.",
    "Church teleprompter for sermons and announcements",
    f"""<p class="lead">Give your pastor or host their notes on the stage confidence monitor, and let a volunteer, or the speaker's own clicker, keep pace. The second-screen and phone controls are part of Pro.</p>{buy()}
{shot("prompterdeck-prompter.png", "Large, clear notes on a confidence monitor", lazy=False)}
<h2>Sunday setup</h2><ol>
<li>Paste the sermon notes or open the pastor's Word file. Each <code># Heading</code> becomes a point you can jump to.</li>
<li>Choose the stage display (the confidence monitor) and click <b>Show on screen</b>.</li>
<li>Hand a volunteer the phone remote via QR code, or let the pastor use a clicker: Page Down jumps to the next point.</li>
<li>For the live stream host, add the prompter to OBS as a dock.</li></ol>
<h2>Tips for worship teams</h2><ul>
<li>Write cues in brackets, such as <code>[pause for prayer]</code>; they appear smaller and in colour.</li>
<li>Use a large text size (90–120 px) for stage monitors at the front of the platform.</li>
<li>Save each Sunday's notes in the script library to reuse announcements.</li></ul>
<p>Need a countdown or service timer as well? <a href="https://srdjankotarlic.github.io/protimer/">ProTimer</a> runs next to PrompterDeck. For slides and ProPresenter-style playback see <a href="https://srdjankotarlic.github.io/stagedeck/">StageDeck</a>.</p>""",
    [("Can it show song lyrics?", "PrompterDeck is built for spoken scripts. For lyrics and slides, a presentation app such as StageDeck is a better fit."),
     ("Can a volunteer run it from the sound desk?", "Yes. The phone remote works from anywhere on the church Wi-Fi."),
     ("Is it affordable for small churches?", f"Try basic scrolling for 30 days with up to 250 words. The confidence monitor and phone remote are in Pro for {PRICE_ITCH} once on itch.io.")])

pages["teleprompter-for-zoom.html"] = page("teleprompter-for-zoom.html",
    f"Teleprompter for Zoom, Teams & Meet · Notes Under Your Webcam",
    "Read your script on Zoom, Microsoft Teams or Google Meet without looking away: a see-through teleprompter strip under your webcam, with voice-activated scrolling. One payment, no subscription.",
    "Teleprompter for Zoom, Teams and Google Meet",
    f"""<p class="lead">Keep your notes right under the camera during video calls, webinars and recorded presentations.</p>{buy()}
{shot("prompterdeck-floating.png", "The see-through floating prompter at the top of a laptop screen, under the webcam", lazy=False)}
<h2>Set it up for a call</h2><ol>
<li>Paste your talking points into PrompterDeck.</li>
<li>Under <b>Floating prompter</b> click <b>Show floating prompter</b>. It appears at the top of the screen, just under the webcam.</li>
<li>Drag it into place, adjust <b>See-through</b> and <b>Text size</b>, then tick <b>Click-through</b> to lock it.</li>
<li>Start Zoom, Teams or Meet as usual. On Windows, keep <b>Hide from screen share</b> on. On a Mac, share a single window instead of your whole screen.</li>
<li>Press <b>Ctrl + Alt/Option + Shift + Space</b> to start, or turn on <b>voice-activated scrolling</b>.</li></ol>
{SHARING}
<h2>Why it looks natural</h2><ul>
<li>The text sits a few centimetres from the lens, so your eyes barely move.</li>
<li>A narrow strip with a reading line keeps your eyes on one spot instead of scanning a whole page.</li>
<li>Voice-activated scrolling waits when you pause or answer a question.</li></ul>
<h2>Shortcuts during a call</h2><table><tr><th>Shortcut</th><th>Action</th></tr>
<tr><td>Ctrl + Alt/Option + Shift + Space</td><td>Play / pause</td></tr><tr><td>Ctrl + Alt/Option + Shift + ↑ / ↓</td><td>Faster / slower</td></tr>
<tr><td>Ctrl + Alt/Option + Shift + → / ←</td><td>Next / previous section</td></tr><tr><td>Ctrl + Alt/Option + Shift + L</td><td>Lock / unlock the floating prompter</td></tr></table>
<h2>Features</h2>{FEATURES}""",
    [ZOOM_FAQ,
     ("Does it work with Microsoft Teams and Google Meet?", "Yes. The floating prompter is a normal window on your computer, so it works next to any video-call or recording app."),
     ("Can I click my slides through the prompter?", "Yes. Turn on Click-through and the mouse passes through to the window underneath.")])

# Preserve published copy and download links that postdate this template.
if sys.argv[1:] == ["--measurement-only"]:
    for slug in pages:
        target = Path(OUT) / slug
        original = target.read_bytes()
        updated = with_measurement(original.decode("utf-8")).encode("utf-8")
        if updated != original:
            target.write_bytes(updated)
    sys.exit(0)

os.makedirs(OUT, exist_ok=True)
for slug, content in pages.items():
    open(os.path.join(OUT, slug), "w").write(content)
urls = "".join(f"<url><loc>{BASE}{'' if s == 'index.html' else s}</loc><lastmod>{DATE}</lastmod></url>" for s in [*pages, "powerpoint-speaker-notes.html", "skip-a-paragraph.html"])
open(os.path.join(OUT, "sitemap.xml"), "w").write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
open(os.path.join(OUT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
open(os.path.join(OUT, ".nojekyll"), "w").write("")
print("SITE_OK", len(pages), "pages")
