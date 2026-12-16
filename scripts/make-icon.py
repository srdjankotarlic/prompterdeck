# Draws the PrompterDeck icon: a dark rounded tile with text lines and a yellow reading arrow.
from PIL import Image, ImageDraw
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((40, 40, S - 40, S - 40), radius=210, fill=(14, 20, 33, 255))
d.rounded_rectangle((40, 40, S - 40, S - 40), radius=210, outline=(44, 56, 80, 255), width=10)
lines = [(250, 300, 0.55), (250, 410, 0.75), (250, 520, 1.0), (250, 630, 0.7), (250, 740, 0.45)]
for x, y, w in lines:
    color = (255, 255, 255, 255) if y == 520 else (120, 134, 160, 255)
    d.rounded_rectangle((x, y - 26, x + int(560 * w), y + 26), radius=26, fill=color)
d.polygon([(120, 450), (205, 520), (120, 590)], fill=(255, 216, 77, 255))
d.polygon([(S - 120, 450), (S - 205, 520), (S - 120, 590)], fill=(255, 216, 77, 255))
img.save("assets/icon.png")
img.resize((256, 256), Image.LANCZOS).save("assets/icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print("icon ok")
