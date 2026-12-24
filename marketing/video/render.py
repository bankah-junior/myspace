# MySpace promo video, drawn frame by frame with Pillow and encoded with ffmpeg.
#
#   python render.py landscape sheet        contact sheet of key frames -> build/landscape-sheet.png
#   python render.py portrait sheet
#   python render.py landscape all          every section, joined -> out/myspace-landscape.mp4
#   python render.py portrait hook          one section -> build/portrait/hook.mp4
#
# App screenshots in assets/ are real MySpace pages (with sample data: made-up app names and times).
# The desktop, the browser, the onlooker scene and the eye-break card are drawn here: illustrations.
import math
import os
import random
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FORMAT = sys.argv[1] if len(sys.argv) > 1 else 'landscape'
P = FORMAT == 'portrait'
W, H = (1080, 1920) if P else (1920, 1080)
FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, 'assets')
BUILD = os.path.join(HERE, 'build')
OUT = os.path.join(HERE, 'out')
SITE = 'myspace-focus.netlify.app'


def L(landscape, portrait):
    return portrait if P else landscape


# ---------- Fonts and colours (the app's own) ----------

FONT_FILES = {'bold': 'segoeuib.ttf', 'semi': 'seguisb.ttf', 'reg': 'segoeui.ttf', 'light': 'segoeuil.ttf'}
_fonts = {}


def F(kind, size):
    key = (kind, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype('C:/Windows/Fonts/' + FONT_FILES[kind], size)
    return _fonts[key]


BGC = (13, 15, 20)
PANEL = (33, 36, 44)
PANEL_2 = (25, 28, 35)
ACCENT = (91, 91, 246)
ACCENT_SOFT = (140, 140, 255)
ACCENT_2 = (20, 184, 166)
WHITE = (236, 238, 242)
MUTED = (152, 160, 174)
PINK = (240, 86, 106)
AMBER = (245, 158, 11)
GREEN = (52, 211, 153)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def ease_out(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def lerp(a, b, k):
    return a + (b - a) * k


def A(color, k):
    return tuple(color[:3]) + (int(255 * max(0.0, min(1.0, k))),)


def appear(t, start, dur=0.45):
    return ease((t - start) / dur)


def window(t, a, b, fi=0.4, fo=0.4):
    return ease((t - a) / fi) * (1 - ease((t - (b - fo)) / fo))


def fade_alpha(layer, k):
    if k >= 1:
        return layer
    layer = layer.copy()
    layer.putalpha(layer.getchannel('A').point(lambda v: int(v * k)))
    return layer


# ---------- Background: dark, with two slow glows ----------

def _bg():
    yy, xx = np.mgrid[0:H, 0:W]
    dist = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    arr = np.zeros((H, W, 3), np.uint8)
    for i, c in enumerate(BGC):
        arr[..., i] = np.clip(c + (1 - np.clip(dist, 0, 1.3)) * 10, 0, 255)
    return Image.fromarray(arr).convert('RGBA')


def _glow(color, size, peak):
    yy, xx = np.mgrid[0:size, 0:size]
    r = np.sqrt((xx - size / 2) ** 2 + (yy - size / 2) ** 2) / (size / 2)
    a = np.clip(1 - r, 0, 1) ** 2.2 * peak
    arr = np.zeros((size, size, 4), np.uint8)
    arr[..., :3] = color
    arr[..., 3] = a.astype(np.uint8)
    return Image.fromarray(arr, 'RGBA')


BG = _bg()
GLOW_SIZE = L(1300, 1400)
GLOW_1 = _glow(ACCENT, GLOW_SIZE, 60)
GLOW_2 = _glow(ACCENT_2, GLOW_SIZE, 42)


def new_frame(T):
    """T: time since the start of the whole video, so the glows drift without jumps."""
    img = BG.copy()
    g = GLOW_SIZE // 2
    x1 = int(W * (0.22 + 0.06 * math.sin(T * 0.21))) - g
    y1 = int(H * (0.25 + 0.05 * math.cos(T * 0.17))) - g
    x2 = int(W * (0.80 + 0.05 * math.cos(T * 0.19))) - g
    y2 = int(H * (0.78 + 0.06 * math.sin(T * 0.15))) - g
    img.alpha_composite(GLOW_1, (0, 0), _clip_src(x1, y1)) if False else _paste(img, GLOW_1, x1, y1)
    _paste(img, GLOW_2, x2, y2)
    return img, ImageDraw.Draw(img, 'RGBA')


def _clip_src(x, y):
    return (0, 0)


def _paste(img, layer, x, y):
    """alpha_composite that allows the layer to hang off any edge."""
    lw, lh = layer.size
    sx, sy = max(0, -x), max(0, -y)
    dx, dy = max(0, x), max(0, y)
    w, h = min(lw - sx, W - dx), min(lh - sy, H - dy)
    if w > 0 and h > 0:
        img.alpha_composite(layer, (dx, dy), (sx, sy, sx + w, sy + h))


def seg_fade(img, t, dur, fi=0.3, fo=0.3):
    k = max(0.0, min(1.0, t / fi if fi else 1, (dur - t) / fo if fo else 1))
    img = img.convert('RGB')
    return img if k >= 1 else Image.blend(Image.new('RGB', (W, H), BGC), img, ease(k))


# ---------- Text ----------

def wrap(d, s, font, maxw):
    words, lines, cur = s.split(' '), [], ''
    for w in words:
        test = (cur + ' ' + w).strip()
        if d.textlength(test, font=font) <= maxw or not cur:
            cur = test
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def block(d, t, start, x, y, eyebrow, title, sub, maxw, center=False, out=1.0, sizes=None):
    """Eyebrow, headline and sub line, each sliding up in turn. Returns the bottom y."""
    se, st, ss = sizes or L((26, 70, 30), (34, 84, 38))
    anchor = 'ma' if center else 'la'
    if eyebrow:
        k = appear(t, start) * out
        d.text((x, y + (1 - k) * 20), eyebrow.upper(), font=F('semi', se), fill=A(ACCENT_SOFT, k), anchor=anchor)
        y += se + L(18, 26)
    ft = F('bold', st)
    for i, line in enumerate(wrap(d, title, ft, maxw)):
        k = appear(t, start + 0.12 + i * 0.08) * out
        d.text((x, y + (1 - k) * 26), line, font=ft, fill=A(WHITE, k), anchor=anchor)
        y += int(st * 1.12)
    y += L(18, 26)
    if sub:
        fs = F('reg', ss)
        for i, line in enumerate(wrap(d, sub, fs, maxw)):
            k = appear(t, start + 0.35 + i * 0.06) * out
            d.text((x, y + (1 - k) * 18), line, font=fs, fill=A(MUTED, k), anchor=anchor)
            y += int(ss * 1.4)
    return y


def chip(d, x, y, label, k, color=ACCENT, size=None, center=False, fill=None):
    size = size or L(28, 34)
    f = F('semi', size)
    w = d.textlength(label, font=f) + size * 1.6
    h = size * 2.0
    if center:
        x -= w / 2
    dy = (1 - k) * 16
    d.rounded_rectangle([x, y + dy, x + w, y + h + dy], radius=h / 2, fill=A(fill or PANEL, 0.95 * k),
                        outline=A(color, 0.9 * k), width=2)
    d.text((x + w / 2, y + h / 2 + dy), label, font=f, fill=A(WHITE, k), anchor='mm')
    return w


# ---------- Images: screenshots, masks, shadows, the logo ----------

_cache = {}


def asset(name):
    if name not in _cache:
        _cache[name] = Image.open(os.path.join(ASSETS, name)).convert('RGBA')
    return _cache[name]


def rounded_mask(size, r):
    key = ('mask', size, r)
    if key not in _cache:
        m = Image.new('L', (size[0] * 2, size[1] * 2), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] * 2 - 1, size[1] * 2 - 1], radius=r * 2, fill=255)
        _cache[key] = m.resize(size, Image.LANCZOS)
    return _cache[key]


def shadow(size, r, spread=40, strength=150):
    key = ('shadow', size, r)
    if key not in _cache:
        s = Image.new('RGBA', (size[0] + spread * 2, size[1] + spread * 2), (0, 0, 0, 0))
        ImageDraw.Draw(s).rounded_rectangle([spread, spread + 14, spread + size[0], spread + size[1] + 14],
                                            radius=r, fill=(0, 0, 0, strength))
        _cache[key] = s.filter(ImageFilter.GaussianBlur(spread / 2))
    return _cache[key]


def place(img, layer, x, y, k=1.0, r=22, with_shadow=True):
    """Paste `layer` with rounded corners and a soft shadow, faded by k."""
    if k <= 0:
        return
    x, y = int(x), int(y)
    if with_shadow:
        s = shadow(layer.size, r)
        _paste(img, fade_alpha(s, k), x - 40, y - 40)
    layer = layer.copy()
    mask = rounded_mask(layer.size, r)
    alpha = Image.fromarray((np.asarray(layer.getchannel('A'), np.float32) * np.asarray(mask, np.float32) / 255 * k)
                            .astype(np.uint8))
    layer.putalpha(alpha)
    _paste(img, layer, x, y)
    # A hairline edge, like a window border.
    ImageDraw.Draw(img, 'RGBA').rounded_rectangle([x, y, x + layer.size[0] - 1, y + layer.size[1] - 1], radius=r,
                                                  outline=A((255, 255, 255), 0.10 * k), width=2)


def cam(keys, t):
    """keys: [(t, cx, cy, w)] in screenshot pixels; eased between keys."""
    if t <= keys[0][0]:
        return keys[0][1:]
    if t >= keys[-1][0]:
        return keys[-1][1:]
    for a, b in zip(keys, keys[1:]):
        if a[0] <= t <= b[0]:
            k = ease((t - a[0]) / (b[0] - a[0]))
            return tuple(lerp(a[i], b[i], k) for i in (1, 2, 3))


def shot_view(src, keys, t, size):
    """The part of screenshot `src` the camera sees at t, at `size`."""
    cx, cy, w = cam(keys, t)
    h = w * size[1] / size[0]
    sw, sh = src.size
    if h > sh:
        h = sh
        w = h * size[0] / size[1]
    w = min(w, sw)
    cx = min(max(cx, w / 2), sw - w / 2)
    cy = min(max(cy, h / 2), sh - h / 2)
    return src.resize(size, Image.BICUBIC, box=(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))


def logo(size):
    """The MySpace logo (same shapes as src/main/appIcon.ts), drawn at 4x and scaled down."""
    key = ('logo', size)
    if key in _cache:
        return _cache[key]
    n = size * 4
    u = (np.arange(n) + 0.5) * 32 / n
    x, y = np.meshgrid(u, u)

    def rr(left, top, w, h, r):
        qx = np.abs(x - (left + w / 2)) - (w / 2 - r)
        qy = np.abs(y - (top + h / 2)) - (h / 2 - r)
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

    t = np.clip((x + y - 2) / 60, 0, 1)[..., None]
    rgb = np.array(ACCENT, np.float32) * (1 - t) + np.array(ACCENT_2, np.float32) * t
    frame = np.abs(rr(7, 9, 18, 14, 3.5)) <= 0.8
    rgb[frame] += (255 - rgb[frame]) * 0.45
    inner = rr(11, 12.5, 10, 7, 2) <= 0
    rgb[inner] = 255
    a = (rr(1, 1, 30, 30, 9) <= 0).astype(np.float32) * 255
    arr = np.dstack([rgb, a]).astype(np.uint8)
    _cache[key] = Image.fromarray(arr, 'RGBA').resize((size, size), Image.LANCZOS)
    return _cache[key]


# ---------- Drawn pieces: windows, toasts, cursor, icons ----------

def fake_window(d, box, seed, k=1.0, tint=ACCENT, title=None):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    r = max(12, int(min(w, h) * 0.05))
    d.rounded_rectangle(box, radius=r, fill=A(PANEL, k), outline=A((255, 255, 255), 0.09 * k), width=2)
    bar = y0 + max(34, h * 0.11)
    d.line([x0 + 2, bar, x1 - 2, bar], fill=A((255, 255, 255), 0.06 * k), width=2)
    dot = max(5, int(h * 0.018))
    for i, c in enumerate((PINK, AMBER, GREEN)):
        cx = x0 + 22 + i * dot * 3.2
        d.ellipse([cx - dot, (y0 + bar) / 2 - dot, cx + dot, (y0 + bar) / 2 + dot], fill=A(c, 0.85 * k))
    if title:
        d.text((x0 + w / 2, (y0 + bar) / 2), title, font=F('semi', max(14, int(h * 0.05))), fill=A(MUTED, k),
               anchor='mm')
    rng = random.Random(seed)
    lh = max(10, h * 0.045)
    yy = bar + h * 0.09
    img_w = w * rng.uniform(0.28, 0.38)
    d.rounded_rectangle([x1 - 26 - img_w, yy, x1 - 26, min(y1 - 26, yy + img_w * 0.7)], radius=10,
                        fill=A(tint, 0.55 * k))
    while yy + lh < y1 - 24:
        lw = rng.uniform(0.25, 0.55) * w
        d.rounded_rectangle([x0 + 26, yy, x0 + 26 + lw, yy + lh], radius=lh / 2,
                            fill=A((255, 255, 255), rng.uniform(0.08, 0.18) * k))
        yy += lh * rng.uniform(1.9, 2.6)


TOASTS = [
    ('New message', 'Are you free right now?', PINK),
    ('Reminder', 'Stand-up in 5 minutes', AMBER),
    ('12 new emails', 'Weekly report, invoice…', ACCENT),
    ('Trending now', 'You won’t believe this', PINK),
    ('Update ready', 'Restart to install', ACCENT_2),
    ('3 new likes', 'Your post is getting noticed', AMBER),
    ('Group chat', '27 unread messages', GREEN),
    ('Live now', 'Your favourite stream started', PINK),
]


def toast(d, x, y, item, k, s=1.0):
    title, body, color = item
    w, h = 400 * s, 98 * s
    dy = (1 - ease_out(k)) * 30 * s
    d.rounded_rectangle([x, y + dy, x + w, y + h + dy], radius=18 * s, fill=A((40, 44, 54), 0.97 * k),
                        outline=A((255, 255, 255), 0.12 * k), width=2)
    d.ellipse([x + 22 * s, y + dy + 27 * s, x + 66 * s, y + dy + 71 * s], fill=A(color, k))
    d.text((x + 84 * s, y + dy + 26 * s), title, font=F('semi', int(25 * s)), fill=A(WHITE, k))
    d.text((x + 84 * s, y + dy + 58 * s), body, font=F('reg', int(21 * s)), fill=A(MUTED, k))


def cursor(d, x, y, s=1.0, k=1.0):
    pts = [(0, 0), (0, 30), (8, 23), (14, 36), (19, 34), (13, 21), (23, 21)]
    pts = [(x + px * s, y + py * s) for px, py in pts]
    d.polygon(pts, fill=A((255, 255, 255), k), outline=A((0, 0, 0), k))
    d.line(pts + [pts[0]], fill=A((10, 10, 14), k), width=max(2, int(2 * s)))


def ripple(d, x, y, t, start, s=1.0):
    k = (t - start) / 0.6
    if 0 <= k <= 1:
        r = 10 * s + 50 * s * ease_out(k)
        d.ellipse([x - r, y - r, x + r, y + r], outline=A(WHITE, 0.8 * (1 - k)), width=max(2, int(3 * s)))


def icon_shield(d, cx, cy, s, color, k=1.0):
    pts = [(cx, cy - s), (cx + s * 0.8, cy - s * 0.65), (cx + s * 0.75, cy + s * 0.15), (cx, cy + s),
           (cx - s * 0.75, cy + s * 0.15), (cx - s * 0.8, cy - s * 0.65)]
    d.polygon(pts, fill=A(color, k))
    d.line([(cx - s * 0.32, cy), (cx - s * 0.06, cy + s * 0.28), (cx + s * 0.38, cy - s * 0.25)],
           fill=A(WHITE, k), width=max(3, int(s * 0.14)), joint='curve')


def icon_lock(d, cx, cy, s, color, k=1.0):
    d.arc([cx - s * 0.45, cy - s * 0.95, cx + s * 0.45, cy - s * 0.05], 180, 360, fill=A(color, k),
          width=max(3, int(s * 0.16)))
    d.line([cx - s * 0.45, cy - s * 0.5, cx - s * 0.45, cy - s * 0.1], fill=A(color, k), width=max(3, int(s * 0.16)))
    d.line([cx + s * 0.45, cy - s * 0.5, cx + s * 0.45, cy - s * 0.1], fill=A(color, k), width=max(3, int(s * 0.16)))
    d.rounded_rectangle([cx - s * 0.7, cy - s * 0.15, cx + s * 0.7, cy + s * 0.85], radius=s * 0.18,
                        fill=A(color, k))


def icon_eye(d, cx, cy, s, color, k=1.0):
    d.ellipse([cx - s, cy - s * 0.55, cx + s, cy + s * 0.55], outline=A(color, k), width=max(3, int(s * 0.12)))
    d.ellipse([cx - s * 0.3, cy - s * 0.3, cx + s * 0.3, cy + s * 0.3], fill=A(color, k))


# ---------- Layout ----------

# Landscape: text on the left, picture on the right. Portrait: text on top, picture below, the
# bottom 400 px left clear for the apps' own buttons and captions.
TEXT_X = L(120, W / 2)
TEXT_Y = L(250, 230)
TEXT_W = L(600, 920)
VIS = L((790, 160, 1830, 920), (60, 730, 1020, 1540))
VIS_SIZE = (VIS[2] - VIS[0], VIS[3] - VIS[1])


def text_block(d, t, eyebrow, title, sub, dur, start=0.25, y=None):
    out = 1 - ease((t - (dur - 0.45)) / 0.4)
    return block(d, t, start, TEXT_X, TEXT_Y if y is None else y, eyebrow, title, sub, TEXT_W, center=P, out=out)


def vis_in(t, start=0.35, dur=0.6):
    return ease_out((t - start) / dur)


# ---------- Sections ----------

DESK = L(
    [(0.05, 0.10, 0.40, 0.52), (0.45, 0.07, 0.95, 0.47), (0.08, 0.58, 0.47, 0.93), (0.53, 0.53, 0.93, 0.90)],
    [(0.05, 0.06, 0.70, 0.27), (0.32, 0.20, 0.95, 0.40), (0.05, 0.63, 0.62, 0.82), (0.38, 0.74, 0.96, 0.94)],
)
TINTS = [PINK, ACCENT_2, AMBER, ACCENT]


def desk_layer(windows, alpha=1.0, scale=(W, H), origin=(0, 0)):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer, 'RGBA')
    for i, (fx0, fy0, fx1, fy1) in enumerate(windows):
        box = [origin[0] + fx0 * scale[0], origin[1] + fy0 * scale[1], origin[0] + fx1 * scale[0],
               origin[1] + fy1 * scale[1]]
        fake_window(d, box, seed=i + 3, k=alpha, tint=TINTS[i % 4])
    return layer


_desk = None


def hook(t, T):
    """0–5.5 s: a loud desktop, then everything blurs away but one calm window."""
    global _desk
    dur = SEGS['hook'][1]
    img, d = new_frame(T)
    if _desk is None:
        _desk = desk_layer(DESK)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    _paste(layer, fade_alpha(_desk, appear(t, 0.0, 0.5)), 0, 0)
    ld = ImageDraw.Draw(layer, 'RGBA')
    s = L(1.0, 1.15)
    spots = L(
        [(80, 90), (1420, 120), (560, 640), (1300, 560), (180, 380), (1460, 820), (900, 210), (120, 820)],
        [(60, 140), (560, 330), (90, 1180), (540, 1420), (50, 620), (560, 900), (300, 1660), (520, 120)],
    )
    for i, (item, (x, y)) in enumerate(zip(TOASTS, spots)):
        k = appear(t, 0.35 + i * 0.26, 0.3)
        if k > 0:
            toast(ld, x, y, item, k, s)
    blur = ease((t - 2.7) / 0.9)
    if blur > 0:
        layer = layer.filter(ImageFilter.GaussianBlur(2 + blur * 16))
        layer = fade_alpha(layer, 1 - 0.55 * blur)
    img.alpha_composite(layer)
    d = ImageDraw.Draw(img, 'RGBA')

    # "Your screen is loud." on a dark pill, before the calm.
    k1 = appear(t, 0.6) * (1 - ease((t - 2.6) / 0.35))
    if k1 > 0:
        f = F('bold', L(92, 96))
        lines = wrap(d, 'Your screen is loud.', f, W - 200)
        bh = len(lines) * f.size * 1.15 + 60
        bw = max(d.textlength(l, font=f) for l in lines) + 100
        d.rounded_rectangle([W / 2 - bw / 2, H / 2 - bh / 2, W / 2 + bw / 2, H / 2 + bh / 2], radius=40,
                            fill=A((10, 11, 15), 0.82 * k1))
        for i, line in enumerate(lines):
            y = H / 2 - (len(lines) - 1) * f.size * 0.575 + i * f.size * 1.15
            d.text((W / 2, y + (1 - k1) * 20), line, font=f, fill=A(WHITE, k1), anchor='mm')

    # One calm window comes forward, sharp, with the answer in it.
    k2 = appear(t, 3.0, 0.6)
    if k2 > 0:
        ww, wh = L((1000, 560), (900, 760))
        sc = lerp(0.92, 1.0, ease_out((t - 3.0) / 0.7))
        bw, bh = ww * sc, wh * sc
        x0, y0 = W / 2 - bw / 2, H / 2 - bh / 2
        sh = shadow((int(bw), int(bh)), 30)
        _paste(img, fade_alpha(sh, k2), int(x0) - 40, int(y0) - 40)
        d.rounded_rectangle([x0, y0, x0 + bw, y0 + bh], radius=30, fill=A(PANEL, k2),
                            outline=A(ACCENT, 0.7 * k2), width=3)
        for i, c in enumerate((PINK, AMBER, GREEN)):
            cx = x0 + 34 + i * 26
            d.ellipse([cx - 8, y0 + 30, cx + 8, y0 + 46], fill=A(c, 0.85 * k2))
        lg = logo(L(96, 110))
        _paste(img, fade_alpha(lg, appear(t, 3.25)), int(W / 2 - lg.size[0] / 2), int(y0 + bh * 0.2))
        f = F('bold', L(76, 78))
        for i, line in enumerate(wrap(d, 'MySpace makes it quiet.', f, bw - 120)):
            k = appear(t, 3.45 + i * 0.1)
            d.text((W / 2, y0 + bh * L(0.58, 0.55) + i * f.size * 1.15 + (1 - k) * 20), line, font=f,
                   fill=A(WHITE, k), anchor='mm')
        k = appear(t, 3.9)
        d.text((W / 2, y0 + bh * L(0.80, 0.85)), 'Just you and the window you’re using.', font=F('reg', L(34, 36)),
               fill=A(MUTED, k), anchor='mm')
    return seg_fade(img, t, dur, fi=0.4)


def intro(t, T):
    """The logo and name."""
    dur = SEGS['intro'][1]
    img, d = new_frame(T)
    size = L(220, 260)
    k = ease_out((t - 0.1) / 0.7)
    sc = lerp(0.6, 1.0, k)
    lg = logo(size).resize((int(size * sc), int(size * sc)), Image.LANCZOS)
    if P:
        lx, ly = W / 2 - lg.size[0] / 2, H * 0.36 - lg.size[1] / 2
    else:
        lx, ly = W / 2 - 330 - lg.size[0] / 2, H / 2 - lg.size[1] / 2
    halo = _glow(ACCENT, int(size * 2.6), 90)
    _paste(img, fade_alpha(halo, k * 0.9), int(lx + lg.size[0] / 2 - halo.size[0] / 2),
           int(ly + lg.size[1] / 2 - halo.size[1] / 2))
    _paste(img, fade_alpha(lg, k), int(lx), int(ly))
    d = ImageDraw.Draw(img, 'RGBA')
    kw = appear(t, 0.45, 0.5)
    fw = F('bold', L(150, 140))
    if P:
        d.text((W / 2, H * 0.36 + size * 0.75 + (1 - kw) * 24), 'MySpace', font=fw, fill=A(WHITE, kw), anchor='mt')
        y = H * 0.36 + size * 0.75 + 190
        for i, line in enumerate(wrap(d, 'A calmer desktop for focused work.', F('reg', 46), 900)):
            k = appear(t, 0.8 + i * 0.1)
            d.text((W / 2, y + i * 62 + (1 - k) * 16), line, font=F('reg', 46), fill=A(MUTED, k), anchor='mt')
    else:
        x = W / 2 - 330 + size * 0.75
        d.text((x + (1 - kw) * -20, H / 2 - 30), 'MySpace', font=fw, fill=A(WHITE, kw), anchor='ls')
        k = appear(t, 0.8)
        d.text((x + 6, H / 2 + 40 + (1 - k) * 14), 'A calmer desktop for focused work.', font=F('reg', 44),
               fill=A(MUTED, k), anchor='lm')
    return seg_fade(img, t, dur)


def focus(t, T):
    """Focus blur: click another window and the blur follows."""
    dur = SEGS['focus'][1]
    img, d = new_frame(T)
    text_block(d, t, 'Focus blur', 'Only your window stays sharp.',
               'Everything behind the window you’re using fades back. Click another, or just hover over it.', dur)
    vx0, vy0 = VIS[0], VIS[1]
    vw, vh = VIS_SIZE
    k = vis_in(t)
    key = ('focus-desk',)
    if key not in _cache:
        # The "screen": a mini desktop with three windows; A or B in focus.
        wins = L([(0.04, 0.08, 0.56, 0.62), (0.44, 0.30, 0.96, 0.92), (0.10, 0.66, 0.50, 0.96)],
                 [(0.04, 0.05, 0.70, 0.52), (0.30, 0.42, 0.96, 0.95), (0.06, 0.58, 0.46, 0.93)])
        screen = Image.new('RGBA', (vw, vh), (0, 0, 0, 0))
        sd = ImageDraw.Draw(screen, 'RGBA')
        sd.rounded_rectangle([0, 0, vw - 1, vh - 1], radius=26, fill=(20, 23, 30, 255))
        layers = []
        for i, (fx0, fy0, fx1, fy1) in enumerate(wins):
            lay = Image.new('RGBA', (vw, vh), (0, 0, 0, 0))
            fake_window(ImageDraw.Draw(lay, 'RGBA'), [fx0 * vw, fy0 * vh, fx1 * vw, fy1 * vh], seed=10 + i,
                        tint=TINTS[i], title=['Notes', 'Report', 'Chat'][i])
            layers.append(lay)
        views = []
        for focused in (0, 1):
            back = screen.copy()
            for i, lay in enumerate(layers):
                if i != focused:
                    back.alpha_composite(lay)
            back = back.filter(ImageFilter.GaussianBlur(14))
            dim = Image.new('RGBA', (vw, vh), (10, 12, 16, 90))
            back.alpha_composite(dim)
            back.alpha_composite(layers[focused])
            views.append(back)
        _cache[key] = (views, wins)
    views, wins = _cache[key]
    sw = ease((t - 3.05) / 0.45)
    view = Image.blend(views[0], views[1], sw) if 0 < sw < 1 else views[1 if sw >= 1 else 0]
    place(img, view, vx0, vy0 + (1 - k) * 40, k, r=26)
    d = ImageDraw.Draw(img, 'RGBA')
    # The cursor moves from window A to window B and clicks.
    a = (vx0 + vw * 0.30, vy0 + vh * 0.30)
    b = (vx0 + vw * L(0.72, 0.62), vy0 + vh * L(0.62, 0.70))
    m = ease((t - 1.9) / 1.0)
    cx, cy = lerp(a[0], b[0], m), lerp(a[1], b[1], m) + math.sin(m * math.pi) * -40
    if k > 0.5:
        ripple(d, b[0], b[1], t, 2.95, L(1.2, 1.3))
        cursor(d, cx, cy, L(1.5, 1.7), k)
    kc = window(t, 3.4, dur - 0.3)
    if kc > 0:
        chip(d, vx0 + vw / 2, vy0 + vh + L(26, 40), 'Blur follows your click', kc, ACCENT_2, center=True)
    return seg_fade(img, t, dur)


def apps(t, T):
    """App blocking: the real page, then the real notice when a blocked app opens."""
    dur = SEGS['apps'][1]
    img, d = new_frame(T)
    text_block(d, t, 'App blocking', 'Distractions, minimised.',
               'Block apps for a session or on a weekly schedule: all of them, or just a few. Nothing is closed, so no work is lost.',
               dur)
    src = asset('app-dark-3.png')
    keys = [(0.0, L(701, 760), 476, L(1402, 1100)), (1.6, L(701, 760), 476, L(1402, 1100)),
            (3.0, L(830, 730), 360, L(980, 780)), (4.6, L(830, 730), 360, L(980, 780)),
            (6.0, 1100, 760, L(860, 680))]
    k = vis_in(t)
    view = shot_view(src, keys, t, VIS_SIZE)
    place(img, view, VIS[0], VIS[1] + (1 - k) * 40, k)
    d = ImageDraw.Draw(img, 'RGBA')
    # The notice MySpace shows when "Chat" comes to the front.
    kn = window(t, 3.3, 6.0, 0.45, 0.35)
    if kn > 0:
        n = asset('notice-chat.png')
        nw = L(600, 760)
        n = n.resize((nw, int(n.size[1] * nw / n.size[0])), Image.LANCZOS)
        x = VIS[2] - nw - L(30, 90) + (1 - ease_out(kn)) * 80
        y = VIS[3] - n.size[1] + L(40, 90)
        _paste(img, fade_alpha(n, kn), int(x), int(y))
    kc = window(t, 6.1, dur - 0.3)
    if kc > 0:
        chip(d, VIS[0] + VIS_SIZE[0] / 2, VIS[3] + L(26, 40), 'Weekends: only the games launcher', kc, ACCENT_2,
             center=True)
    return seg_fade(img, t, dur)


def sites(t, T):
    """Website blocking: its own timer; a blocked site doesn't load."""
    dur = SEGS['sites'][1]
    img, d = new_frame(T)
    text_block(d, t, 'Website blocking', 'Sites get their own timer.',
               'Block sites all workday and apps only in the morning. No admin rights, nothing to install.', dur)
    src = asset('app-dark-4-end.png')
    keys = [(0.0, 850, 330, L(1100, 900)), (6.5, 850, 420, L(980, 800))]
    k = vis_in(t)
    view = shot_view(src, keys, t, VIS_SIZE)
    place(img, view, VIS[0], VIS[1] + (1 - k) * 40, k)

    # A drawn browser in front: type youtube.com, and it can't connect.
    kb = appear(t, 1.3, 0.5)
    if kb > 0:
        bw, bh = L((640, 400), (780, 470))
        bx = VIS[0] - L(110, -80) + (1 - ease_out(kb)) * -60
        by = VIS[3] - bh + L(70, 150)
        layer = Image.new('RGBA', (bw, bh), (0, 0, 0, 0))
        bd = ImageDraw.Draw(layer, 'RGBA')
        bd.rounded_rectangle([0, 0, bw - 1, bh - 1], radius=22, fill=(242, 244, 247, 255))
        bd.rounded_rectangle([0, 0, bw - 1, 70], radius=22, fill=(226, 229, 235, 255))
        bd.rectangle([0, 50, bw - 1, 70], fill=(226, 229, 235, 255))
        for i, c in enumerate((PINK, AMBER, GREEN)):
            bd.ellipse([22 + i * 26, 27, 38 + i * 26, 43], fill=c)
        bd.rounded_rectangle([110, 16, bw - 24, 56], radius=20, fill=(255, 255, 255, 255))
        url = 'youtube.com'
        n = int(len(url) * ease((t - 1.8) / 0.8))
        caret = '|' if (t * 2) % 1 < 0.6 and t < 3.0 else ''
        bd.text((132, 36), url[:n] + caret, font=F('reg', 26), fill=(30, 33, 40), anchor='lm')
        ke = appear(t, 3.1, 0.4)
        if ke > 0:
            cx, cy = bw / 2, 70 + (bh - 70) * 0.42
            bd.ellipse([cx - 34, cy - 34, cx + 34, cy + 34], outline=(150, 156, 168, int(255 * ke)), width=6)
            bd.line([cx - 22, cy + 22, cx + 22, cy - 22], fill=(150, 156, 168, int(255 * ke)), width=6)
            bd.text((cx, cy + 70), 'Can’t connect to youtube.com', font=F('semi', L(30, 34)),
                    fill=(30, 33, 40, int(255 * ke)), anchor='mm')
            bd.text((cx, cy + 112), 'Blocked while you focus', font=F('reg', L(24, 28)),
                    fill=(110, 116, 128, int(255 * ke)), anchor='mm')
        place(img, layer, bx, by, kb, r=22)
    d = ImageDraw.Draw(img, 'RGBA')
    kc = window(t, 4.2, dur - 0.3)
    if kc > 0:
        y = L(VIS[3] + 90, VIS[3] + 200)
        chip(d, L(VIS[0] + 760, W / 2), y, 'Every other site works as usual', kc, ACCENT_2, center=True)
    return seg_fade(img, t, dur)


def guard(t, T):
    """Onlooker guard: a second face appears and the screen hides (illustration)."""
    dur = SEGS['guard'][1]
    img, d = new_frame(T)
    text_block(d, t, 'Onlooker guard', 'Someone looking? Your screens hide.',
               'Your camera spots a second face and every screen covers at once. Frames are never saved or sent.', dur)
    vx0, vy0 = VIS[0], VIS[1]
    vw, vh = VIS_SIZE
    k = vis_in(t)
    # Monitor with a work window on it.
    mw, mh = L((760, 470), (720, 450))
    mx, my = vx0 + vw / 2 - mw / 2, vy0 + L(40, 20) + (1 - k) * 30
    key = ('guard-screen', mw, mh)
    if key not in _cache:
        sc = Image.new('RGBA', (mw, mh), (20, 23, 30, 255))
        sdr = ImageDraw.Draw(sc, 'RGBA')
        fake_window(sdr, [30, 30, mw * 0.62, mh - 30], seed=21, tint=ACCENT_2, title='Payroll')
        fake_window(sdr, [mw * 0.55, 60, mw - 30, mh * 0.7], seed=22, tint=AMBER, title='Messages')
        hidden = sc.filter(ImageFilter.GaussianBlur(24))
        hidden.alpha_composite(Image.new('RGBA', (mw, mh), (10, 12, 18, 150)))
        _cache[key] = (sc, hidden)
    sc, hidden = _cache[key]
    hide = ease((t - 2.9) / 0.35)
    screen = Image.blend(sc, hidden, hide) if 0 < hide < 1 else (hidden if hide >= 1 else sc)
    if k > 0:
        d.rounded_rectangle([mx - 18, my - 18, mx + mw + 18, my + mh + 18], radius=26, fill=A((44, 48, 58), k))
        d.rectangle([mx + mw / 2 - 30, my + mh + 18, mx + mw / 2 + 30, my + mh + 70], fill=A((44, 48, 58), k))
        d.rounded_rectangle([mx + mw / 2 - 130, my + mh + 64, mx + mw / 2 + 130, my + mh + 82], radius=9,
                            fill=A((44, 48, 58), k))
        _paste(img, fade_alpha(screen, k), int(mx), int(my))
        d = ImageDraw.Draw(img, 'RGBA')
        # The camera dot turns amber when it sees a second face.
        cam_c = AMBER if t > 2.5 else GREEN
        d.ellipse([mx + mw / 2 - 7, my - 13, mx + mw / 2 + 7, my + 1], fill=A(cam_c, k))
    # People, seen from behind the screen: you, then someone over your shoulder.
    base = my + mh + L(150, 190)

    def person(cx, scale, alpha, color):
        hr = 46 * scale
        d.ellipse([cx - hr, base - 150 * scale - hr, cx + hr, base - 150 * scale + hr], fill=A(color, alpha))
        d.rounded_rectangle([cx - 110 * scale, base - 90 * scale, cx + 110 * scale, base + 60 * scale],
                            radius=70 * scale, fill=A(color, alpha))

    kp = appear(t, 1.8, 0.6)
    person(mx + mw * 0.84 + (1 - kp) * 120, 0.85, kp * 0.9 * k, (88, 96, 112))
    person(mx + mw * 0.42, 1.05, k, (64, 70, 84))
    if t > 2.5 and t < 2.95:
        d.text((mx + mw * 0.84, base - 230), '!', font=F('bold', 60), fill=A(AMBER, 1), anchor='mm')
    # The card that shows on the hidden screen.
    kh = appear(t, 3.15, 0.4)
    if kh > 0:
        cw, ch = 470, 150
        cx0, cy0 = mx + mw / 2 - cw / 2, my + mh / 2 - ch / 2 + (1 - kh) * 16
        d.rounded_rectangle([cx0, cy0, cx0 + cw, cy0 + ch], radius=24, fill=A(PANEL, 0.97 * kh),
                            outline=A((255, 255, 255), 0.12 * kh), width=2)
        icon_shield(d, cx0 + 70, cy0 + ch / 2, 34, ACCENT, kh)
        d.text((cx0 + 125, cy0 + 52), 'Screens hidden', font=F('bold', 34), fill=A(WHITE, kh), anchor='lm')
        d.text((cx0 + 125, cy0 + 98), 'Someone may be looking', font=F('reg', 26), fill=A(MUTED, kh), anchor='lm')
    return seg_fade(img, t, dur)


def eyes(t, T):
    """Eye breaks: the real page's countdown, and the 20-20-20 rule."""
    dur = SEGS['eyes'][1]
    img, d = new_frame(T)
    text_block(d, t, 'Eye breaks', 'Rest your eyes, 20-20-20.',
               'It waits for calls, films and presentations, and only counts while your hands are off.', dur)
    src = asset('app-dark-6.png')
    keys = [(0.0, 840, 460, L(1000, 800)), (dur, 760, 470, L(860, 640))]
    k = vis_in(t)
    view = shot_view(src, keys, t, VIS_SIZE)
    place(img, view, VIS[0], VIS[1] + (1 - k) * 40, k)
    d = ImageDraw.Draw(img, 'RGBA')
    labels = [('20', 'minutes of work'), ('6 m', 'look far away'), ('20', 'seconds of rest')]
    cw = L(300, 280)
    gap = L(30, 20)
    total = cw * 3 + gap * 2
    x0 = VIS[0] + VIS_SIZE[0] / 2 - total / 2
    y0 = VIS[3] + L(-90, 40)
    for i, (big, small) in enumerate(labels):
        kc = window(t, 1.6 + i * 0.35, dur - 0.3, 0.4, 0.3)
        if kc <= 0:
            continue
        x = x0 + i * (cw + gap)
        y = y0 + (1 - ease_out(kc)) * 30
        d.rounded_rectangle([x, y, x + cw, y + L(150, 160)], radius=24, fill=A((30, 34, 44), 0.97 * kc),
                            outline=A([ACCENT, ACCENT_2, ACCENT][i], 0.9 * kc), width=3)
        d.text((x + cw / 2, y + 58), big, font=F('bold', 62), fill=A(WHITE, kc), anchor='mm')
        d.text((x + cw / 2, y + L(118, 124)), small, font=F('reg', L(26, 28)), fill=A(MUTED, kc), anchor='mm')
    return seg_fade(img, t, dur)


def time_seg(t, T):
    """Time tracking: the real page with sample data."""
    dur = SEGS['time'][1]
    img, d = new_frame(T)
    text_block(d, t, 'Time tracking', 'See where your day goes.',
               'App by app, today and this week. Off until you turn it on; app names and times only.', dur)
    src = asset('app-dark-7.png')
    keys = L([(0.0, 880, 620, 1000), (dur, 860, 650, 920)], [(0.0, 1095, 700, 520), (dur, 1095, 720, 470)])
    k = vis_in(t)
    view = shot_view(src, keys, t, VIS_SIZE)
    # A light sweep across the chart as it appears.
    place(img, view, VIS[0], VIS[1] + (1 - k) * 40, k)
    d = ImageDraw.Draw(img, 'RGBA')
    sw = (t - 1.0) / 1.2
    if 0 < sw < 1:
        x = VIS[0] + VIS_SIZE[0] * sw
        for i, a in enumerate((0.05, 0.08, 0.05)):
            d.rectangle([x - 60 + i * 40, VIS[1], x - 20 + i * 40, VIS[3]], fill=A(WHITE, a))
    kc = appear(t, 1.2)
    f = F('semi', 22)
    tag = 'Sample data'
    tw = d.textlength(tag, font=f) + 30
    d.rounded_rectangle([VIS[2] - tw - 20, VIS[1] + 20, VIS[2] - 20, VIS[1] + 58], radius=19,
                        fill=A((10, 12, 16), 0.75 * kc))
    d.text((VIS[2] - 20 - tw / 2, VIS[1] + 39), tag, font=f, fill=A(MUTED, kc), anchor='mm')
    return seg_fade(img, t, dur)


def privacy(t, T):
    """The promise: local only."""
    dur = SEGS['privacy'][1]
    img, d = new_frame(T)
    cx, cy = W / 2, L(380, 640)
    k = ease_out((t - 0.2) / 0.6)
    r = L(90, 110) * lerp(0.7, 1, k)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=A((30, 34, 46), k), outline=A(ACCENT_2, k), width=4)
    icon_lock(d, cx, cy + r * 0.05, r * 0.5, ACCENT_2, k)
    f = F('bold', L(80, 88))
    y = cy + r + L(80, 100)
    for i, line in enumerate(wrap(d, 'Yours. On your computer.', f, W - 160)):
        kk = appear(t, 0.45 + i * 0.1)
        d.text((W / 2, y + i * f.size * 1.15 + (1 - kk) * 20), line, font=f, fill=A(WHITE, kk), anchor='mm')
        last = y + i * f.size * 1.15
    labels = ['No account', 'No server', 'No telemetry', 'Free of ads']
    labels = labels[:3]
    size = L(32, 40)
    ft = F('semi', size)
    widths = [d.textlength(s, font=ft) + size * 1.6 for s in labels]
    gap = 24
    if P:
        y0 = last + 110
        for i, s in enumerate(labels):
            chip(d, W / 2, y0 + i * (size * 2 + 28), s, appear(t, 1.0 + i * 0.2), ACCENT_2, size, center=True)
    else:
        x = W / 2 - (sum(widths) + gap * (len(widths) - 1)) / 2
        for i, s in enumerate(labels):
            chip(d, x, last + 90, s, appear(t, 1.0 + i * 0.2), ACCENT_2, size)
            x += widths[i] + gap
    return seg_fade(img, t, dur)


def outro(t, T):
    """Logo, the line, and the site."""
    dur = SEGS['outro'][1]
    img, d = new_frame(T)
    size = L(170, 220)
    k = ease_out((t - 0.1) / 0.6)
    lg = logo(size)
    ly = L(220, 520)
    halo = _glow(ACCENT, int(size * 2.8), 80)
    _paste(img, fade_alpha(halo, k), int(W / 2 - halo.size[0] / 2), int(ly + size / 2 - halo.size[1] / 2))
    _paste(img, fade_alpha(lg, k), int(W / 2 - size / 2), int(ly + (1 - k) * 30))
    d = ImageDraw.Draw(img, 'RGBA')
    y = ly + size + L(70, 90)
    kw = appear(t, 0.35)
    d.text((W / 2, y + (1 - kw) * 20), 'MySpace', font=F('bold', L(110, 130)), fill=A(WHITE, kw), anchor='mt')
    y += L(150, 180)
    words = ['Blur.', 'Block.', 'Breathe.']
    f = F('semi', L(58, 64))
    colors = [ACCENT_SOFT, PINK, ACCENT_2]
    if P:
        for i, w in enumerate(words):
            kk = appear(t, 0.7 + i * 0.22)
            d.text((W / 2, y + i * 84 + (1 - kk) * 18), w, font=f, fill=A(colors[i], kk), anchor='mt')
        y += 3 * 84 + 70
    else:
        sp = d.textlength('  ', font=f)
        widths = [d.textlength(w, font=f) for w in words]
        x = W / 2 - (sum(widths) + sp * 2) / 2
        for i, w in enumerate(words):
            kk = appear(t, 0.7 + i * 0.22)
            d.text((x, y + (1 - kk) * 18), w, font=f, fill=A(colors[i], kk))
            x += widths[i] + sp
        y += 120
    ku = appear(t, 1.5)
    fu = F('semi', L(40, 44))
    uw = d.textlength(SITE, font=fu) + 90
    uh = L(84, 92)
    d.rounded_rectangle([W / 2 - uw / 2, y + (1 - ku) * 16, W / 2 + uw / 2, y + uh + (1 - ku) * 16], radius=uh / 2,
                        fill=A(ACCENT, ku))
    d.text((W / 2, y + uh / 2 + (1 - ku) * 16), SITE, font=fu, fill=A((255, 255, 255), ku), anchor='mm')
    kf = appear(t, 1.9)
    d.text((W / 2, y + uh + L(50, 70)), 'Windows first · Linux and macOS next', font=F('reg', L(32, 36)),
           fill=A(MUTED, kf), anchor='mt')
    return seg_fade(img, t, dur, fo=0.6)


SEGS = {
    'hook': (hook, 5.5),
    'intro': (intro, 3.2),
    'focus': (focus, 6.0),
    'apps': (apps, 7.5),
    'sites': (sites, 6.5),
    'guard': (guard, 5.5),
    'eyes': (eyes, 5.5),
    'time': (time_seg, 5.0),
    'privacy': (privacy, 3.8),
    'outro': (outro, 5.0),
}


def offset(name):
    total = 0.0
    for n, (_, dur) in SEGS.items():
        if n == name:
            return total
        total += dur
    raise KeyError(name)


def frame(name, t):
    fn, _ = SEGS[name]
    return fn(t, offset(name) + t)


def render(name):
    _, dur = SEGS[name]
    os.makedirs(os.path.join(BUILD, FORMAT), exist_ok=True)
    out = os.path.join(BUILD, FORMAT, name + '.mp4')
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s',
                           f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf',
                           '17', '-preset', 'medium', '-r', str(FPS), out], stdin=subprocess.PIPE)
    n = int(round(dur * FPS))
    for i in range(n):
        ff.stdin.write(frame(name, i / FPS).convert('RGB').tobytes())
    ff.stdin.close()
    if ff.wait() != 0:
        raise SystemExit(f'ffmpeg failed on {name}')
    print(f'{FORMAT} {name}: {n} frames', flush=True)
    return out


def join(parts):
    os.makedirs(OUT, exist_ok=True)
    listing = os.path.join(BUILD, FORMAT, 'list.txt')
    with open(listing, 'w') as f:
        for p in parts:
            f.write(f"file '{p.replace(os.sep, '/')}'\n")
    final = os.path.join(OUT, f'myspace-{FORMAT}.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listing, '-c', 'copy',
                    '-movflags', '+faststart', final], check=True)
    print('wrote', final, flush=True)


def sheet():
    picks = [('hook', 1.9), ('hook', 4.6), ('intro', 2.0), ('focus', 1.5), ('focus', 4.5), ('apps', 1.2),
             ('apps', 4.2), ('apps', 6.8), ('sites', 4.0), ('guard', 1.5), ('guard', 4.2), ('eyes', 3.5),
             ('time', 2.5), ('privacy', 2.8), ('outro', 3.5)]
    cols = 5 if not P else 5
    tw, th = (W // 4, H // 4)
    rows = (len(picks) + cols - 1) // cols
    out = Image.new('RGB', (cols * tw, rows * th), (0, 0, 0))
    for i, (n, t) in enumerate(picks):
        out.paste(frame(n, t).convert('RGB').resize((tw, th), Image.LANCZOS), ((i % cols) * tw, (i // cols) * th))
    os.makedirs(BUILD, exist_ok=True)
    path = os.path.join(BUILD, f'{FORMAT}-sheet.png')
    out.save(path)
    print('wrote', path)


def still(name, t):
    os.makedirs(BUILD, exist_ok=True)
    path = os.path.join(BUILD, f'{FORMAT}-{name}-{t}.png')
    frame(name, float(t)).convert('RGB').save(path)
    print('wrote', path)


if __name__ == '__main__':
    what = sys.argv[2] if len(sys.argv) > 2 else 'sheet'
    if what == 'sheet':
        sheet()
    elif what == 'still':
        still(sys.argv[3], sys.argv[4])
    elif what == 'all':
        join([render(n) for n in SEGS])
    else:
        render(what)
