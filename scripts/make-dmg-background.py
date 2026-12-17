# Draws the Mac installer window: drag the app to Applications, and what to
# do the first time macOS blocks an app that is not from the App Store.
# Writes build/background.png and build/background@2x.png (600 x 420).
from PIL import Image, ImageDraw, ImageFont

FONT = "/System/Library/Fonts/Helvetica.ttc"

def draw(scale):
    W, H = 600 * scale, 420 * scale
    img = Image.new("RGB", (W, H), (246, 247, 250))  # light: Finder writes the icon names in black
    d = ImageDraw.Draw(img)
    big = ImageFont.truetype(FONT, 22 * scale, index=1)
    small = ImageFont.truetype(FONT, 14 * scale)
    bold = ImageFont.truetype(FONT, 14 * scale, index=1)
    d.text((W // 2, 40 * scale), "Drag PrompterDeck to Applications", font=big, fill=(20, 26, 40), anchor="mm")
    # Arrow between the app (x 150) and the Applications folder (x 450).
    y = 170 * scale
    d.line((225 * scale, y, 360 * scale, y), fill=(232, 168, 0), width=6 * scale)
    d.polygon([(375 * scale, y), (355 * scale, y - 14 * scale), (355 * scale, y + 14 * scale)], fill=(232, 168, 0))
    d.rounded_rectangle((30 * scale, 280 * scale, W - 30 * scale, 395 * scale), radius=12 * scale, fill=(14, 20, 33))
    lines = [
        (bold, "First start"),
        (small, "Open PrompterDeck from Applications. If macOS says it can't verify it,"),
        (small, "open System Settings > Privacy & Security and click Open Anyway."),
        (small, "PrompterDeck is free and open source; it is just not from the App Store."),
    ]
    for i, (font, text) in enumerate(lines):
        d.text((50 * scale, (298 + i * 23) * scale), text, font=font, fill=(255, 216, 77) if font is bold else (205, 212, 226))
    return img

draw(1).save("build/background.png")
draw(2).save("build/background@2x.png")
print("dmg background ok")
