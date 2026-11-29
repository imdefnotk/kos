#!/usr/bin/env python3
"""
K.OS UI sounds: test and clean the source sounds, then write the files K.OS Home plays.

Run from the repo root:  python3 art/sounds/make_ui_sounds.py
Needs: python3 with numpy and scipy, and ffmpeg (for the Ogg files).

Input:  art/sounds/ui-source/<name>.wav   (the original files, never changed)
Output: launcher/audio/ui/<name>.ogg      (what K.OS Home plays)

Every sound goes through the same steps:
  1. Test: must not be silent, must not clip, must end in silence (not cut off),
     and must not have one channel wired backwards (flipped if it does).
  2. Clean: cut silence at the start (so it plays the moment you press),
     remove rumble below 30 Hz (wasted on TV speakers, thumps on subwoofers),
     cut long silence at the end, soft 2 ms fade in and 20 ms fade out.
  3. Level: every sound is set to its own target loudness so nothing jumps out.
     The loudest point is kept at or below -3 dB.
The script stops with an error if a sound fails the test.
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt

SRC = "art/sounds/ui-source"
OUT = "launcher/audio/ui"
SR = 48000

# Target loudness (average of the audible part, dB). Quiet for sounds you hear
# all the time (moving around), louder for rare important ones (game launch).
TARGETS = {
    "move": -31,
    "tab": -30,
    "toggle-on": -28,
    "toggle-off": -28,
    "select": -27,
    "back": -28,
    "menu-open": -26,
    "menu-close": -27,
    "notify": -25,
    "error": -25,
    "launch": -21,
}
PEAK_MAX_DB = -3.0


def db(v):
    return 20 * np.log10(max(v, 1e-12))


def active_rms_db(mono, sr):
    w = int(sr * 0.01)
    fr = mono[: len(mono) // w * w].reshape(-1, w)
    r = np.sqrt((fr ** 2).mean(1))
    loud = r[r > r.max() * 10 ** (-20 / 20)]  # the part within 20 dB of the loudest moment
    return db(np.sqrt((loud ** 2).mean()))


def load(path):
    sr, x = wavfile.read(path)
    if x.dtype == np.int16:
        x = x / 32768.0
    elif x.dtype == np.int32:
        x = x / 2147483648.0
    x = x.astype(np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    if sr != SR:
        from scipy.signal import resample_poly
        x = resample_poly(x, SR, sr, axis=0)
    return x


def test(name, x):
    problems = []
    peak = np.abs(x).max()
    if peak < 10 ** (-60 / 20):
        problems.append("silent")
    if (np.abs(x) >= 0.999).sum() > 0:
        problems.append("clips")
    end = np.abs(x[-int(SR * 0.005):]).max()
    if end > peak * 10 ** (-40 / 20):
        problems.append("cut off at the end (still sounding)")
    return problems


def process(name):
    x = load(os.path.join(SRC, name + ".wav"))
    problems = test(name, x)
    if problems:
        return None, problems
    notes = []
    corr = np.corrcoef(x[:, 0], x[:, 1])[0, 1]
    if corr < -0.3:
        x[:, 1] = -x[:, 1]
        notes.append("right channel flipped (was wired backwards)")
    # remove rumble below 30 Hz
    sos = butter(2, 30, "hp", fs=SR, output="sos")
    x = sosfiltfilt(sos, x, axis=0)
    # trim silence at the start (keep 2 ms) and the end (below -60 dB of peak)
    a = np.abs(x).max(1)
    peak = a.max()
    on = np.where(a > peak * 10 ** (-50 / 20))[0]
    tail = np.where(a > peak * 10 ** (-60 / 20))[0]
    start = max(0, on[0] - int(SR * 0.002))
    stop = min(len(x), tail[-1] + int(SR * 0.02))
    if start > SR * 0.003:
        notes.append("cut %d ms of silence at the start" % round(start / SR * 1000))
    x = x[start:stop]
    # fades
    fi, fo = int(SR * 0.002), int(SR * 0.02)
    x[:fi] *= np.linspace(0, 1, fi)[:, None]
    x[-fo:] *= np.linspace(1, 0, fo)[:, None]
    # level
    mono = x.mean(1)
    gain = TARGETS[name] - active_rms_db(mono, SR)
    if db(np.abs(x).max()) + gain > PEAK_MAX_DB:
        gain = PEAK_MAX_DB - db(np.abs(x).max())
        notes.append("level held back so the peak stays at -3 dB")
    x = x * 10 ** (gain / 20)
    notes.append("level %+.1f dB" % gain)
    return x, notes


def main():
    os.makedirs(OUT, exist_ok=True)
    failed = False
    for name in TARGETS:
        x, info = process(name)
        if x is None:
            print("FAIL %-11s %s" % (name, ", ".join(info)))
            failed = True
            continue
        with tempfile.TemporaryDirectory() as t:
            wav = os.path.join(t, "s.wav")
            wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-c:a", "libvorbis",
                            "-q:a", "6", os.path.join(OUT, name + ".ogg")], check=True)
        print("ok   %-11s %.2f s, %s" % (name, len(x) / SR, "; ".join(info)))
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
