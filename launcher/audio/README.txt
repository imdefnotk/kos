K.OS launcher music
===================

kos-idle-ambient.ogg   Klasik home screen music: a calm 32 second loop.
kos-yeni-ambient.ogg   Yeni home screen music: a 48 second loop (round 23).
                       Warm soft pad (Dmaj9, Bm11, Gmaj9#11, A add9) with sparse
                       glass bells and a soft echo. No noise, no drums, nothing
                       above about 8 kHz. About -24 LUFS. Made offline by
                       art/make_yeni_ambient.py (numpy + ffmpeg); run it again
                       to remake the file.

Both are Ogg Vorbis, 48 kHz, stereo, and loop sample-exact inside the music
player (js/audio.js). The music plays only on the home screen and fades out
while a game or app is open. "Arka plan müziği" in Ayarlar turns it off in
both looks (saved as kos.music). If a loop file is missing, the launcher makes
its own generated music instead.

To use other music, put a file here named:

  ambient.mp3   (or ambient.ogg)

It is used before the files above and loops on the home screen, at the level
chosen in Ayarlar, Ses. Only use music you own or have a license for.
