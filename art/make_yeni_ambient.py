#!/usr/bin/env python3
"""K.OS Yeni home screen music: a calm 48 second loop, rendered offline.

Writes launcher/audio/kos-yeni-ambient.ogg: Ogg Vorbis, 48 kHz, stereo, the
same format as kos-idle-ambient.ogg, about -24 LUFS integrated. Needs numpy and
ffmpeg (with libvorbis). Run:
  python art/make_yeni_ambient.py [--ffmpeg PATH] [--gain DB]
--gain moves the level (default -7.7 dB gives -24 LUFS; check with ffmpeg's
ebur128 filter on the .ogg looped a few times).

The sound: a warm, soft pad (D major colours: Dmaj9, Bm11, Gmaj9#11, A add9)
crossfading with constant power, plus sparse glass bells with a soft echo.
No noise sources, no drums, nothing above about 8 kHz.

Seamless loop: everything is rendered on a circle. A note, echo or reverb
tail that runs past the end continues at the start, so the loop point sounds
like any other moment. All filtering is done on the whole circle (FFT).
"""
import argparse
import os
import shutil
import subprocess
import tempfile
import wave

import numpy as np

SR = 48000
LOOP_S = 48
N = SR * LOOP_S
CHORD_S = 12          # one chord every 12 s, 4 chords per loop
FADE_S = 8            # crossfade length (sin^2 + cos^2 = 1: steady level)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "launcher", "audio", "kos-yeni-ambient.ogg")

CHORDS = [
    [50, 57, 61, 64, 66],   # Dmaj9:    D3 A3 C#4 E4 F#4
    [47, 54, 57, 62, 64],   # Bm11:     B2 F#3 A3 D4 E4
    [43, 50, 54, 57, 61],   # Gmaj9#11: G2 D3 F#3 A3 C#4
    [45, 52, 59, 61, 64],   # A add9:   A2 E3 B3 C#4 E4
]
# Bell notes per chord (chord tones, an octave or two up)
BELLS = [
    [74, 76, 78, 81, 85, 86],
    [71, 74, 76, 78, 81, 83],
    [74, 78, 79, 81, 85, 86],
    [76, 81, 83, 85, 88],
]

rng = np.random.default_rng(20261203)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def place(bus, start, sig):
    """Adds a stereo signal (2, n) at a sample position, wrapping around the loop."""
    n = sig.shape[1]
    idx = (start + np.arange(n)) % N
    np.add.at(bus[0], idx, sig[0])
    np.add.at(bus[1], idx, sig[1])


def pad_note(midi, length, gain):
    t = np.arange(length) / SR
    f = hz(midi)
    out = np.zeros((2, length))
    for side, cents in ((0, -2.5), (1, 2.5)):
        ff = f * 2 ** (cents / 1200)
        for k, a in ((1, 1.0), (2, 0.30), (3, 0.10), (4, 0.04)):
            out[side] += a * np.sin(2 * np.pi * ff * k * t + rng.uniform(0, 2 * np.pi))
    # constant-power crossfade envelope: rise 0..8 s, hold, fall over the last 8 s
    env = np.ones(length)
    fade = int(FADE_S * SR)
    x = np.linspace(0, np.pi / 2, fade)
    env[:fade] = np.sin(x) ** 2
    env[-fade:] = np.cos(x) ** 2
    return out * env * gain


def bell(midi, vel, pan):
    length = int(7 * SR)
    t = np.arange(length) / SR
    f = hz(midi)
    sig = np.zeros(length)
    for ratio, a, decay in ((1.0, 1.0, 3.2), (2.0, 0.22, 1.6), (3.0, 0.07, 0.8), (4.16, 0.025, 0.45)):
        if f * ratio > 6500:   # keep the top silky
            continue
        sig += a * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / decay)
    att = int(0.006 * SR)    # 6 ms raised-cosine attack: no click
    sig[:att] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, att))
    sig[-int(0.5 * SR):] *= np.linspace(1, 0, int(0.5 * SR)) ** 2
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.vstack([sig * l, sig * r]) * vel


def circular_filter(x, lo=55.0, hi_start=6000.0, hi_end=8000.0):
    """Smooth high-pass below ~55 Hz and low-pass 6 to 8 kHz, on the whole loop."""
    spec = np.fft.rfft(x, axis=1)
    f = np.fft.rfftfreq(N, 1 / SR)
    g = np.ones_like(f)
    g[f >= hi_end] = 0
    band = (f > hi_start) & (f < hi_end)
    g[band] = 0.5 + 0.5 * np.cos(np.pi * (f[band] - hi_start) / (hi_end - hi_start))
    low = f < lo
    g[low] = 0.5 - 0.5 * np.cos(np.pi * f[low] / lo)
    return np.fft.irfft(spec * g, n=N, axis=1)


def circular_reverb(x, seconds=4.5):
    """Convolution reverb on the circle. The impulse is a decaying, heavily
    smoothed random wave (low-passed at 4 kHz), so tails are soft, never hissy,
    and silent when the music is silent."""
    length = int(seconds * SR)
    t = np.arange(length) / SR
    ir = np.zeros((2, N))
    f = np.fft.rfftfreq(length, 1 / SR)
    smooth = np.clip((4000 - f) / 1500, 0, 1)
    for c in range(2):
        noise = np.fft.irfft(np.fft.rfft(rng.standard_normal(length)) * smooth, n=length)
        ir[c, :length] = noise * np.exp(-t / (seconds / 6.9))   # -60 dB at the end
        ir[c, : int(0.012 * SR)] = 0                             # 12 ms pre-delay
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    return np.fft.irfft(np.fft.rfft(x, axis=1) * np.fft.rfft(ir, axis=1), n=N, axis=1)


def render():
    pad = np.zeros((2, N))
    for i, chord in enumerate(CHORDS):
        start = i * CHORD_S * SR
        length = (CHORD_S + FADE_S) * SR
        for midi in chord:
            gain = 0.55 if midi < 48 else 1.0     # low notes soft: warmth, no rumble
            place(pad, start, pad_note(midi, length, gain / len(chord)))

    bells = np.zeros((2, N))
    t = 2.0
    while t < LOOP_S - 1.0:
        chord = int(t // CHORD_S)
        midi = int(rng.choice(BELLS[chord]))
        b = bell(midi, rng.uniform(0.55, 1.0), rng.uniform(-0.45, 0.45))
        start = int(t * SR)
        place(bells, start, b)
        # soft ping-pong echo
        place(bells, start + int(0.61 * SR), b[::-1] * 0.32)
        place(bells, start + int(1.22 * SR), b * 0.12)
        t += rng.uniform(3.0, 6.5)

    dry = pad + bells * 0.16
    wet = circular_reverb(pad) * 0.45 + circular_reverb(bells) * 0.16 * 0.9
    mix = circular_filter(dry + wet)
    return mix / np.max(np.abs(mix)) * 0.5


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gain", type=float, default=-7.7, help="gain in dB (-7.7: about -24 LUFS)")
    ap.add_argument("--ffmpeg", default=shutil.which("ffmpeg") or "ffmpeg")
    args = ap.parse_args()
    mix = render() * 10 ** (args.gain / 20)
    peak = np.max(np.abs(mix))
    assert peak < 0.9, "would clip: %.3f" % peak
    # 24-bit for the encoder: no rounding noise of its own (-146 dB)
    pcm = (np.clip(mix.T, -1, 1) * 8388607).round().astype("<i4").tobytes()
    pcm = b"".join(pcm[i:i + 3] for i in range(0, len(pcm), 4))
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "kos-yeni-ambient.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(3)
            w.setframerate(SR)
            w.writeframes(pcm)
        subprocess.run([args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", wav,
                        "-c:a", "libvorbis", "-q:a", "6", "-ar", str(SR), "-ac", "2", OUT], check=True)
    print("wrote %s (%d samples, peak %.1f dBFS)" % (OUT, N, 20 * np.log10(peak)))


if __name__ == "__main__":
    main()
