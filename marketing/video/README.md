# PrompterDeck promo video

A one-minute demo, 1920x1080, 30 fps, silent, with the captions in the
picture. Everything in it was recorded from the real app with demo scripts:
no real people, no personal screens, no local addresses.

| File | What it is |
|---|---|
| `PrompterDeck-promo.mp4` | Master, best quality. Not in git: it is attached to the GitHub release and kept on this computer. |
| `../../docs/video/prompterdeck-promo.mp4` | Web copy on the website and the Gumroad cover (under 10 MB). |
| `youtube-thumbnail.jpg` | 1280x720 thumbnail. |
| `../../docs/img/promo-poster.jpg`, `promo-play.jpg` | Poster on the site; the README and itch image with a play button. |

Scenes: title · paste a script · second screen and mirror · Follow my words
(a speaker reads, skips a paragraph, and the prompter finds the place) ·
see-through prompter on a video call · PowerPoint speaker notes following the
slides · phone remote, clicker, Stream Deck, OBS · end card.

## Remaking it

After the app changes, remake the whole video with one command on a Mac:

```bash
npm run video
```

It takes about 5 minutes and needs ffmpeg and Python 3 with Pillow. Work files
go to `marketing/video/build` (not in git). It runs these steps from
`scripts/promo-video/`:

1. `voices.py` makes the speaker for the Follow my words scene with macOS
   text-to-speech. The app hears it as its microphone; it is not in the video.
2. `record.cjs` starts the app with invisible windows and films each scene
   from the app's own pages: the Control window step by step, the prompter,
   the overlay and the phone remote inside simple stage pages.
3. `compose.cjs` renders every frame: title, scenes, captions and end card,
   from `timeline.json`.
4. `finish.py` encodes the MP4s and makes the poster and thumbnail, straight
   into `docs/` and `marketing/video/`.

Run some steps only with `bash scripts/promo-video/make.sh compose finish`,
for example after changing a caption in `timeline.json`. Follow my words uses
the speech model PrompterDeck already downloaded; on a Mac without it, the
first run downloads it once (about 1.5 GB) into the build folder, or set
`PROMO_MODELS_DIR`.

Then commit `docs/`, upload the master to the latest GitHub release
(`gh release upload <tag> marketing/video/PrompterDeck-promo.mp4 --clobber`)
and replace the Gumroad cover video. The itch page and README pick up the new
images from the website by themselves.

## Posting it yourself

Post it from the accounts you choose. Suggested text:

**Title**

PrompterDeck: Teleprompter for Mac & Windows That Follows Your Words

**Description**

PrompterDeck is a teleprompter app for Mac and Windows. Paste your script or open a Word file or PowerPoint, show it full screen on a second monitor or mirrored for teleprompter glass, and turn on Follow my words: speech recognition runs on your computer, in 26 languages, and keeps your place even when you skip ahead.

On video calls, a see-through prompter sits right under your webcam. Open a PowerPoint and your speaker notes follow the slide show. Run it from your phone, a presentation clicker, Stream Deck or OBS.

One payment, no subscription, no ads, works offline.

Get it: https://srdjankotarlic.github.io/prompterdeck/
Source code (MIT): https://github.com/srdjankotarlic/prompterdeck
itch.io: https://srdjankotarlic.itch.io/prompterdeck

0:00 Your script on a second screen or teleprompter glass
0:17 Follow my words: it follows the speaker, even when they skip ahead
0:35 Video calls and PowerPoint speaker notes
0:50 Phone remote, clicker, Stream Deck, OBS, and download

**Tags**

teleprompter, teleprompter app, teleprompter no subscription, teleprompter for mac, teleprompter for windows, voice teleprompter, teleprompter that follows your voice, speech recognition teleprompter, zoom teleprompter, obs teleprompter, powerpoint speaker notes, church teleprompter

Upload `youtube-thumbnail.jpg` as the thumbnail. The video is silent on purpose.
