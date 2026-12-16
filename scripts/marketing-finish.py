# Scales the 2x renders from marketing-graphics.cjs down to their final sizes.
import os, re, sys
from PIL import Image

render, root = sys.argv[1], sys.argv[2]
DEST = {
    "social": "marketing/github-social-preview.png",
    "itch-cover": "marketing/itch-cover.png",
    "og": "docs/img/og-image.png",
    "hero": "docs/img/prompterdeck-hero.png",
    "prompter": "docs/img/prompterdeck-prompter.png",
    "control": "docs/img/prompterdeck-control.png",
    "floating": "docs/img/prompterdeck-floating.png",
    "phone": "docs/img/prompterdeck-phone.png",
    "mirror": "docs/img/prompterdeck-mirror.png",
}
for f in sorted(os.listdir(render)):
    m = re.match(r"(.+)-(\d+)x(\d+)@2x\.png$", f)
    if not m or m.group(1) not in DEST:
        continue
    size = (int(m.group(2)), int(m.group(3)))
    dest = os.path.join(root, DEST[m.group(1)])
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    Image.open(os.path.join(render, f)).convert("RGB").resize(size, Image.LANCZOS).save(dest, optimize=True)
    print(f"{DEST[m.group(1)]} {size[0]}x{size[1]} {os.path.getsize(dest) // 1024} KB")
