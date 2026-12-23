# Makes the MySpace brand files from the logo's shapes (the same as src/renderer/src/components/Logo.tsx
# and src/main/appIcon.ts). Run from the repository root:  python assets/brand/make.py
#
#   assets/brand/logo.svg, logo-white.svg, logo-dark.svg   the mark, in colour and one-colour
#   assets/brand/logo-*.png                                the mark as PNG, 16 to 1024 px
#   assets/brand/lockup-dark.png, lockup-light.png         mark + name, for dark and light backgrounds
#   resources/icon.png                                     the app icon electron-builder turns into .ico/.icns
#   docs/images/social-preview.png                         GitHub's social preview (1280 x 640)
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BRAND = os.path.join(ROOT, 'assets', 'brand')
ACCENT = (91, 91, 246)  # #5b5bf6
ACCENT_2 = (20, 184, 166)  # #14b8a6
INK = (26, 29, 35)  # #1a1d23
NIGHT = (13, 15, 20)  # #0d0f14

SVG = '''<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 32 32">
  <title>MySpace</title>
  {defs}<rect x="1" y="1" width="30" height="30" rx="9" fill="{bg}"/>
  <rect x="7" y="9" width="18" height="14" rx="3.5" fill="none" stroke="{fg}" stroke-opacity=".45" stroke-width="1.6"/>
  <rect x="11" y="12.5" width="10" height="7" rx="2" fill="{fg}"/>
</svg>
'''
GRADIENT = ('<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b5bf6"/>'
            '<stop offset="1" stop-color="#14b8a6"/></linearGradient></defs>\n  ')


def font(kind, size):
    files = {'bold': 'segoeuib.ttf', 'semi': 'seguisb.ttf', 'reg': 'segoeui.ttf'}
    return ImageFont.truetype('C:/Windows/Fonts/' + files[kind], size)


def mark(size, mono=None):
    """The mark at size x size, drawn at 4x and scaled down. mono: one colour for everything."""
    n = size * 4
    u = (np.arange(n) + 0.5) * 32 / n
    x, y = np.meshgrid(u, u)

    def rr(left, top, w, h, r):
        qx = np.abs(x - (left + w / 2)) - (w / 2 - r)
        qy = np.abs(y - (top + h / 2)) - (h / 2 - r)
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

    t = np.clip((x + y - 2) / 60, 0, 1)[..., None]
    rgb = np.array(ACCENT, np.float32) * (1 - t) + np.array(ACCENT_2, np.float32) * t
    alpha = (rr(1, 1, 30, 30, 9) <= 0).astype(np.float32) * 255
    frame = np.abs(rr(7, 9, 18, 14, 3.5)) <= 0.8
    inner = rr(11, 12.5, 10, 7, 2) <= 0
    if mono is None:
        rgb[frame] += (255 - rgb[frame]) * 0.45
        rgb[inner] = 255
    else:
        # One colour: the plate is the colour, the screen shapes are cut out of it.
        rgb[:] = mono
        alpha[frame] *= 0.45
        alpha[inner] = 0
    img = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), 'RGBA')
    return img.resize((size, size), Image.LANCZOS)


def lockup(dark):
    h = 240
    f = font('bold', 150)
    probe = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    tw = probe.textlength('MySpace', font=f)
    w = int(h + 48 + tw + 24)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    img.alpha_composite(mark(h))
    d = ImageDraw.Draw(img)
    d.text((h + 48, h / 2 + 6), 'MySpace', font=f, fill=(236, 238, 242) if dark else INK, anchor='lm')
    return img


def social_preview():
    W, H = 1280, 640
    img = Image.new('RGBA', (W, H), NIGHT + (255,))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-200, -300, 700, 500], fill=ACCENT + (70,))
    gd.ellipse([800, 300, 1600, 1000], fill=ACCENT_2 + (50,))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(140)))
    shot = Image.open(os.path.join(ROOT, 'docs', 'images', 'app-blocking-dark.png')).convert('RGBA')
    sw = 700
    shot = shot.resize((sw, int(shot.size[1] * sw / shot.size[0])), Image.LANCZOS)
    m = Image.new('L', shot.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, shot.size[0] - 1, shot.size[1] - 1], radius=18, fill=255)
    shot.putalpha(m)
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([640, 130, 640 + sw, 130 + shot.size[1]], radius=18,
                                             fill=(0, 0, 0, 170))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(24)))
    img.alpha_composite(shot, (620, 110))
    img.alpha_composite(mark(110), (80, 150))
    d = ImageDraw.Draw(img)
    d.text((80, 300), 'MySpace', font=font('bold', 84), fill=(236, 238, 242))
    d.text((82, 410), 'A calmer desktop for focused work.', font=font('reg', 30), fill=(160, 167, 180))
    d.text((82, 470), 'Blur · Block · Breathe', font=font('semi', 28), fill=(140, 140, 255))
    d.text((82, 545), 'Free and open source · Windows first', font=font('reg', 24), fill=(120, 128, 142))
    return img.convert('RGB')


if __name__ == '__main__':
    os.makedirs(BRAND, exist_ok=True)
    with open(os.path.join(BRAND, 'logo.svg'), 'w') as f:
        f.write(SVG.format(s=512, defs=GRADIENT, bg='url(#g)', fg='#fff'))
    with open(os.path.join(BRAND, 'logo-white.svg'), 'w') as f:
        f.write(SVG.format(s=512, defs='', bg='#fff', fg='#5b5bf6'))
    with open(os.path.join(BRAND, 'logo-dark.svg'), 'w') as f:
        f.write(SVG.format(s=512, defs='', bg='#1a1d23', fg='#fff'))
    for s in (16, 32, 64, 128, 256, 512, 1024):
        mark(s).save(os.path.join(BRAND, f'logo-{s}.png'))
    lockup(True).save(os.path.join(BRAND, 'lockup-dark.png'))
    lockup(False).save(os.path.join(BRAND, 'lockup-light.png'))
    # The app icon: the mark with a little room around it, as both Windows and macOS expect.
    icon = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    icon.alpha_composite(mark(900), (62, 62))
    os.makedirs(os.path.join(ROOT, 'resources'), exist_ok=True)
    icon.save(os.path.join(ROOT, 'resources', 'icon.png'))
    if os.path.exists(os.path.join(ROOT, 'docs', 'images', 'app-blocking-dark.png')):
        social_preview().save(os.path.join(ROOT, 'docs', 'images', 'social-preview.png'))
    print('brand files written')
