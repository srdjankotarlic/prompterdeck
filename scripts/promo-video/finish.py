#!/usr/bin/env python3
"""Encodes the promo video from build/frames, and puts the results where the
site, README and stores use them. The video is silent: the captions are in
the picture.

- marketing/video/PrompterDeck-promo.mp4   master (not in git)
- marketing/video/youtube-thumbnail.jpg     1280x720
- docs/video/prompterdeck-promo.mp4         web copy (under 10 MB)
- docs/img/promo-poster.jpg                 poster on the site
- docs/img/promo-play.jpg                   README and itch image with a play button"""
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WORK = os.environ.get('PROMO_WORK') or os.path.join(ROOT, 'marketing', 'video', 'build')
MARKETING = os.path.join(ROOT, 'marketing', 'video')
DOCS = os.path.join(ROOT, 'docs')
for d in (MARKETING, os.path.join(DOCS, 'video')):
    os.makedirs(d, exist_ok=True)


def encode(out, crf):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', os.path.join(WORK, 'frames', '%05d.jpg'),
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p',
                    '-an', '-movflags', '+faststart', out], check=True)


master = os.path.join(MARKETING, 'PrompterDeck-promo.mp4')
web = os.path.join(DOCS, 'video', 'prompterdeck-promo.mp4')
encode(master, 18)
encode(web, 24)
if os.path.getsize(web) > 10_000_000:
    print('Note: the web copy is over 10 MB; raise its crf.')


# Stills from the title card, once it has settled.
title = Image.open(os.path.join(WORK, 'frames', '00090.jpg')).convert('RGB')
title.resize((1600, 900), Image.LANCZOS).save(os.path.join(DOCS, 'img', 'promo-poster.jpg'), quality=88, optimize=True, progressive=True)
title.resize((1280, 720), Image.LANCZOS).save(os.path.join(MARKETING, 'youtube-thumbnail.jpg'), quality=92)
play = title.copy()
d = ImageDraw.Draw(play, 'RGBA')
cx, cy, r = 760, 850, 46
d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 216, 77, 255))
d.polygon([(cx - 14, cy - 22), (cx - 14, cy + 22), (cx + 24, cy)], fill=(11, 15, 23, 255))
font = None
for f in ('/System/Library/Fonts/SFNS.ttf', '/System/Library/Fonts/Helvetica.ttc'):
    if os.path.exists(f):
        font = ImageFont.truetype(f, 40)
        break
d.text((cx + r + 26, cy), 'Watch the 1-minute demo', font=font or ImageFont.load_default(), fill=(243, 246, 251, 255), anchor='lm')
play.resize((1600, 900), Image.LANCZOS).save(os.path.join(DOCS, 'img', 'promo-play.jpg'), quality=88, optimize=True, progressive=True)

print('FINISH_OK', master, f'{os.path.getsize(master) / 1e6:.1f} MB', web, f'{os.path.getsize(web) / 1e6:.1f} MB')
