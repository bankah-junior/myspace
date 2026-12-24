# The promo's soundtrack, synthesised here (no samples, nothing licensed): a calm synth bed that starts
# when the screen goes quiet, and soft effects on the on-screen cues. Cue times come from render.py.
#
#   python sound.py            -> build/soundtrack.wav, then both videos with sound in out/
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

sys.argv = [sys.argv[0], 'landscape']  # render.py reads the format; timings are the same for both
import render  # noqa: E402

SR = 48_000
SEG_AT = {n: render.offset(n) for n in render.SEGS}
TOTAL = sum(d for _, d in render.SEGS.values())
N = int(TOTAL * SR)
rng = np.random.default_rng(7)

music = np.zeros((N, 2))
fx = np.zeros((N, 2))


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def at(name, t):
    return SEG_AT[name] + t


def add(buf, start, sig, pan=0.0, gain=1.0):
    """Add a mono or stereo signal at `start` seconds; pan -1 (left) to 1 (right)."""
    i = int(start * SR)
    if i >= N:
        return
    if sig.ndim == 1:
        left, right = np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)
        sig = np.stack([sig * left, sig * right], axis=1)
    sig = sig[: N - i] * gain
    buf[i : i + len(sig)] += sig


def lowpass(x, hz, order=2):
    b, a = butter(order, hz / (SR / 2))
    return lfilter(b, a, x, axis=0)


def bandpass(x, lo, hi, order=2):
    b, a = butter(order, [lo / (SR / 2), hi / (SR / 2)], btype='band')
    return lfilter(b, a, x, axis=0)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def env_adsr(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    if a:
        e[:a] = np.linspace(0, 1, a) ** 2
    if r:
        e[-r:] *= np.linspace(1, 0, r) ** 2
    return e


# ---------- Instruments ----------

def pad(freqs, dur, attack=1.2, release=1.6):
    t = tt(dur)
    out = np.zeros((len(t), 2))
    for f in freqs:
        for ch, det in ((0, -0.18), (1, 0.18)):  # detuned a little left and right: wide and soft
            ph = 2 * np.pi * (f + det) * t + rng.uniform(0, 6.28)
            wave = np.sin(ph) + 0.30 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph) + 0.05 * np.sin(4 * ph)
            out[:, ch] += wave
    out *= env_adsr(len(t), attack, release)[:, None]
    out *= (1 + 0.06 * np.sin(2 * np.pi * 0.23 * t))[:, None]
    return lowpass(out, 2200) / max(1, len(freqs))


def pluck(f, dur=0.9):
    t = tt(dur)
    e = np.exp(-t * 5.5) * env_adsr(len(t), 0.004, 0.05)
    return lowpass((np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * e, 3500)


def bass(f, dur):
    t = tt(dur)
    return np.sin(2 * np.pi * f * t) * env_adsr(len(t), 0.25, 0.6)


def bell(f, dur=1.4, bright=1.0):
    t = tt(dur)
    s = np.zeros(len(t))
    for ratio, amp, decay in ((1, 1.0, 3.0), (2.0, 0.45 * bright, 5.0), (3.01, 0.22 * bright, 8.0),
                              (4.17, 0.10 * bright, 12.0)):
        s += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * decay)
    return s * env_adsr(len(t), 0.003, 0.05)


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def whoosh(dur, lo=300, hi=5000, peak=0.6):
    """Filtered noise that swells and falls away, panned across."""
    n = noise(dur)
    s = bandpass(n, lo, hi)
    e = np.sin(np.linspace(0, np.pi, len(s))) ** 2 * peak
    s = s * e
    pan = np.linspace(-0.6, 0.6, len(s))
    return np.stack([s * np.sqrt((1 - pan) / 2), s * np.sqrt((1 + pan) / 2)], axis=1)


def click():
    t = tt(0.06)
    return (np.sin(2 * np.pi * 1600 * t) * np.exp(-t * 90) * 0.6
            + bandpass(noise(0.06), 2000, 8000) * np.exp(-t * 160) * 0.5)


def key_tick():
    t = tt(0.035)
    return bandpass(noise(0.035), 1500, 6000) * np.exp(-t * 180) * rng.uniform(0.5, 0.9)


def thud():
    t = tt(0.35)
    f = 110 * np.exp(-t * 6) + 55
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def pop(f0=520, f1=880):
    t = tt(0.12)
    f = np.linspace(f0, f1, len(t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)


def shimmer(dur, base=1760, count=14):
    out = np.zeros(int(dur * SR) + SR)
    for i in range(count):
        f = base * 2 ** (rng.choice([0, 2, 4, 7, 9, 12]) / 12)
        s = bell(f, 0.9, 0.4) * rng.uniform(0.15, 0.35)
        j = int(rng.uniform(0, dur) * SR)
        out[j : j + len(s)] += s[: len(out) - j]
    return out


# ---------- Music ----------
# D major, calm: Dmaj7, Bm9, Gmaj7, A6sus. Three seconds a chord, from the moment the screen goes
# quiet (3 s into the hook). Before that only a low, uneasy drone under the notifications.
CHORDS = [
    (38, [50, 57, 61, 66, 69]),  # Dmaj7
    (35, [47, 54, 57, 62, 73]),  # Bm9
    (31, [43, 50, 54, 59, 66]),  # Gmaj7
    (33, [45, 52, 57, 61, 64]),  # A6sus
]
START = at('hook', 3.0)
END_CHORD = at('outro', 0.0)
BAR = 3.0

# The drone, under the noise.
t = tt(START + 0.8)
drone = (np.sin(2 * np.pi * 73.4 * t) + 0.6 * np.sin(2 * np.pi * 77.8 * t)) * env_adsr(len(t), 0.4, 0.9)
add(music, 0, lowpass(drone, 400), gain=0.16)

k = 0
c = START
while c < END_CHORD - 0.01:
    root, notes = CHORDS[k % 4]
    dur = min(BAR, END_CHORD - c)
    add(music, c, pad([midi(n) for n in notes], dur + 1.4, attack=0.9 if k else 1.6), gain=0.32)
    add(music, c, bass(midi(root), dur + 0.4), gain=0.20)
    # Plucked arpeggio from the intro on; busier once the features start.
    if c >= at('intro', 0.0) - 0.01:
        step = 0.375 if c >= at('focus', 0.0) else 0.75
        tones = [n + 12 for n in notes[1:]] + [notes[2] + 24]
        j = 0
        s = c
        while s < c + dur - 0.01:
            pan = -0.35 if j % 2 else 0.35
            add(music, s, pluck(midi(tones[j % len(tones)])), pan=pan, gain=0.10)
            s += step
            j += 1
    # A soft pulse and shaker under the features, out for the quieter privacy moment.
    if at('focus', 0.0) <= c < at('privacy', 0.0):
        for b in range(4):
            bt = c + b * 0.75
            if bt < c + dur:
                if b % 2 == 0:
                    add(music, bt, thud(), gain=0.22)
                add(music, bt + 0.375, bandpass(noise(0.05), 6000, 12000) * np.exp(-tt(0.05) * 70), pan=0.2,
                    gain=0.05)
    c += BAR
    k += 1

# The end: one long Dmaj9 that rings out.
end_len = TOTAL - END_CHORD + 0.2
add(music, END_CHORD, pad([midi(n) for n in (50, 57, 61, 64, 66, 69, 76)], end_len, attack=0.6, release=3.0),
    gain=0.36)
add(music, END_CHORD, bass(midi(38), end_len), gain=0.2)
for i, n in enumerate((62, 66, 69, 73, 76)):
    add(music, END_CHORD + 0.7 + i * 0.22, pluck(midi(n + 12), 2.0), pan=-0.4 + i * 0.2, gain=0.12)

# ---------- Effects, on the picture's cues ----------
# Hook: a notification ping as each toast pops in, a little higher each time; then the blur whoosh.
for i in range(8):
    f = midi([76, 79, 83, 78, 81, 84, 80, 86][i])
    add(fx, at('hook', 0.35 + i * 0.26), bell(f, 0.6), pan=[-0.6, 0.6, -0.2, 0.5, -0.5, 0.7, 0.1, -0.7][i],
        gain=0.20)
add(fx, at('hook', 2.6), whoosh(1.3, 200, 3000, 0.9), gain=0.35)
add(fx, at('hook', 3.25), shimmer(0.8, 1760, 8), gain=0.5)
# Intro: the logo arrives.
add(fx, at('intro', 0.1), bell(midi(74), 2.2, 0.6), gain=0.22)
add(fx, at('intro', 0.12), bell(midi(81), 2.0, 0.4), pan=0.3, gain=0.14)
# Section changes: a faint air whoosh.
for name in ('focus', 'apps', 'sites', 'guard', 'eyes', 'time', 'privacy', 'outro'):
    add(fx, at(name, -0.25), whoosh(0.7, 800, 6000, 0.5), gain=0.10)
# Focus blur: the click, then the blur moves.
add(fx, at('focus', 2.95), click(), gain=0.5)
add(fx, at('focus', 3.0), whoosh(0.6, 400, 4000, 0.6), gain=0.16)
# App blocking: the notice.
add(fx, at('apps', 3.3), bell(midi(69), 0.9, 0.5), pan=0.4, gain=0.22)
add(fx, at('apps', 3.42), bell(midi(74), 1.1, 0.5), pan=0.4, gain=0.18)
# Website blocking: typing youtube.com, then it can't connect.
for i in range(11):
    add(fx, at('sites', 1.8 + i * 0.8 / 11 + rng.uniform(-0.01, 0.01)), key_tick(), pan=-0.3, gain=0.35)
add(fx, at('sites', 2.75), click(), pan=-0.3, gain=0.25)
add(fx, at('sites', 3.1), thud(), gain=0.35)
add(fx, at('sites', 3.12), bell(midi(62), 0.7, 0.2), gain=0.12)
# Onlooker guard: someone appears, the dot turns amber, the screens hide.
add(fx, at('guard', 1.8), whoosh(0.8, 150, 1200, 0.5), pan=0.5, gain=0.18)
add(fx, at('guard', 2.5), bell(midi(78), 0.5), pan=0.5, gain=0.18)
add(fx, at('guard', 2.68), bell(midi(74), 0.7), pan=0.5, gain=0.18)
add(fx, at('guard', 2.85), whoosh(0.6, 300, 6000, 0.7), gain=0.25)
add(fx, at('guard', 3.15), pop(440, 660), gain=0.18)
# Eye breaks: three soft chimes for 20 · 6 m · 20.
for i, n in enumerate((74, 78, 81)):
    add(fx, at('eyes', 1.6 + i * 0.35), bell(midi(n), 1.6, 0.5), pan=-0.4 + i * 0.4, gain=0.16)
# Time tracking: the light sweep.
add(fx, at('time', 1.0), shimmer(1.2, 2093, 12), gain=0.35)
# Privacy: the lock, then each chip.
add(fx, at('privacy', 0.2), bell(midi(62), 1.6, 0.3), gain=0.2)
for i in range(3):
    add(fx, at('privacy', 1.0 + i * 0.2), pop(500 + i * 90, 820 + i * 120), pan=-0.4 + i * 0.4, gain=0.14)
# Outro: a soft rise into the logo, and the address.
add(fx, at('outro', -1.0), whoosh(1.2, 300, 8000, 0.4), gain=0.14)
add(fx, at('outro', 1.5), bell(midi(86), 1.8, 0.5), gain=0.12)

# ---------- Mix ----------
mix = music * 0.55 + fx
fade_in = int(0.05 * SR)
mix[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
fade_out = int(2.5 * SR)
mix[-fade_out:] *= (np.linspace(1, 0, fade_out) ** 1.5)[:, None]
mix = lowpass(mix, 15000, 1)
peak = np.max(np.abs(mix))
mix = mix / peak * 0.89  # about -1 dBFS

os.makedirs(render.BUILD, exist_ok=True)
wav = os.path.join(render.BUILD, 'soundtrack.wav')
wavfile.write(wav, SR, (mix * 32767).astype(np.int16))
print('wrote', wav, f'{TOTAL:.1f}s')

# Level it for streaming (about -16 LUFS) and put it on both videos. The silent cuts stay as *-silent.mp4.
for fmt in ('landscape', 'portrait'):
    video = os.path.join(render.OUT, f'myspace-{fmt}.mp4')
    silent = os.path.join(render.OUT, f'myspace-{fmt}-silent.mp4')
    # A fresh render (no audio track) replaces the kept silent cut; a video that already has sound doesn't.
    has_audio = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index',
                                '-of', 'csv=p=0', video], capture_output=True, text=True).stdout.strip()
    if not os.path.exists(silent) or not has_audio:
        os.replace(video, silent)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-filter:a',
                    'loudnorm=I=-16:TP=-1.5:LRA=11', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac',
                    '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', video], check=True)
    print('wrote', video)
