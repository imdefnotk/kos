# Timing for the K.OS startup video v6 "Kontak" (seconds).
# Picture (kontak.py) and sound (kontak_sound.py) both read this file,
# so changing a time here moves both.
#
# Cuts sit on whole frames (multiples of 1/60 s), so motion blur never
# mixes two shots.

FPS = 60
DUR = 10.0

T = {
    "contact": 0.30,   # power relay closes, black lifts to K.OS black
    "blink": 0.55,     # the power light blinks once
    "ember": 0.80,     # the power light glows faintly, red on the K's edge
    "shot1": 1.60,     # macro: light runs up the K's stem
    "shot2": 2.45,     # macro: light crosses the upper arm
    "shot3": 3.30,     # macro: the power light and the K's leg, rack focus
    "reveal": 4.15,    # the whole K turns to face us, camera pulls back
    "dot": 5.60,       # the dot flares to full red (motif note A)
    "power": 5.85,     # the K powers on, white from the dot outward (note D)
    "flat": 6.00,      # 6.00 to 6.40: settles into the exact logo
    "word": 6.55,      # the K.OS wordmark rises in
    "out": 8.80,       # the K and wordmark fade
    "dotout": 9.20,    # the dot fades last
    "black": 9.80,     # K.OS black until the end (Home takes over)
}

# Where the light passes closest to the camera in each macro shot
# (the sound puts its brightest shimmer there).
GLINT = {"shot1": 2.02, "shot2": 2.88, "shot3": 3.74, "reveal": 4.85}
