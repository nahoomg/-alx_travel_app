#!/usr/bin/env python3
"""Synthesise a film's soundtrack from its own cue list. Needs numpy only.

    python3 -I sound.py score.json out.wav        (film.mjs writes score.json from film.js and calls this)

score: { duration, bpm, root, mode, style, seed, sections, cues, music_gain, sfx_gain }
  style     house | half | pulse | none
  sections  [{ at, drums, bass, chords, lead, muffle }]  levels 0..1, each holds until the next; muffle 1 = underwater
  cues      [[t, name, { gain, pan, pitch }]]            t is the moment of impact (whoosh: peak speed, riser: its END)
"""
import json, sys, wave
import numpy as np

FS = 48000
PI2 = 2 * np.pi
score = json.load(open(sys.argv[1]))
DUR = float(score["duration"])
N = int(FS * DUR)
rng = np.random.default_rng(int(score.get("seed", 7)))
BPM = float(score.get("bpm", 120)); BEAT = 60 / BPM
ROOT = int(score.get("root", 45))
MODE = score.get("mode", "minor")
SCALE = [0, 2, 3, 5, 7, 8, 10] if MODE == "minor" else [0, 2, 4, 5, 7, 9, 11]
PROG = {"minor": [0, 5, 2, 6], "major": [0, 4, 5, 3]}[MODE]

def T(d): return np.arange(max(1, int(FS * d))) / FS
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def deg(d): return ROOT + SCALE[d % 7] + 12 * (d // 7)
def env(x, a, r):
    e = np.minimum(1, x / max(a, 1e-5)); return e * np.minimum(1, np.maximum(0, (x[-1] - x) / max(r, 1e-5)))
def band(y, lo, hi, soft=.35):
    """zero-phase band-pass with soft edges, in the frequency domain"""
    Y = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(len(y), 1 / FS) + 1e-9
    g = 1 / (1 + (lo / f) ** (2 / soft)) if lo else np.ones_like(f)
    if hi: g = g / (1 + (f / hi) ** (2 / soft))
    return np.fft.irfft(Y * (g[:, None] if y.ndim > 1 else g), len(y), axis=0)
def noise(d, lo, hi):
    y = band(rng.normal(size=len(T(d))), lo, hi); return y / (y.std() + 1e-9)
def sweep(f0, f1, x, k): return PI2 * (f1 * x + (f0 - f1) * (1 - np.exp(-k * x)) / k)

class Bus:
    def __init__(s): s.y = np.zeros((N, 2))
    def put(s, t, u, g=1.0, pan=0.0):
        i = int(round(t * FS)); a, b = max(i, 0), min(N, i + len(u))
        if b <= a: return
        u = u[a - i:b - i]
        if u.ndim == 1: u = u[:, None] * np.sqrt([(1 - pan) / 1, (1 + pan) / 1])
        s.y[a:b] += u * g
drums, tone, bassb, sfx, wet = Bus(), Bus(), Bus(), Bus(), Bus()

# ── instruments
def kick():
    x = T(.42); y = np.sin(sweep(190, 47, x, 38)) * np.exp(-7.5 * x) * env(x, .0006, .06); y[:900] += noise(.03, 1800, 9000)[:900] * np.exp(-x[:900] * 260) * .22
    return np.tanh(1.7 * y) * .8
def clap():
    x = T(.26); y = np.zeros_like(x); n = noise(.26, 900, 7000)
    for o in (0, .011, .021): k = int(o * FS); y[k:] += (n[:len(y) - k]) * np.exp(-x[:len(y) - k] * (85 if o < .02 else 21))
    return y * .16 * env(x, .0005, .05)
def snare(): x = T(.3); return (noise(.3, 700, 9000) * np.exp(-17 * x) * .17 + np.sin(sweep(290, 180, x, 40)) * np.exp(-21 * x) * .5) * env(x, .0005, .05)
def hat(open_=False): d = .22 if open_ else .06; x = T(d); return noise(d, 7500, 16000) * np.exp(-x * (16 if open_ else 80)) * .06 * env(x, .0005, .01)
def bass(m, d): x = T(d); p = PI2 * hz(m) * x; return np.tanh(1.5 * (np.sin(p + .5 * np.sin(p) * np.exp(-9 * x)) + .28 * np.sin(2 * p) * np.exp(-5 * x))) * env(x, .006, .05) * .34
def keys(m, d, bright=1.0):
    x = T(d); f = hz(m); y = 0
    for det in (-.0016, .0019): p = PI2 * f * (1 + det) * x; y = y + np.sin(p + bright * 1.3 * np.exp(-9 * x) * np.sin(2 * p)) + .22 * np.sin(3 * p) * np.exp(-7 * x)
    return y * np.exp(-3.6 * x / max(d, .3)) * env(x, .003, .08) * .085
def bell(m, d=1.5): x = T(d); p = PI2 * hz(m) * x; return (np.sin(p + .7 * np.exp(-6 * x) * np.sin(p * 3.01)) + .25 * np.sin(p * 2.0) * np.exp(-3 * x)) * np.exp(-4 * x) * env(x, .0015, .2) * .15
def pad(ms, d):
    x = T(d); L = np.zeros((len(x), 2))
    for m in ms:
        for c, s in ((0, -1), (1, 1)):
            f = hz(m) * (1 + s * .0024); ph = rng.random() * PI2
            for h, a in ((1, 1), (2, .34), (3, .2), (4, .07)): L[:, c] += a * np.sin(PI2 * f * h * x + ph + .3 * np.sin(PI2 * .3 * x + h))
    return L * env(x, min(.35, d / 3), min(.5, d / 3))[:, None] * .03

# ── music
secs = sorted(score.get("sections") or [{"at": 0}], key=lambda s: s["at"])
def lv(t, k, dflt=1.0):
    v = secs[0].get(k, dflt)
    for s in secs:
        if s["at"] <= t + 1e-3: v = s.get(k, dflt)
    return float(v)
kicks = []
style = score.get("style", "house")
if style != "none":
    K, C, SN, H, HO = kick(), clap(), snare(), hat(), hat(True)
    steps = int(DUR / (BEAT / 4)) + 1; sw = .012 if style != "pulse" else 0
    for i in range(steps):
        t = i * BEAT / 4 + (sw if i % 2 else 0); s, bar = i % 16, i // 16; chord = PROG[(i // 16) % 4]; d = lv(t, "drums"); b = lv(t, "bass"); c = lv(t, "chords"); l = lv(t, "lead", .6)
        if style == "house": kk, cc, hh = s % 4 == 0, s in (4, 12), True
        elif style == "half": kk, cc, hh = s in (0, 7, 10), s == 8, True
        else: kk, cc, hh = s == 0 or (s == 10 and bar % 2), False, s % 2 == 0
        if kk and d > 0: drums.put(t, K, d); kicks.append((t, d))
        if cc and d > .3: drums.put(t, C if style == "house" else SN, d * .95)
        if hh and d > .2: drums.put(t, HO if style == "house" and s % 4 == 2 else H, d * (.95 if s % 4 == 2 else .5 + .25 * rng.random()), .3 * (-1) ** i)
        root = deg(chord) - 12 * (deg(chord) > ROOT + 7)
        if b > 0:
            pat = {"house": {2: 0, 3: 12, 6: 0, 10: 0, 11: 7, 14: 12}, "half": {0: 0, 7: 0, 10: 12}, "pulse": {k: 0 for k in range(0, 16, 2)}}[style]
            if s in pat: bassb.put(t, bass(root - 12 + pat[s], BEAT * (.42 if style != "half" else .8)), b)
        if c > 0:
            notes = [deg(chord + k) + 12 for k in (0, 2, 4, 6)]
            if s == 0: tone.put(t, pad(notes, BEAT * 4.3), c)
            hits = {"house": (0, 3, 6, 10), "half": (0, 6), "pulse": ()}[style]
            if s in hits:
                for k, n in enumerate(notes): tone.put(t + .004 * k, keys(n, BEAT * (.9 if s == 0 else .45)), c * (1 if s == 0 else .7), .35 * (-1) ** k)
        if l > 0 and (style == "pulse" or s in (0, 3, 6, 8, 11, 14)):
            n = deg(chord + [0, 2, 4, 7, 4, 2, 6, 4][(i // (1 if style == "pulse" else 2) + bar * 3) % 8]) + 24
            u = keys(n, .32, 1.6); tone.put(t, u, l * (.55 if style == "pulse" else .8), .45 * np.sin(i)); wet.put(t + BEAT * .75, u, l * .22, -.4 * np.sin(i))

# ── sound effects: every one is centred on the moment it is cued for
def whoosh(d=.62, lo=280, hi=3800, peak=.6):
    x = T(d); u = x / d; e = np.exp(-((u - peak) / .2) ** 2) * env(x, .05, .08); out = np.zeros((len(x), 2))
    for c in (0, 1): a, b = noise(d, lo, lo * 3), noise(d, lo * 3, hi * 2); m = np.clip(u / peak, 0, 1) ** 2; q = u * .7 + .15; out[:, c] = (a * (1 - .6 * m) + b * m * .7) * e * np.sqrt(q if c else 1 - q)
    return out * .165, d * peak
def fx(name, pitch=0):
    r = 2 ** (pitch / 12)
    if name == "whoosh": return whoosh()
    if name == "swipe": return whoosh(.3, 900, 6000, .5)
    if name == "bigwhoosh": return whoosh(1.1, 140, 3000, .62)
    if name == "suck": x = T(.7); y = noise(.7, 300, 5000) * (x / .7) ** 3 * .2 + np.sin(sweep(90, 520, x, 2.2)) * (x / .7) ** 2 * .22; return y * env(x, .02, .006), .7
    if name == "riser": d = 1.6; x = T(d); u = x / d; return (noise(d, 900, 9000) * u ** 2.4 * .13 + np.sin(PI2 * (160 * x + 420 * x ** 2 / d)) * u ** 2 * .07) * env(x, .05, .008), d
    if name in ("hit", "slam"): x = T(.6); return np.tanh(2 * np.sin(sweep(210 * r, 41 * r, x, 26)) * np.exp(-6 * x)) * .62 + noise(.6, 300, 7000) * np.exp(-30 * x) * .13 * env(x, .0004, .05), 0
    if name == "boom": x = T(1.7); return (np.tanh(1.8 * np.sin(sweep(120, 33, x, 9)) * np.exp(-2.2 * x)) * .7 + noise(1.7, 60, 900) * np.exp(-4 * x) * .09) * env(x, .001, .4), 0
    if name == "click": x = T(.09); y = noise(.09, 1500, 9000) * (np.exp(-x * 520) * .3) + np.sin(PI2 * 1750 * r * x) * np.exp(-x * 190) * .22; k = int(.052 * FS); y[k:] += noise(.09, 2000, 9000)[:len(y) - k] * np.exp(-x[:len(y) - k] * 600) * .15; return y, 0
    if name == "tap": x = T(.12); return np.sin(sweep(620 * r, 240 * r, x, 60)) * np.exp(-x * 48) * .4 * env(x, .0008, .02), 0
    if name == "switch": x = T(.2); y = np.sin(sweep(900, 300, x, 90)) * np.exp(-x * 70) * .3 + noise(.2, 1200, 8000) * np.exp(-x * 300) * .25; k = int(.075 * FS); y[k:] += np.sin(sweep(1500, 620, x[:len(y) - k], 80)) * np.exp(-x[:len(y) - k] * 60) * .4; return y * env(x, .0004, .03), .075
    if name == "pop": x = T(.13); return np.sin(sweep(260 * r, 880 * r, x, 45)) * np.exp(-x * 38) * .34 * env(x, .001, .02), 0
    if name == "tick": x = T(.04); return (np.sin(PI2 * 2300 * r * x) * .13 + noise(.04, 3000, 11000) * .05) * np.exp(-x * 170), 0
    if name == "type": x = T(.05); return noise(.05, 1400 + 900 * rng.random(), 6500) * np.exp(-x * 210) * .11, 0
    if name == "buzz": x = T(.24); return np.sign(np.sin(PI2 * 152 * r * x)) * (np.sin(PI2 * 21 * x) > -.3) * .11 * env(x, .004, .03), 0
    if name == "ding": return bell(ROOT + 36 + pitch, 1.7) * 1.5, 0
    if name == "ping": x = T(.5); return sum(np.sin(PI2 * f * r * x) * np.exp(-x * 13) * a for f, a in ((1318, .16), (1976, .1))) * env(x, .001, .05), 0
    if name == "success":
        y = np.zeros(int(FS * 2.1))
        for k, n in enumerate((0, 4 if MODE == "major" else 3, 7, 12)): b = bell(ROOT + 36 + n + pitch, 1.6); i = int(k * .075 * FS); y[i:i + len(b)] += b * 1.1
        return y, 0
    if name == "shimmer":
        y = np.zeros(int(FS * 2.2))
        for k in range(9): b = bell(deg(k * 2 % 9) + 48, 1.1); i = int(k * .06 * FS); y[i:i + len(b)] += b * .5
        return y, 0
    if name == "glitch": x = T(.2); q = np.floor(x * 42); return np.sign(np.sin(PI2 * (200 + 900 * ((q * 7) % 5)) * x)) * ((q * 3) % 4 > 1) * .1 * env(x, .001, .01), 0
    sys.exit(f"Unknown sound '{name}'. Use: whoosh swipe bigwhoosh suck riser hit boom click tap switch pop tick type buzz ding ping success shimmer glitch")
hits = []
for cue in score.get("cues", []):
    t, name, o = cue[0], cue[1], (cue[2] if len(cue) > 2 else {})
    u, lead = fx(name, o.get("pitch", 0)); g = o.get("gain", 1); sfx.put(t - lead, u, g, o.get("pan", 0))
    if name in ("ding", "success", "shimmer", "ping", "hit", "boom", "pop"): wet.put(t - lead, u, g * .3, o.get("pan", 0))
    if name in ("hit", "boom", "slam"): hits.append((t, .8 * g))

# ── mix: pump under kicks, duck under hits, muffle by section, one shared room
tt = np.arange(N) / FS
def duck(ev, depth, rel):
    g = np.ones(N)
    for t, a in ev:
        i = max(0, int(t * FS)); x = tt[:max(0, min(N - i, int(rel * 5 * FS)))]; g[i:i + len(x)] = np.minimum(g[i:i + len(x)], 1 - min(1, depth * a) * np.exp(-x / rel))
    return g[:, None]
pump = duck(kicks, .55, .09); music = drums.y * .8 + bassb.y * pump * .9 + tone.y * pump * 1.15
if any(s.get("muffle") for s in secs):
    pts = [(0, lv(0, "muffle", 0))]
    for s in secs[1:] if secs[0]["at"] == 0 else secs: pts += [(s["at"] - .03, pts[-1][1]), (s["at"] + .05, float(s.get("muffle", 0)))]
    m = np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])[:, None]; music = music * (1 - m) + band(music, 0, 340) * m * .9
music *= duck(hits, .45, .16) * float(score.get("music_gain", 1))
ir_t = T(1.5); ir = np.stack([band(rng.normal(size=len(ir_t)), 350, 6500) * np.exp(-ir_t * 4.2) for _ in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
voice = None
if score.get("voice_wav"):
    with wave.open(score["voice_wav"]) as w: v = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768
    i = int(float(score.get("voice_at", 0)) * FS); voice = np.zeros(N); v = v[:max(0, N - i)]; voice[i:i + len(v)] = v
    voice = band(voice, 75, 0); loud = np.sqrt(np.mean(voice[np.abs(voice) > .02] ** 2)) if (np.abs(voice) > .02).any() else 1; voice = np.tanh(voice * .17 / loud * float(score.get("voice_gain", 1)) * 1.1)
    # the music and effects step back while someone speaks, and return in the gaps
    k = int(.12 * FS); c = np.cumsum(np.concatenate([[0], voice ** 2])); lo = np.clip(np.arange(N) - k, 0, N); hi = np.clip(np.arange(N) + k, 0, N); e = np.sqrt(np.maximum(0, (c[hi] - c[lo]) / (hi - lo)))
    talk = np.clip(e / .06, 0, 1)[:, None]; music *= 1 - .62 * talk; sfx.y *= 1 - .35 * talk
send = wet.y + tone.y * .16 + sfx.y * .05; L = N + len(ir)
rev = np.stack([np.fft.irfft(np.fft.rfft(send[:, c], L) * np.fft.rfft(ir[:, c], L), L)[:N] for c in (0, 1)], 1)
y = music * .8 + sfx.y * 1.05 * float(score.get("sfx_gain", 1)) + rev * .55
if voice is not None: y = y * .8 + voice[:, None] * 1.5
y = band(y, 28, 0); fade = np.minimum(1, np.minimum(tt / .004, (DUR - tt) / .35))[:, None]; y = np.tanh(1.15 * y * fade)
y = y / (np.abs(y).max() + 1e-9) * .92
with wave.open(sys.argv[2], "wb") as w: w.setparams((2, 2, FS, 0, "NONE", "")); w.writeframes((y * 32767).astype("<i2").tobytes())
