# Generates the PromptLine website in docs/. Edit the text here, not the HTML.
import json, html, os
BASE = "https://srdjankotarlic.github.io/promptline/"
PRICE = "$4"
ITCH = "https://srdjankotarlic.itch.io/promptline"
SPONSORS = "https://github.com/sponsors/srdjankotarlic"
REPO = "https://github.com/srdjankotarlic/promptline"
DATE = "2026-12-15"
OUT = os.path.join(os.path.dirname(__file__), "..", "docs")

CSS = """
:root{--bg:#0b0f17;--panel:#121926;--line:#263044;--text:#eef2f7;--dim:#9aa4b2;--accent:#ffd84d;--blue:#2563eb}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
a{color:#93c5fd}header.nav{display:flex;align-items:center;gap:18px;max-width:1100px;margin:0 auto;padding:16px 20px}
header.nav .brand{display:flex;align-items:center;gap:10px;font-weight:800;color:var(--text);text-decoration:none;font-size:18px}
header.nav .brand img{width:30px;height:30px;border-radius:7px}header.nav nav{margin-left:auto;display:flex;gap:16px;flex-wrap:wrap}
header.nav nav a{color:var(--dim);text-decoration:none;font-size:15px}header.nav nav a:hover{color:var(--text)}
main{max-width:1100px;margin:0 auto;padding:10px 20px 60px}.hero{display:grid;grid-template-columns:1fr 1.1fr;gap:36px;align-items:center;padding:30px 0}
h1{font-size:44px;line-height:1.12;margin:0 0 14px}h2{font-size:28px;margin:46px 0 12px}h3{font-size:19px;margin:0 0 6px}
.lead{font-size:20px;color:#cbd5e1}.cta{display:flex;gap:12px;flex-wrap:wrap;margin:22px 0 8px}
.btn{display:inline-block;padding:12px 20px;border-radius:10px;font-weight:700;text-decoration:none;border:1px solid var(--line);color:var(--text);background:var(--panel)}
.btn.primary{background:var(--blue);border-color:#3b82f6}.small{color:var(--dim);font-size:14px}
img.shot{width:100%;border-radius:12px;border:1px solid var(--line);display:block}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px}.card p{margin:0;color:#cbd5e1;font-size:15.5px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:center}
table{width:100%;border-collapse:collapse;font-size:15.5px}td,th{border-bottom:1px solid var(--line);padding:9px 8px;text-align:left}th{color:var(--dim);font-weight:600}
code{background:#0a0e15;border:1px solid var(--line);border-radius:5px;padding:1px 6px;font-size:14px}
pre{background:#0a0e15;border:1px solid var(--line);border-radius:10px;padding:14px;overflow:auto;font-size:14px}
ol li,ul li{margin:6px 0}details{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:10px 0}summary{font-weight:700;cursor:pointer}
footer{border-top:1px solid var(--line);color:var(--dim);font-size:14px;text-align:center;padding:26px 20px}
@media(max-width:860px){.hero,.two{grid-template-columns:1fr}h1{font-size:34px}}
"""

NAV = [("Zoom & Teams", "teleprompter-for-zoom.html"), ("Mac", "teleprompter-for-mac.html"), ("Windows PC", "teleprompter-for-pc.html"), ("OBS", "obs-teleprompter.html"), ("Church", "church-teleprompter.html")]

def cta():
    return f"""<div class="cta"><a class="btn primary" href="{ITCH}">Get PromptLine · {PRICE}</a><a class="btn" href="{SPONSORS}">Or sponsor on GitHub</a></div>
<p class="small">Windows 10/11 (x64) and Mac with Apple Silicon. One payment, no subscription, no account. Open source (MIT).</p>"""

def page(slug, title, desc, h1, body, faq, image="img/promptline-control.jpg"):
    url = BASE + ("" if slug == "index.html" else slug)
    ld = [
        {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "PromptLine",
         "applicationCategory": "MultimediaApplication", "operatingSystem": "Windows 10, Windows 11, macOS 12+",
         "offers": {"@type": "Offer", "price": PRICE.strip("$"), "priceCurrency": "USD", "url": ITCH},
         "description": desc, "image": BASE + image, "url": BASE},
        {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
    ]
    nav = "".join(f'<a href="{h}">{html.escape(n)}</a>' for n, h in NAV)
    faq_html = "".join(f"<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>" for q, a in faq)
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{url}"><link rel="icon" href="img/icon.png">
<meta property="og:type" content="website"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{BASE + image}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld)}</script><style>{CSS}</style></head>
<body><header class="nav"><a class="brand" href="./"><img src="img/icon.png" alt="">PromptLine</a><nav>{nav}</nav></header>
<main><h1>{h1}</h1>{body}<h2>Questions</h2>{faq_html}
<h2>Get PromptLine</h2>{cta()}
<p class="small">Also by the same developer: <a href="https://srdjankotarlic.github.io/protimer/">ProTimer</a> stage timer and confidence monitor, <a href="https://srdjankotarlic.github.io/stagedeck/">StageDeck</a> presentation playback for churches and events, and <a href="https://srdjankotarlic.github.io/pptbridge-sk-obs/">PPTBridge SK</a> for PowerPoint in OBS.</p>
</main><footer>PromptLine · Teleprompter for Mac &amp; Windows · <a href="{REPO}">Source on GitHub</a> · MIT license</footer></body></html>
"""

FEATURES = """<div class="grid">
<div class="card"><h3>Floating prompter for video calls</h3><p>A see-through window that stays on top, right under your webcam, for Zoom, Teams, Meet and recordings. Click-through, and hidden from screen sharing.</p></div>
<div class="card"><h3>Voice-activated scrolling</h3><p>The script moves while you talk and waits when you pause or ad-lib. Runs offline; audio never leaves your computer.</p></div>
<div class="card"><h3>Global shortcuts</h3><p>Play, pause, speed and sections from the keyboard while Zoom, OBS or PowerPoint has focus.</p></div>
<div class="card"><h3>Any screen, fullscreen</h3><p>Send the script to a second monitor or the screen under your teleprompter glass. Control stays on your laptop.</p></div>
<div class="card"><h3>Mirror for glass</h3><p>Horizontal mirror and vertical flip for beam-splitter teleprompters. The reading arrows and countdown flip too.</p></div>
<div class="card"><h3>Phone remote</h3><p>Scan a QR code and control play, pause, speed and sections from any phone on the same Wi-Fi. No app to install.</p></div>
<div class="card"><h3>OBS dock and overlay</h3><p>Add the prompter to OBS as a Custom Browser Dock or Browser Source, with an optional transparent background.</p></div>
<div class="card"><h3>Clicker and keyboard</h3><p>Presentation clickers work out of the box: Page Down / Page Up jump between sections, B or . play and pause.</p></div>
<div class="card"><h3>Edit while it runs</h3><p>Fix a typo or add a line during the show. The prompter keeps its place, shows the time left, and jumps to any paragraph you click.</p></div>
<div class="card"><h3>Stream Deck and Companion</h3><p>Plain HTTP commands such as <code>/api/toggle</code> and <code>/api/faster</code> for Bitfocus Companion or any Stream Deck HTTP plugin.</p></div>
<div class="card"><h3>Word, text and Markdown</h3><p>Open .docx, .txt and .md scripts. Headings become sections, bold stays bold, [notes] become speaker cues.</p></div>
</div>"""

pages = {}

pages["index.html"] = page("index.html",
    f"PromptLine · Teleprompter App for Mac & Windows · {PRICE}",
    "PromptLine is a teleprompter app for Mac and Windows PC: mirrored prompter on any screen, phone remote, OBS dock, clicker and Stream Deck control. One payment, no subscription.",
    "Teleprompter app for Mac and Windows",
    f"""<div class="hero"><div><p class="lead">PromptLine turns any screen into a professional teleprompter. Type or open your script, press Space, and read. Control it with a clicker, the keyboard, your phone, OBS or a Stream Deck.</p>{cta()}</div>
<img class="shot" src="img/promptline-control.jpg" alt="PromptLine control window with script editor and live prompter preview" width="1440" height="900"></div>
<h2>Everything a live prompter needs</h2>{FEATURES}
<h2>Made for real productions</h2>
<div class="two"><div><p>Most teleprompter apps are built for one person recording on a phone. PromptLine is built for a second operator: the speaker reads a clean fullscreen prompter while someone else, or the speaker's own clicker, runs it.</p>
<ul><li>The <b>speaker's screen sets the pace</b>; every other view (preview, OBS, phone) follows it exactly.</li><li>A <b>countdown</b> before the first line, a <b>reading line</b> with arrows, and adjustable size, margins, spacing and colours.</li><li><b>Sections</b> with <code># Heading</code> so you can jump straight to the next song, reading or segment.</li></ul></div>
<img class="shot" src="img/promptline-mirrored.jpg" alt="Mirrored teleprompter text for beam-splitter glass" width="1600" height="900" loading="lazy"></div>
<h2>Read your notes on Zoom without looking away</h2>
<div class="two"><img class="shot" src="img/promptline-overlay.jpg" alt="Floating see-through teleprompter window under a webcam" width="1600" height="900" loading="lazy">
<div><p>Turn on the <b>floating prompter</b> and a slim, see-through strip of text sits right under your camera, above every other window. Your eyes stay near the lens, so you look at your audience.</p>
<ul><li><b>Hidden from screen share</b>: viewers never see your script, even when you share the whole screen.</li><li><b>Click-through</b>: lock it and keep working in the apps underneath.</li><li><b>Voice-activated</b>: it scrolls while you speak and waits when you stop.</li></ul></div></div>
<h2>Compared with other teleprompter software</h2>
<table><tr><th></th><th>PromptLine</th><th>Typical subscription apps</th></tr>
<tr><td>Price</td><td>{PRICE} once</td><td>$10–20 per month</td></tr>
<tr><td>Windows and Mac</td><td>Yes</td><td>Often one platform</td></tr>
<tr><td>Phone remote without an app</td><td>Yes, QR code</td><td>Separate app or paid add-on</td></tr>
<tr><td>OBS dock / Browser Source</td><td>Yes</td><td>Rare</td></tr>
<tr><td>Stream Deck / Companion</td><td>HTTP commands</td><td>Rare</td></tr>
<tr><td>Floating overlay hidden from screen share</td><td>Yes</td><td>Separate app</td></tr>
<tr><td>Voice-activated scrolling</td><td>Yes, offline</td><td>Usually subscription only</td></tr>
<tr><td>Account or cloud required</td><td>No, works offline</td><td>Usually</td></tr></table>
<h2>Pick your setup</h2><div class="grid">
<div class="card"><h3><a href="teleprompter-for-zoom.html">Teleprompter for Zoom</a></h3><p>Floating notes under your webcam, hidden from screen share.</p></div>
<div class="card"><h3><a href="teleprompter-for-mac.html">Teleprompter for Mac</a></h3><p>MacBook plus a second display or iPad-style glass rig.</p></div>
<div class="card"><h3><a href="teleprompter-for-pc.html">Teleprompter for PC</a></h3><p>Windows 10 and 11 laptops and studio PCs.</p></div>
<div class="card"><h3><a href="obs-teleprompter.html">OBS teleprompter</a></h3><p>Read your script inside OBS while you stream.</p></div>
<div class="card"><h3><a href="church-teleprompter.html">Church teleprompter</a></h3><p>Sermon notes and announcements on a confidence monitor.</p></div></div>""",
    [("Is PromptLine free?", f"The source code is free under the MIT license. The official ready-to-install builds for Windows and Mac cost {PRICE} once, which supports development. There is no subscription."),
     ("Does it work with a teleprompter glass (beam splitter)?", "Yes. Turn on Mirror so the reflection reads correctly. Vertical flip is there for rigs that need it."),
     ("Can I control it from my phone?", "Yes. Scan the QR code in PromptLine with a phone on the same Wi-Fi. The remote opens in the phone's browser, so there is nothing to install."),
     ("Does PromptLine need the internet?", "No. Everything runs on your computer. The phone remote uses your local network only."),
     ("Can I use it on Zoom, Teams or Google Meet?", "Yes. The floating prompter stays on top under your webcam and is hidden from screen sharing, so only you can see it."),
     ("Does it scroll with my voice?", "Voice-activated scrolling moves the text while you speak and waits when you pause. It listens to your voice level only, offline, so it works in any language."),
     ("Which presentation clickers work?", "Any clicker that sends Page Down / Page Up or B, which is almost all of them, including Logitech and Kensington models.")])

pages["teleprompter-for-mac.html"] = page("teleprompter-for-mac.html",
    f"Teleprompter for Mac · Mirrored, Phone Remote, OBS · {PRICE}",
    "A teleprompter app for Mac (Apple Silicon): fullscreen prompter on a second display, mirror for glass, phone remote, clicker and OBS support. One payment.",
    "Teleprompter for Mac",
    f"""<p class="lead">PromptLine runs natively on Apple Silicon Macs (M1 and newer, macOS 12+). Write on the MacBook, read on any connected display.</p>
<img class="shot" src="img/promptline-control.jpg" alt="PromptLine teleprompter on macOS" width="1440" height="900">
<h2>Set up a Mac teleprompter in two minutes</h2><ol>
<li>Connect the prompter screen (HDMI, USB-C or AirPlay display) and open PromptLine.</li>
<li>Paste your script, or use <b>Open file…</b> for Word, Pages-exported .docx, .txt or Markdown.</li>
<li>Under <b>Prompter screen</b> pick the display and click <b>Show on screen</b>.</li>
<li>Behind glass, tick <b>Mirror (glass)</b>. Press <b>Space</b> to start.</li></ol>
<p>On a single-screen Mac, the prompter opens as a borderless window over the whole screen; Esc returns to Control.</p>
<h2>Controls on the Mac</h2><table><tr><th>Key</th><th>Action</th></tr>
<tr><td>Space, B, .</td><td>Play / pause</td></tr><tr><td>↑ / ↓</td><td>Faster / slower</td></tr>
<tr><td>Page Down / Page Up, → / ←</td><td>Next / previous section</td></tr><tr><td>Home</td><td>Back to the top</td></tr>
<tr><td>+ / −</td><td>Bigger / smaller text</td></tr><tr><td>Mouse wheel / trackpad</td><td>Nudge the position</td></tr></table>
<h2>Features</h2>{FEATURES}""",
    [("Does PromptLine run on Intel Macs?", "The official build is for Apple Silicon (M1 and newer). Intel Macs can run it from source."),
     ("Can I use an iPad as the prompter screen?", "Yes: use the iPad as a Sidecar display and choose it under Prompter screen, or open the OBS view link in the iPad's browser on the same network."),
     ("Is it a Mac App Store app?", "No. It is downloaded directly, so there is no App Store subscription.")])

pages["teleprompter-for-pc.html"] = page("teleprompter-for-pc.html",
    f"Teleprompter for PC · Windows 10 & 11 Teleprompter Software · {PRICE}",
    "Teleprompter software for Windows PC: fullscreen mirrored prompter on a second monitor, phone remote, clicker, OBS dock and Stream Deck commands. One payment, no subscription.",
    "Teleprompter for PC (Windows 10 and 11)",
    f"""<p class="lead">PromptLine is a Windows teleprompter for studios, schools, churches and streamers. It installs like any Windows app and works offline.</p>
<img class="shot" src="img/promptline-prompter.jpg" alt="Fullscreen teleprompter text on a Windows monitor" width="1600" height="900">
<h2>Windows teleprompter setup</h2><ol>
<li>Install PromptLine and open it. Windows may ask to allow network access: allow <b>Private networks</b> so the phone remote works.</li>
<li>Extend your desktop to the prompter monitor (Win + P → Extend).</li>
<li>Pick that monitor under <b>Prompter screen</b> and click <b>Show on screen</b>.</li>
<li>Run it from the keyboard, a clicker, your phone or a Stream Deck.</li></ol>
<h2>Stream Deck and Bitfocus Companion</h2><p>Add a <b>Generic HTTP</b> button (Companion) or a website/HTTP action (Stream Deck) with these URLs:</p>
<pre>http://127.0.0.1:7788/api/toggle
http://127.0.0.1:7788/api/faster
http://127.0.0.1:7788/api/slower
http://127.0.0.1:7788/api/nextSection
http://127.0.0.1:7788/api/top</pre>
<p>From another computer, use the address shown in PromptLine with its session key.</p>
<h2>Features</h2>{FEATURES}""",
    [("Which Windows versions are supported?", "Windows 10 and Windows 11, 64-bit (x64)."),
     ("Does it work with two monitors?", "Yes. Control stays on your main monitor and the prompter goes fullscreen on the other one."),
     ("Will it work without internet at a venue?", "Yes. PromptLine needs no internet. The phone remote only needs the PC and phone on the same network, which can be a simple travel router.")],
    image="img/promptline-prompter.jpg")

pages["obs-teleprompter.html"] = page("obs-teleprompter.html",
    f"OBS Teleprompter · Script Dock & Browser Source for OBS Studio · {PRICE}",
    "Use PromptLine as an OBS teleprompter: add your script as a Custom Browser Dock or Browser Source, control it from a phone or Stream Deck, and read while you stream.",
    "OBS teleprompter: read your script inside OBS",
    f"""<p class="lead">Streamers and presenters can keep the script right inside OBS Studio. PromptLine serves the prompter as a web page on your computer, so OBS can show it as a dock or a source.</p>
<h2>Add the teleprompter as an OBS dock</h2><ol>
<li>Open PromptLine and click <b>Copy OBS link</b> (it looks like <code>http://127.0.0.1:7788/prompter?role=obs</code>).</li>
<li>In OBS Studio choose <b>Docks → Custom Browser Docks…</b>, name it <i>Prompter</i> and paste the link.</li>
<li>Dock it next to your preview, close to the camera, and press Space in PromptLine to start.</li></ol>
<h2>As a Browser Source</h2><p>Add a <b>Browser</b> source with the same link for a confidence screen on a projector or a multiview. Use <b>Copy transparent overlay</b> to place the text over video with no background.</p>
<img class="shot" src="img/promptline-prompter.jpg" alt="Teleprompter text as seen in an OBS browser dock" width="1600" height="900" loading="lazy">
<h2>Control it while live</h2><ul>
<li><b>Phone</b>: scan the QR code; the remote shows progress and speed.</li>
<li><b>Stream Deck</b>: HTTP buttons for play, speed and sections.</li>
<li><b>Hotkeys</b>: the keyboard and clicker shortcuts work in PromptLine's windows.</li></ul>
<p>Every view stays in sync: the dock in OBS, the preview in PromptLine and a separate prompter screen all show the same line.</p>""",
    [("Does the OBS teleprompter show on stream?", "Only if you add it as a source to a scene. As a Custom Browser Dock it is visible only to you."),
     ("Is there an OBS plugin to install?", "No. OBS's built-in browser dock and Browser Source are enough."),
     ("Can I put the text over my camera?", "Yes. Use the transparent overlay link as a Browser Source above your camera.")],
    image="img/promptline-prompter.jpg")

pages["church-teleprompter.html"] = page("church-teleprompter.html",
    f"Church Teleprompter · Sermon Notes on a Confidence Monitor · {PRICE}",
    "A simple church teleprompter for sermons, announcements and live-stream hosts: confidence monitor on any screen, volunteer-friendly phone remote, clicker and OBS support.",
    "Church teleprompter for sermons and announcements",
    f"""<p class="lead">Give your pastor or host their notes on the stage confidence monitor, and let a volunteer, or the speaker's own clicker, keep pace. No subscription for the church budget.</p>
<img class="shot" src="img/promptline-control.jpg" alt="Sermon notes in PromptLine with live preview" width="1440" height="900">
<h2>Sunday setup</h2><ol>
<li>Paste the sermon notes or open the pastor's Word file. Each <code># Heading</code> becomes a point you can jump to.</li>
<li>Choose the stage display (the confidence monitor) and click <b>Show on screen</b>.</li>
<li>Hand a volunteer the phone remote via QR code, or let the pastor use a clicker: Page Down jumps to the next point.</li>
<li>For the live stream host, add the prompter to OBS as a dock.</li></ol>
<h2>Tips for worship teams</h2><ul>
<li>Write cues in brackets, such as <code>[pause for prayer]</code>; they appear smaller and in colour.</li>
<li>Use a large text size (90–120 px) for stage monitors at the front of the platform.</li>
<li>Save each Sunday's notes in the script library to reuse announcements.</li></ul>
<p>Need a countdown or service timer as well? <a href="https://srdjankotarlic.github.io/protimer/">ProTimer</a> runs next to PromptLine. For slides and ProPresenter-style playback see <a href="https://srdjankotarlic.github.io/stagedeck/">StageDeck</a>.</p>""",
    [("Can it show song lyrics?", "PromptLine is built for spoken scripts. For lyrics and slides, a presentation app such as StageDeck is a better fit."),
     ("Can a volunteer run it from the sound desk?", "Yes. The phone remote works from anywhere on the church Wi-Fi."),
     ("Is it affordable for small churches?", f"Yes. It is {PRICE} once for the official installer, and the source is free.")])

pages["teleprompter-for-zoom.html"] = page("teleprompter-for-zoom.html",
    f"Teleprompter for Zoom, Teams & Meet · Hidden Overlay · {PRICE}",
    "Read your script on Zoom, Microsoft Teams or Google Meet without looking away: a floating see-through teleprompter under your webcam, hidden from screen sharing, with voice-activated scrolling.",
    "Teleprompter for Zoom, Teams and Google Meet",
    f"""<p class="lead">Keep your notes right under the camera during video calls, webinars and recorded presentations, and keep them invisible to everyone else.</p>
<img class="shot" src="img/promptline-overlay.jpg" alt="Floating teleprompter strip under a laptop webcam" width="1600" height="900">
<h2>Set it up for a call</h2><ol>
<li>Paste your talking points into PromptLine.</li>
<li>Under <b>Floating prompter</b> click <b>Show floating prompter</b>. It appears at the top of the screen, just under the webcam.</li>
<li>Drag it into place, adjust <b>See-through</b> and <b>Text size</b>, then tick <b>Click-through</b> to lock it.</li>
<li>Keep <b>Hide from screen share</b> on. Start Zoom, Teams or Meet as usual.</li>
<li>Press <b>Ctrl + Alt/Option + Shift + Space</b> to start, or turn on <b>voice-activated scrolling</b>.</li></ol>
<h2>Why it looks natural</h2><ul>
<li>The text sits a few centimetres from the lens, so your eyes barely move.</li>
<li>A narrow strip with a reading line keeps your eyes on one spot instead of scanning a whole page.</li>
<li>Voice-activated scrolling waits when you pause or answer a question.</li></ul>
<h2>Shortcuts during a call</h2><table><tr><th>Shortcut</th><th>Action</th></tr>
<tr><td>Ctrl + Alt/Option + Shift + Space</td><td>Play / pause</td></tr><tr><td>Ctrl + Alt/Option + Shift + ↑ / ↓</td><td>Faster / slower</td></tr>
<tr><td>Ctrl + Alt/Option + Shift + → / ←</td><td>Next / previous section</td></tr><tr><td>Ctrl + Alt/Option + Shift + L</td><td>Lock / unlock the floating prompter</td></tr></table>
<h2>Features</h2>{FEATURES}""",
    [("Will people on the call see my script?", "No. With Hide from screen share on, the floating prompter is excluded from screen sharing and screen recording on Windows 10 (2004) and newer and on macOS."),
     ("Does it work with Microsoft Teams and Google Meet?", "Yes. The floating prompter is a normal window on your computer, so it works with any video-call or recording app."),
     ("Can I click my slides through the prompter?", "Yes. Turn on Click-through and the mouse passes through to the window underneath.")],
    image="img/promptline-overlay.jpg")

os.makedirs(OUT, exist_ok=True)
for slug, content in pages.items():
    open(os.path.join(OUT, slug), "w").write(content)
urls = "".join(f"<url><loc>{BASE}{'' if s == 'index.html' else s}</loc><lastmod>{DATE}</lastmod></url>" for s in pages)
open(os.path.join(OUT, "sitemap.xml"), "w").write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
open(os.path.join(OUT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n")
open(os.path.join(OUT, ".nojekyll"), "w").write("")
print("SITE_OK", len(pages), "pages")
