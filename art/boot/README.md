# K.OS startup video

The video K.OS Home plays when it first opens after power on, and Steam's
startup movie. Final file: `system_files/usr/share/kos/boot/kos-startup.webm`
(10 seconds, 3840x2160, 60 fps, VP9 video + Opus audio), plus a lighter
2560x1440 copy `kos-startup-1440.webm` for screens up to 1440p.

Version 6, "Kontak" (round 30, waiting for the owner's approval). It replaces
v5 (glitch opening and the Operator, approved 2026-11-26), which is in every
commit before round 30.

K.OS installs it for every user as Steam's startup movie
(`/usr/libexec/kos-startup-movie`, called by `kos-system-setup` before login and
`kos-firstboot-setup` at login). It never replaces a startup movie the user chose.

## The idea

Powering on a piece of hardware. The K. is a machined object: black anodized
metal with polished edges, and the red dot is its power light. Nothing in it is
borrowed: the K is drawn from the Space Grotesk font file, the sound is made in
code, and there is no AI art in it.

## What happens (seconds)

| Time | Picture | Sound |
| --- | --- | --- |
| 0.0 to 0.3 | Black | Silence |
| 0.3 | Black | A power relay closes (two contacts and a felt thump), a hum tuned to D comes up |
| 0.55 | The power light (the red dot) blinks once; its light catches two edges of the K | A small tick |
| 0.8 to 1.6 | The dot glows low, the camera drifts in | A soft charge that builds into the cut |
| 1.6 | Close-up 1: the K's stem from below, a light bar climbs it | Latch click, a noise sweep that follows the light |
| 2.45 | Close-up 2: the inside of the K, a light bar runs across | Latch, sweep right to left |
| 3.3 | Close-up 3: the dot's glass lens, focus pulls from the K's leg to the lens | Latch, sweep, a riser starts |
| 4.15 | The K turns to face us as the camera pulls back; light draws its edges | A deep air sweep left to right, a low swell under the riser |
| 5.6 | The dot flares | K.OS motif, first note (A) |
| 5.85 | The K powers on white from the dot outward, a soft red wave | Second note (D), a deep hit, the D major chord |
| 6.0 to 6.4 | It settles into the exact wallpaper lock-up | The chord holds and breathes with the dot |
| 6.55 | The "K.OS" wordmark rises in under the logo | |
| 8.8 to 9.4 | The K fades | The chord lets go |
| 9.2 to 9.8 | The dot fades last, like a power light | Everything fades with it |
| 9.8 to 10.0 | K.OS black (#0A0A0C), the same as K.OS Home's background | Silence |

Timing lives in `kontak_timeline.py`. Picture and sound both read it, so
changing a time there moves both.

## Files

| File | What it is |
| --- | --- |
| `rebuild.sh` | Builds everything and writes both WebM files into `system_files` |
| `kontak_timeline.py` | All timings |
| `kontak.py` | The picture: a ray marcher on the graphics card (moderngl, OpenGL 4.3) |
| `kontak_sound.py` | The sound (numpy, scipy), measured and set to -16 LUFS by itself. Two other mixes for the owner to compare: `sakin` (calm, softer hits) and `derin` (deep, heavier hits) |
| `audio/kos-startup-sound.wav` | Sound master (48 kHz, 24-bit, -16 LUFS, true peak about -4 dBTP) |
| `fonts/` | Space Grotesk Bold and Medium (SIL Open Font License, see `OFL-SpaceGrotesk.txt`) |
| `timeline3.py`, `render*.py`, `sound*.py`, `kos_operator_side.py`, `upscale.py`, `make_nolight.py`, `timeline.py` | v5 and older versions. Kept until v6 is approved, then they can go |

The Operator artwork for v5 is in `art/operator/` (see its README). v6 does not use it.

## Rebuild

Needs Python 3 with `numpy scipy pillow fonttools moderngl`, a graphics card
with OpenGL 4.3, and ffmpeg with x264, VP9 and Opus. About 11 minutes on an
RTX 3080, mostly the VP9 encode.

```bash
pip install numpy scipy pillow fonttools moderngl
bash art/boot/rebuild.sh
```

Quick checks (saved to `art/boot/out/`, which Git ignores):

```bash
python3 art/boot/kontak.py stills 1.9 3.9 5.95   # single 1920x1080 frames
python3 art/boot/kontak.py sheet                  # a contact sheet, one frame every 0.25 s
python3 art/boot/kontak_sound.py art/boot/out/test.wav          # the main mix
python3 art/boot/kontak_sound.py art/boot/out/sakin.wav sakin   # or: derin
```

## Rules for changes

- Never leave silent gaps or let a sound stop abruptly: it is heard as a glitch. Every sound layer fades out on its own.
- No pitched beeps or rising whines on the close-ups; the owner found them annoying ("bliips"). Sweeps and glints are noise.
- The last logo frame must match the wallpaper (`art/KOS-Wallpaper-4K.png`) exactly, so the logo never jumps. After a layout change, compare the two pixel by pixel.
- The red light sits on the exact K.OS dot position whenever it is seen from the front.
- Keep loudness at -16 LUFS with the true peak under -1.5 dBTP, so the console never startles anyone at night.
- The video starts on pure black and ends on #0A0A0C, the K.OS Home background, so the hand-off is invisible.
- All sound is synthesized here from scratch, and all artwork is ours. Never add music or sounds from games, trailers or other consoles: K.OS is sold.
