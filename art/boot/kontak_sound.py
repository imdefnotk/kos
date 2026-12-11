"""K.OS startup video v6 "Kontak": sound.

All synthesized here from scratch (numpy + scipy), nothing sampled:
a power relay closes, a quiet hum (tuned to D) comes up, the power light
ticks and charges, a latch on every cut with noise-only light sweeps that
follow the light on screen (no pitched beeps), a riser into the reveal, then
the K.OS motif: A when the dot flares, D when the K powers on, over a warm
D major chord (the key of the K.OS Home music) and a deep hit. Every layer
fades out on its own; the tail is reverb, never a cut.

Writes a 48 kHz, 24 bit stereo WAV at -16 LUFS integrated, true peak at most
-1.5 dBTP (measured here with ITU-R BS.1770, check with ffmpeg ebur128).
Timing: kontak_timeline.py (shared with the picture).
Usage: python kontak_sound.py [out.wav] [variant]   (default audio/kos-startup-sound.wav, kontak)
Variants (same picture and timing, for the owner to pick by ear): kontak (main),
sakin (calm: softer hits, more chord, for late nights), derin (deep: heavier hits, longer hall).
"""
import os
import sys
import wave

import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, istft, resample_poly, sosfilt, stft

from kontak_timeline import DUR, GLINT, T

SR = 48000
N = int(round(DUR * SR))
HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(20261211)

TARGET_LUFS = -16.0
TARGET_TP = -1.5

# mix variations: gains relative to the main mix "kontak"
VARIANTS = {
    "kontak": {},
    "sakin": dict(hit=0.45, whoomp=0.4, sub=0.5, riser=0.65, latch=0.6, pad_pre=0.25, hall=1.25),
    "derin": dict(hit=1.35, whoomp=1.5, sub=1.6, riser=1.3, latch=1.2, hall_len=4.2),
}


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def secs(x):
    return int(round(x * SR))


def lp(x, fc, order=2):
    return sosfilt(butter(order, fc, "low", fs=SR, output="sos"), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)


def attack_decay(n, attack, decay):
    """Raised cosine attack (no click), then exponential decay."""
    t = np.arange(n) / SR
    env = np.exp(-np.maximum(t - attack, 0) / decay)
    a = secs(attack)
    if a > 1:
        env[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    return env


def tail(x, seconds=0.03):
    """Cosine fade over the last `seconds`, so nothing ever stops abruptly."""
    k = min(len(x), secs(seconds))
    if k > 1:
        x = x.copy()
        x[-k:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k))
    return x


def pan2(x, pan):
    """Mono -> stereo, constant power. pan: -1 left .. 1 right (scalar or per sample)."""
    a = (np.asarray(pan) + 1) * np.pi / 4
    return np.vstack([x * np.cos(a), x * np.sin(a)])


def place(bus, t0, sig):
    """Adds a stereo signal into the bus at t0 seconds (cut at the end of the bus)."""
    s = secs(t0)
    n = min(sig.shape[1], N - s)
    if n > 0:
        bus[:, s:s + n] += sig[:, :n]


def shaped_noise(dur, centre, width_oct, level, seed=None):
    """Noise whose spectrum is a band around centre(t) Hz, loudness level(t). Noise only: never a pitch."""
    g = np.random.default_rng(seed)
    n = secs(dur)
    x = g.standard_normal(n + 2048)
    f, tt, z = stft(x, SR, nperseg=1024, noverlap=768)
    fc = np.maximum(np.array([centre(v) for v in tt]), 20.0)
    lv = np.array([level(v) for v in tt])
    with np.errstate(divide="ignore"):
        oct_ = np.log2(np.maximum(f[:, None], 1.0) / fc[None, :])
    z *= np.exp(-0.5 * (oct_ / width_oct) ** 2) * lv[None, :]
    _, y = istft(z, SR, nperseg=1024, noverlap=768)
    y = y[:n]
    return y / (np.sqrt(np.mean(y ** 2)) + 1e-12) * 0.1 if np.any(y) else y


def make_ir(seconds, bright_hz, predelay, seed):
    """Stereo reverb impulse: decorrelated noise, highs dying twice as fast as lows."""
    g = np.random.default_rng(seed)
    n = secs(seconds)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    for c in range(2):
        x = g.standard_normal(n)
        low = lp(x, 1400)
        ir[c] = low * np.exp(-6.9 * t / seconds) + (x - low) * np.exp(-6.9 * t / (seconds * 0.45))
        ir[c] = lp(ir[c], bright_hz)
        ir[c, :secs(predelay)] = 0
        ir[c, -secs(0.05):] *= np.linspace(1, 0, secs(0.05))
    return ir / np.sqrt(np.sum(ir ** 2, axis=1, keepdims=True))


def reverb(x, ir, wet):
    return np.vstack([fftconvolve(x[c], ir[c])[:N] for c in range(2)]) * wet


# ---------- the sounds ----------
def click(bright=1.0, body=(1250, 2380, 3710), seed=0):
    """A mechanical contact: a tiny noise burst ringing a few metal resonances."""
    g = np.random.default_rng(seed)
    n = secs(0.06)
    t = np.arange(n) / SR
    burst = g.standard_normal(n) * np.exp(-t / 0.0004)
    out = hp(burst, 1500) * 0.6 * bright
    for i, f in enumerate(body):
        out += 0.18 / (i + 1) * np.sin(2 * np.pi * f * t + g.uniform(0, 6.28)) * np.exp(-t / (0.009 / (1 + 0.4 * i)))
    out[:secs(0.0003)] *= np.linspace(0, 1, secs(0.0003))
    return tail(out, 0.01)


def thump(f0, f1, glide, decay, level=1.0):
    """A low felt thump: sine sliding f0 -> f1, with its octave for small speakers."""
    n = secs(decay * 6)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / glide)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = (np.sin(ph) + 0.3 * np.sin(2 * ph)) * attack_decay(n, 0.003, decay)
    return tail(x * level, 0.05)


def bell(midi, decay=1.8, level=1.0):
    """The K.OS motif voice: a warm FM bell (bright attack mellowing out), plus a soft
    sine an octave down for body. Nothing above about 5 kHz."""
    f = hz(midi)
    n = secs(decay * 4.5)
    t = np.arange(n) / SR
    index = 0.35 + 1.8 * np.exp(-t / 0.30)
    x = np.sin(2 * np.pi * f * t + index * np.sin(2 * np.pi * f * t))
    x += 0.10 * np.sin(2 * np.pi * f * 3.0 * t) * np.exp(-t / 0.25)          # a little glass at the start
    x = x * attack_decay(n, 0.005, decay)
    x += 0.35 * np.sin(np.pi * f * t) * attack_decay(n, 0.012, decay * 0.8)  # octave below
    return tail(lp(x, 5000) * level, 0.2)


def pad_chord(notes, start, end, release, swell):
    """Warm additive pad: three detuned voices per note, a soft low-pass that opens with swell(t)."""
    n = secs(end - start + release)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    tt = start + t
    fc = np.array([swell(v) for v in tt[::480]])
    fc = np.interp(t, t[::480], fc)
    amp = np.clip((tt - start) / 0.5, 0, 1) ** 2   # 0.5 s swell in
    rel = np.clip((tt - end) / release, 0, 1)
    amp *= np.cos(rel * np.pi / 2) ** 2
    for midi in notes:
        f0 = hz(midi)
        g = 0.55 if midi < 45 else 1.0
        for cents, side in ((-6, -0.6), (0, 0.0), (6, 0.6)):
            f = f0 * 2 ** (cents / 1200)
            ph0 = rng.uniform(0, 2 * np.pi)
            voice = np.zeros(n)
            for k, a in enumerate((1.0, 0.5, 0.28, 0.16, 0.09, 0.05), start=1):
                if f * k > 4500:
                    break
                resp = 1 / (1 + (f * k / fc) ** 4)        # low-pass, per harmonic
                voice += a * resp * np.sin(2 * np.pi * f * k * t + k * ph0)
            out += pan2(voice * g, side) / len(notes)
    return out * amp


def render(variant="kontak"):
    V = dict(hit=1.0, whoomp=1.0, sub=1.0, riser=1.0, latch=1.0, pad_pre=0.10, hall=1.0, hall_len=3.2)
    V.update(VARIANTS[variant])
    dry = np.zeros((2, N))
    room = np.zeros((2, N))     # short room: clicks and latches
    hall = np.zeros((2, N))     # long hall: bells, pad, sweeps
    t = np.arange(N) / SR

    # 1. power relay closes (two contacts, a bounce) and the floor thumps
    c = T["contact"]
    k = click(1.0, seed=1)
    place(dry, c, pan2(k * 0.55, 0.0))
    place(dry, c + 0.011, pan2(click(0.5, (1310, 2470, 3800), seed=2) * 0.25, 0.05))
    place(room, c, pan2(k * 0.5, 0.0))
    place(hall, c, pan2(k * 0.12, 0.0))                                          # a big dark space around it
    place(dry, c, pan2(thump(70, 42, 0.04, 0.09, 0.6 * V["latch"]), 0.0))

    # 2. the machine hum, tuned to D (D1 and its harmonics), slowly breathing.
    # It energizes with the relay: a short inrush swell that settles, so there is never a silent gap.
    hum = np.zeros(N)
    for kk, a in ((1, 0.6), (2, 1.0), (3, 0.55), (4, 0.42), (5, 0.20), (6, 0.16), (8, 0.06), (10, 0.03)):
        hum += a * np.sin(2 * np.pi * hz(26) * kk * t + rng.uniform(0, 6.28))
    hum *= 1 + 0.12 * np.sin(2 * np.pi * 0.37 * t)
    dt = np.maximum(t - c, 0)
    hum_env = (1 - np.exp(-dt / 0.04)) * (1 + 0.7 * np.exp(-dt / 0.30))
    hum_env *= 1 + 0.6 * np.clip((t - T["shot1"]) / 2.0, 0, 1)                  # a little more under the shots
    hum_env *= 1 - np.clip((t - T["power"]) / 2.6, 0, 1) ** 0.7                  # dissolves into the chord
    dry += pan2(lp(hum, 900) * hum_env * 0.034, 0.0)

    # 3. the power light: one tick when it blinks, a faint charge while it glows
    place(dry, T["blink"], pan2(hp(click(0.6, (2900, 4100), seed=3), 2000) * 0.18, 0.25))
    cd = T["shot1"] - T["blink"]
    charge = shaped_noise(cd + 0.4, lambda v: 220 + 480 * (v / cd) ** 2, 0.9,
                          lambda v: min(1.0, v / cd) * (1 - max(0.0, v - cd) / 0.4) if v < cd + 0.4 else 0.0, seed=4)
    place(dry, T["blink"], pan2(charge * 0.40, 0.15))

    # 4. every cut: a latch seating; every macro shot: a noise sweep following the light
    sweeps = (("shot1", "shot2", (500, 2100), (-0.15, 0.15)),
              ("shot2", "shot3", (1900, 650), (0.6, -0.6)),
              ("shot3", "reveal", (700, 1700), (-0.5, 0.55)))
    for i, (a, b, (f0, f1), (p0, p1)) in enumerate(sweeps):
        s0, s1 = T[a], T[b]
        place(dry, s0, pan2(click(0.8, (980 * (1 + 0.07 * i), 1870, 2950), seed=10 + i) * 0.30, p0 * 0.5))
        place(dry, s0 + 0.017, pan2(click(0.5, (1150, 2210), seed=20 + i) * 0.16, p0 * 0.5))
        place(room, s0, pan2(click(0.8, seed=10 + i) * 0.25, 0.0))
        place(dry, s0, pan2(thump(105, 62, 0.03, 0.07, 0.35 * V["latch"]), 0.0))
        d = s1 - s0 + 0.25
        u = lambda v, d=d: min(1.0, max(0.0, v / (d - 0.25)))
        sweep = shaped_noise(d, lambda v, f0=f0, f1=f1: f0 * (f1 / f0) ** u(v), 0.55,
                             lambda v: np.sin(np.pi * u(v)) ** 1.5 * (1 if v < d - 0.25 else max(0.0, 1 - (v - d + 0.25) / 0.25)),
                             seed=30 + i)
        pan = p0 + (p1 - p0) * np.clip(np.arange(len(sweep)) / SR / (d - 0.25), 0, 1)
        place(dry, s0, pan2(sweep * 0.40, pan))
        place(hall, s0, pan2(sweep * 0.22, pan))
        # the glint: a short soft "shh" of light (high noise, low-passed so it stays silky)
        g = GLINT[a]
        sh = shaped_noise(0.35, lambda v: 4200.0, 0.35, lambda v: np.exp(-v / 0.07) * min(1.0, v / 0.012), seed=40 + i)
        place(dry, g - 0.01, pan2(lp(sh, 7500) * 0.13, (p0 + p1) / 2))
        place(hall, g - 0.01, pan2(lp(sh, 7500) * 0.12, (p0 + p1) / 2))

    # 5. the reveal: a deep air sweep left to right as the K turns, and a riser into the flare
    r0 = T["reveal"]
    air = shaped_noise(1.6, lambda v: 180 + 420 * min(1.0, v / 0.9), 0.8,
                       lambda v: min(1.0, v / 0.25) * max(0.0, 1 - max(0.0, v - 0.45) / 1.0), seed=50)
    place(dry, r0, pan2(air * 0.32, np.linspace(-0.5, 0.6, len(air))))
    place(hall, r0, pan2(air * 0.20, np.linspace(-0.5, 0.6, len(air))))
    place(dry, r0, pan2(thump(80, 46, 0.05, 0.16, 0.45 * V["latch"]), 0.0))
    rise_d = T["dot"] - T["shot3"]
    riser = shaped_noise(rise_d + 0.05, lambda v: 300 * (4200 / 300) ** min(1.0, v / rise_d), 0.7,
                         lambda v: (min(1.0, v / rise_d) ** 2.2) * (1 if v < rise_d else max(0.0, 1 - (v - rise_d) / 0.05)),
                         seed=51)
    place(dry, T["shot3"], pan2(riser * 0.22 * V["riser"], 0.0))
    place(hall, T["shot3"], pan2(riser * 0.10 * V["riser"], 0.0))
    # the sub swells under the riser: D1, felt more than heard
    sub_env = np.clip((t - T["shot3"]) / (T["dot"] - T["shot3"]), 0, 1) ** 2 * np.exp(-np.maximum(t - T["dot"], 0) / 0.25)
    dry += pan2(np.tanh(1.6 * np.sin(2 * np.pi * hz(26) * t)) * sub_env * 0.10 * V["sub"], 0.0)

    # 6. the motif: A as the dot flares, D as the K powers on
    a_t, d_t = T["dot"], T["power"]
    place(dry, a_t, pan2(bell(69, 1.7, 0.34), 0.18))
    place(hall, a_t, pan2(bell(69, 1.7, 0.30), 0.18))
    sp = shaped_noise(0.12, lambda v: 2600.0, 0.6, lambda v: np.exp(-v / 0.02), seed=60)
    place(dry, a_t, pan2(sp * 0.12, 0.2))
    place(dry, a_t, pan2(thump(110, 55, 0.02, 0.12, 0.45 * V["hit"]), 0.0))
    place(dry, d_t, pan2(bell(74, 2.2, 0.40), -0.05))
    place(hall, d_t, pan2(bell(74, 2.2, 0.38), -0.05))
    place(dry, d_t, pan2(bell(62, 2.4, 0.16), 0.0))
    place(dry, d_t, pan2(thump(hz(38), hz(26), 0.12, 0.55, V["hit"]), 0.0))         # D2 sliding to D1
    whoomp = shaped_noise(1.2, lambda v: 160 + 300 * np.exp(-v / 0.2), 0.9, lambda v: min(1.0, v / 0.01) * np.exp(-v / 0.32), seed=61)
    place(dry, d_t, pan2(whoomp * 0.30 * V["whoomp"], 0.0))
    # the power wave going out from the dot: a soft wide breath
    wave_ = shaped_noise(1.0, lambda v: 900 + 900 * v, 0.7, lambda v: np.sin(np.pi * min(1.0, v / 0.9)) * np.exp(-v / 0.5), seed=62)
    place(hall, d_t, np.vstack([wave_, shaped_noise(1.0, lambda v: 900 + 900 * v, 0.7,
                                                     lambda v: np.sin(np.pi * min(1.0, v / 0.9)) * np.exp(-v / 0.5), seed=63)]) * 0.16)

    # 7. the chord: D major add9 (D2 A2 D3 F#3 A3 E4), soft before the flare, full with the K
    def swell(v):
        if v < d_t:
            return 500.0
        return 900 + 2300 * np.exp(-(v - d_t) / 0.9) + 600 * min(1.0, (v - d_t) / 0.4)
    pad = pad_chord([38, 45, 50, 54, 57, 64], r0 + 0.3, T["out"], DUR - T["out"], swell)
    st = r0 + 0.3
    pt = st + np.arange(pad.shape[1]) / SR
    pad_level = V["pad_pre"] + (1 - V["pad_pre"]) * np.clip((pt - d_t) / 0.35, 0, 1)
    pad_level *= 1 + 0.10 * np.cos(2 * np.pi * np.maximum(pt - T["flat"] - 0.4, 0) / 4.0)   # breathes with the dot (in phase with the picture)
    place(dry, st, pad * pad_level * 0.55)
    place(hall, st, pad * pad_level * 0.35)

    # mix: dry + rooms, gentle band limits for TV speakers (nothing below 28 Hz or above ~9 kHz)
    mix = dry + reverb(room, make_ir(0.5, 6000, 0.006, 70), 0.6) + reverb(hall, make_ir(V["hall_len"], 5200, 0.022, 71), V["hall"])
    mix = np.vstack([lp(hp(mix[ch], 28), 9000) for ch in range(2)])
    # end: the whole mix fades with the K and the dot (cos^2 from 9.0 s), about -40 dB at the last frames
    mix *= np.cos(np.clip((t - (DUR - 1.0)) / 1.0, 0, 1) * np.pi / 2) ** 2
    return mix


# ---------- loudness (ITU-R BS.1770-4) and true peak ----------
def lufs(x):
    sos = np.vstack([
        [1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585],
        [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621]])
    y = np.vstack([sosfilt(sos, x[c]) for c in range(2)])
    block, hop = secs(0.4), secs(0.1)
    z = np.array([np.mean(y[:, i:i + block] ** 2, axis=1).sum() for i in range(0, y.shape[1] - block + 1, hop)])
    lk = -0.691 + 10 * np.log10(z + 1e-20)
    z = z[lk > -70]
    rel = -0.691 + 10 * np.log10(np.mean(z)) - 10
    z = z[-0.691 + 10 * np.log10(z) > rel]
    return -0.691 + 10 * np.log10(np.mean(z))


def true_peak_db(x):
    return 20 * np.log10(np.max(np.abs(resample_poly(x, 4, 1, axis=1))) + 1e-20)


def limit(x, ceiling_db):
    """Look-ahead peak limiter: 4x oversampled detector, 3 ms attack that lands before the
    peak, 120 ms release. Smooth gain only, so no added distortion or clicks."""
    over = np.max(np.abs(resample_poly(x, 4, 1, axis=1)), axis=0)[:x.shape[1] * 4].reshape(-1, 4).max(axis=1)
    need = np.minimum(1.0, 10 ** (ceiling_db / 20) / np.maximum(over, 1e-9))
    half = secs(0.003)
    # a moving average of a moving minimum never rises above `need` at a peak
    g = uniform_filter1d(minimum_filter1d(need, 2 * half + 1), 2 * half + 1)
    rel = np.exp(-1 / (0.12 * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i, v in enumerate(g):
        cur = v if v < cur else v + (cur - v) * rel
        out[i] = cur
    return x * out


def master(x):
    for _ in range(8):
        x = x * 10 ** ((TARGET_LUFS - lufs(x)) / 20)
        if true_peak_db(x) <= TARGET_TP:
            break
        x = limit(x, TARGET_TP - 0.3)
    return x


def write_wav(path, x):
    pcm = (np.clip(x.T, -1, 1) * 8388607).round().astype("<i4").tobytes()
    pcm = b"".join(pcm[i:i + 3] for i in range(0, len(pcm), 4))
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(pcm)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "audio", "kos-startup-sound.wav")
    x = master(render(sys.argv[2] if len(sys.argv) > 2 else "kontak"))
    li, tp = lufs(x), true_peak_db(x)
    assert abs(li - TARGET_LUFS) < 0.3 and tp <= TARGET_TP + 0.05, (li, tp)
    write_wav(out, x)
    print("wrote %s: %.2f LUFS, true peak %.2f dBTP, %.2f s" % (out, li, tp, x.shape[1] / SR))


if __name__ == "__main__":
    main()
