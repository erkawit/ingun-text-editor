"""Cuts the app icons out of the supplied logo (assets/logo.png)."""
import pathlib
from PIL import Image, ImageDraw

root = pathlib.Path(__file__).resolve().parent.parent
logo = Image.open(root / "assets/logo.png").convert("RGBA")
# The shield is everything above the word mark; drop faint stray pixels around it.
mark = logo.crop((0, 0, logo.width, 945))
mark = mark.crop(mark.getchannel("A").point(lambda v: 255 if v > 200 else 0).getbbox())


def square(size, scale, bg=None, radius=0.0):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if bg:
        big = Image.new("L", (size * 4, size * 4), 0)
        m = int(size * 4 * 0.09)
        ImageDraw.Draw(big).rounded_rectangle((m, m, size * 4 - m - 1, size * 4 - m - 1), int(size * 4 * radius), fill=255)
        im.paste(Image.new("RGBA", (size, size), bg), (0, 0), big.resize((size, size), Image.LANCZOS))
    k = size * scale / max(mark.size)
    m = mark.resize((round(mark.width * k), round(mark.height * k)), Image.LANCZOS)
    im.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    return im


build = root / "build"
(build / "icons").mkdir(parents=True, exist_ok=True)
icon = square(1024, 0.98)
icon.save(build / "icon.png")
icon.save(build / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
square(1024, 0.62, (255, 255, 255, 255), 0.185).save(build / "icon-mac.png")
for s in (16, 24, 32, 48, 64, 128, 256, 512):
    icon.resize((s, s), Image.LANCZOS).save(build / "icons" / f"{s}x{s}.png")
(root / "public").mkdir(exist_ok=True)
square(256, 1).save(root / "public/mark.png")

res = root / "android/app/src/main/res"
if res.exists():
    for name, dp in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
        d = res / f"mipmap-{name}"
        d.mkdir(exist_ok=True)
        square(int(108 * dp), 0.52).save(d / "ic_launcher_foreground.png")
        legacy = square(int(48 * dp), 0.95)
        legacy.save(d / "ic_launcher.png")
        legacy.save(d / "ic_launcher_round.png")
