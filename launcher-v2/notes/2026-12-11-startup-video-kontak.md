# Round 30: startup video v6 "Kontak"

A new startup video and sound, made from scratch in code. It replaces v5
(glitch opening and the Operator). The owner approves it by watching it with
sound on. Until then, v5 is one command away (see the end).

- **Idea:** powering on a piece of hardware. A power relay clicks in the dark,
  the red dot wakes as the power light, light runs over the K as a machined
  object in three close-ups, the K turns to face us, the dot flares and the K
  powers on white from the dot outward. It settles into the exact wallpaper
  lock-up, then fades to K.OS black. Full timeline: [art/boot/README.md](../../art/boot/README.md).
- **Picture:** `art/boot/kontak.py`. A ray marcher on the graphics card
  (moderngl, OpenGL 4.3) draws the real Space Grotesk Bold K (13 straight
  lines read from the font file) as black anodized metal with polished 45
  degree edges, and the dot as a ruby glass lens with a polished bezel. Every
  frame is 96 sub-frames (motion blur, depth of field), then bloom and the flat
  logo in exact brand colours. The last logo frame matches
  `art/KOS-Wallpaper-4K.png` pixel for pixel, apart from edge smoothing.
- **Sound:** `art/boot/kontak_sound.py`, all synthesized with numpy and scipy.
  Relay click, a hum tuned to D, a tick and a charge for the power light, a
  latch and a noise sweep on every cut (no pitched beeps), a riser, then the
  K.OS motif A to D over a warm D major chord, the key of the Home music. The
  chord breathes with the dot. -16 LUFS, nothing above 9 kHz. Two other mixes
  of the same sound for the owner to compare by ear: `sakin` (calm, a swell
  instead of a hit) and `derin` (deep, heavier hits).
- **Timing:** `art/boot/kontak_timeline.py`, read by both scripts.
- **Build:** `bash art/boot/rebuild.sh` writes `kos-startup.webm`,
  `kos-startup-1440.webm` and the sound master `art/boot/audio/kos-startup-sound.wav`.
  Nothing else in the image changed: `kos-startup-movie` sees the new file
  by its checksum and updates the Steam copy.
- **No AI art:** v5 used the Operator (Canva AI art, licence never checked).
  v6 is drawn entirely from the font file, so there is no licence question.
- **Untested on the console:** playback under gamescope (4K VP9 decode, the
  1440p copy), Steam's startup movie, and how it sounds on TV speakers.
- **Back to v5:** `git checkout 266125a -- system_files/usr/share/kos/boot art/boot/audio art/boot/rebuild.sh art/boot/README.md`
  (266125a is the last commit before round 30).
