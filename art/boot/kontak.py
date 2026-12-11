"""K.OS startup video v6 "Kontak": picture.

The K. as a machined object: dark anodized metal with polished, diamond-cut
edges. The red dot is its power light. Power relay, the light wakes in the
dark, light runs over the metal in three macro shots, the K turns to face us,
the dot flares, the K powers on white from the dot outward, and it all
settles into the exact K.OS wallpaper lock-up before fading to K.OS black.

Drawn on the GPU (OpenGL 4.3 through moderngl): a ray marcher renders the
real Space Grotesk Bold K (its outline is read from the font file, it is 13
straight lines) extruded with a 45 degree chamfer. Every frame is the average
of many sub-frames (motion blur, depth of field, anti-aliasing), then bloom,
a soft highlight roll-off, and the flat logo layer in exact brand colours.
Timing: kontak_timeline.py (shared with kontak_sound.py).

Usage (needs numpy, pillow, fonttools, moderngl; ffmpeg for video):
  python kontak.py stills 1.2 2.0 5.9          -> out/kontak_<t>.png
  python kontak.py sheet                       -> out/kontak_sheet.png
  python kontak.py video out/picture.mkv       -> 3840x2160, 60 fps
Options: --size 1920x1080, --spp 32 (sub-frames), --ffmpeg PATH.
"""
import argparse
import math
import os
import shutil
import subprocess
import sys

import moderngl
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

from kontak_timeline import DUR, FPS, T

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "out")
BOLD = os.path.join(HERE, "fonts", "SpaceGrotesk-Bold.ttf")
MEDIUM = os.path.join(HERE, "fonts", "SpaceGrotesk-Medium.ttf")
SHUTTER = 0.5 / FPS   # 180 degree shutter


# ---------- brand colours ----------
def srgb_to_lin(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexrgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


BG_S, WHITE_S, RED_S, GREY_S = (hexrgb(h) for h in ("#0A0A0C", "#F4F4F5", "#E5322D", "#71717A"))
BG_L, WHITE_L, RED_L = (tuple(srgb_to_lin(v) for v in c) for c in (BG_S, WHITE_S, RED_S))

SHOULDER = 0.6   # highlight roll-off starts here (linear); below it the image is untouched


def inv_tonemap(m):
    """Linear level that the roll-off maps to m (so emissive parts land on brand colours)."""
    if m <= SHOULDER:
        return m
    return SHOULDER - (1 - SHOULDER) * math.log(1 - (m - SHOULDER) / (1 - SHOULDER))


WHITE_E = inv_tonemap(max(WHITE_L)) / max(WHITE_L)   # emission scale for brand white
RED_E = inv_tonemap(max(RED_L)) / max(RED_L)         # emission scale for brand red


# ---------- logo layout (1080p pixels), the K.OS wallpaper's lock-up ----------
# K 420 px, tracking -5 %, dot 62 px, gap 46 px, baseline 659.5: measured on
# art/KOS-Wallpaper-4K.png (the last frame matches it pixel for pixel).
K_SIZE, K_BASE, DOT_D, DOT_GAP = 420.0, 659.5, 62.0, 46.0


def k_outline():
    font = TTFont(BOLD)
    glyph = font.getBestCmap()[ord("K")]
    from fontTools.pens.recordingPen import RecordingPen
    pen = RecordingPen()
    font.getGlyphSet()[glyph].draw(pen)
    pts = []
    for op, args in pen.value:
        if op in ("moveTo", "lineTo"):
            pts.append(args[0])
        elif op not in ("closePath", "endPath"):
            raise SystemExit("the K has a curve now (%s): kontak.py only handles straight lines" % op)
    upem = font["head"].unitsPerEm
    return pts, font["hmtx"][glyph][0], upem


_PTS, _ADV, _UPEM = k_outline()
NK = len(_PTS)
_S = K_SIZE / _UPEM
K_W = _ADV * _S - 0.05 * K_SIZE
K_X = 960.0 - (K_W + DOT_GAP + DOT_D) / 2
K_PX = [(K_X + x * _S, K_BASE - y * _S) for x, y in _PTS]         # y down
DOT_PX = (K_X + K_W + DOT_GAP + DOT_D / 2, K_BASE - DOT_D / 2)
# world units: 1 unit = 100 px of the final 1080p frame, origin at the centre, y up
K_W3 = [((x - 960) / 100, (540 - y) / 100) for x, y in K_PX]
DOT_W3 = ((DOT_PX[0] - 960) / 100, (540 - DOT_PX[1]) / 100)
DOT_R3 = DOT_D / 200
PIVOT = (-0.30, 0.27, -0.25)          # middle of the logo, for the turn
CAM_D = 5.4 / math.tan(math.radians(10))   # final camera: 20 degree lens, 1 unit = 100 px


# ---------- easing ----------
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def prog(t, a, b):
    return clamp((t - a) / (b - a))


def smooth(u):
    u = clamp(u)
    return u * u * (3 - 2 * u)


def sine_io(u):
    return 0.5 - 0.5 * math.cos(math.pi * clamp(u))


def bezier(x1, y1, x2, y2):
    """CSS cubic-bezier(x1, y1, x2, y2) as a function of progress."""
    def coord(s, a, b):
        return 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3

    def f(u):
        u = clamp(u)
        lo, hi = 0.0, 1.0
        for _ in range(40):
            mid = (lo + hi) / 2
            if coord(mid, x1, x2) < u:
                lo = mid
            else:
                hi = mid
        return coord((lo + hi) / 2, y1, y2)
    return f


KOS_EASE = bezier(0.2, 0.7, 0.2, 1.0)    # the K.OS Home motion curve (--k-ease)
RING_EASE = bezier(0.2, 0.6, 0.3, 1.0)   # the K.OS Home ring (k-ring)
TURN_EASE = bezier(0.25, 0.25, 0.1, 1.0)  # the reveal: already moving at the cut, long settle


def lerp(a, b, u):
    return tuple(x + (y - x) * u for x, y in zip(a, b)) if isinstance(a, tuple) else a + (b - a) * u


def dist(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def rot_yx(yaw, pitch):
    cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    return ry @ rx


def pulse(t, start, attack, hold, release):
    if t < start:
        return 0.0
    if t < start + attack:
        return smooth((t - start) / attack)
    if t < start + attack + hold:
        return 1.0
    return 1 - smooth((t - start - attack - hold) / release)


SHOTS = [(0.0, "open"), (T["shot1"], "shot1"), (T["shot2"], "shot2"), (T["shot3"], "shot3"), (T["reveal"], "reveal")]


def shot_at(t):
    name, start, end = "open", 0.0, DUR
    for i, (s, n) in enumerate(SHOTS):
        if t >= s:
            name, start = n, s
            end = SHOTS[i + 1][0] if i + 1 < len(SHOTS) else DUR + 1
    return name, start, end


def ring_radius(t):
    return DOT_D / 2 + 560 * RING_EASE(prog(t, T["power"], T["power"] + 1.4))


# ---------- what the 3D scene looks like at time t ----------
def scene(t):
    s = dict(eye=(0.0, 0.0, CAM_D), tgt=(0.0, 0.0, 0.0), roll=0.0, fov=math.radians(20), focus=CAM_D, aper=0.0,
             rot=np.eye(3), barA=(0.0, 0.0, 9.0), barB=(0.1, 0.0, 9.0), barI=0.0, dotL=0.0, env=0.0,
             bgLift=0.0, bgGrad=0.0, kEmit=0.0, kWipe=-1e4, kEdge=0.0, dotCore=1.0, envTop=0.0)
    name, start, end = shot_at(t)
    u = prog(t, start, end)
    m = sine_io(0.15 + 0.7 * u)   # the middle of a longer move: no visible start or stop at the cut
    ember = 0.32 * smooth(prog(t, T["ember"], T["ember"] + 0.75))
    s["dotL"] = 0.7 * pulse(t, T["blink"], 0.02, 0.04, 0.08) + ember
    fade_bar = smooth(prog(t, start, start + 0.08)) * (1 - smooth(prog(t, end - 0.14, end)))
    if name == "open":
        e = sine_io(u)
        c = lerp((0.0, 0.0), (0.45, -0.35), e)
        s["eye"] = (c[0], c[1], lerp(CAM_D, 21.0, e))
        s["tgt"] = (c[0], c[1], 0.0)
    elif name == "shot1":   # the stem from below: light climbs the K
        s["eye"] = lerp((-1.40, -3.05, 1.65), (-1.55, -2.55, 1.35), m)
        s["tgt"] = lerp((-1.00, 0.30, -0.10), (-1.15, 0.65, -0.10), m)
        s["fov"], s["roll"] = math.radians(34), lerp(0.22, 0.30, m)
        yb = lerp(-1.6, 2.4, sine_io(u))
        s["focus"], s["aper"] = dist(s["eye"], (-1.2, clamp(yb, -1.1, 1.6), 0.0)), 0.025
        s["barA"], s["barB"], s["barI"] = (-4.0, yb, 1.0), (2.0, yb, 1.0), 6.0 * fade_bar
        s["env"], s["bgGrad"] = 1.1, 0.5
    elif name == "shot2":   # the chevron: light runs into the K's "<"
        s["eye"] = lerp((0.95, 0.15, 2.85), (0.35, 0.35, 3.00), m)
        s["tgt"] = lerp((-0.15, 0.28, 0.0), (-0.40, 0.30, 0.0), m)
        s["fov"] = math.radians(30)
        s["focus"], s["aper"] = dist(s["eye"], (-0.30, 0.30, 0.0)), 0.03
        xb = lerp(2.2, -1.6, sine_io(u))
        s["barA"], s["barB"], s["barI"] = (xb, -2.5, 0.9), (xb, 3.0, 0.9), 6.0 * fade_bar
        s["env"], s["bgGrad"] = 1.2, 0.5
    elif name == "shot3":   # the power light's lens, rack focus from the K's leg
        s["eye"] = lerp((2.05, -1.75, 1.35), (1.75, -1.05, 1.55), m)
        s["tgt"] = lerp((1.25, -0.88, 0.0), (1.32, -0.88, 0.0), m)
        s["fov"] = math.radians(lerp(30, 32, m))
        rack = smooth(prog(u, 0.20, 0.65))
        s["focus"] = lerp(dist(s["eye"], (0.80, -1.05, 0.0)), dist(s["eye"], (DOT_W3[0], DOT_W3[1], 0.0)), rack)
        s["aper"] = 0.035
        xc = lerp(-1.0, 3.4, sine_io(u))
        s["barA"], s["barB"], s["barI"] = (xc - 1.2, 1.2, 1.1), (xc + 1.2, -2.8, 1.1), 5.0 * fade_bar
        s["dotL"] = 0.32 + 0.13 * smooth(u)
        s["env"], s["bgGrad"] = 1.2, 0.5
        s["envTop"] = 1.2   # a soft box above: its crescent on the dome says "glass"
    else:  # reveal, ignition and the logo
        r = TURN_EASE(prog(t, T["reveal"], T["reveal"] + 1.5))
        s["rot"] = rot_yx(lerp(-0.75, 0.0, r), lerp(0.18, 0.0, r))
        s["eye"] = lerp((1.00, -0.80, 11.0), (0.0, 0.0, CAM_D), r)
        s["tgt"] = lerp((-0.25, 0.25, -0.20), (0.0, 0.0, 0.0), r)
        s["focus"] = dist(s["eye"], s["tgt"])
        xb = lerp(-3.2, 3.4, sine_io(prog(t, T["reveal"] + 0.05, T["reveal"] + 1.25)))
        bar = smooth(prog(t, T["reveal"] + 0.05, T["reveal"] + 0.20)) * (1 - smooth(prog(t, T["reveal"] + 1.10, T["reveal"] + 1.35)))
        s["barA"], s["barB"], s["barI"] = (xb, -3.0, 1.8), (xb, 3.5, 1.8), 7.0 * bar
        # the ring light comes up to draw the whole K, then drops as the dot takes over
        s["env"] = lerp(1.2, 1.6, smooth(prog(t, T["reveal"], T["reveal"] + 0.8))) * (1 - smooth(prog(t, T["dot"] - 0.05, T["dot"] + 0.15)))
        s["bgLift"] = smooth(prog(t, T["reveal"] + 0.2, T["dot"]))
        s["bgGrad"] = 0.5 * (1 - smooth(prog(t, T["dot"], T["flat"])))
        s["dotCore"] = 1 - smooth(prog(t, T["dot"], T["flat"]))
        # the dot flares: fast attack, overshoot, settles on brand red
        flare = smooth(prog(t, T["dot"], T["dot"] + 0.035))
        s["dotL"] = lerp(0.42 + 0.03 * smooth(prog(t, T["reveal"], T["dot"])),
                         1.0 + 6.0 * math.exp(-max(0.0, t - T["dot"]) / 0.14), flare)
        # the K powers on where the ring from the dot has passed
        if t >= T["power"]:
            s["kWipe"] = ring_radius(t)
            s["kEmit"] = 1.0
            s["kEdge"] = 1.8 * (1 - smooth(prog(t, T["power"] + 0.20, T["power"] + 0.55)))
    return s


# ---------- the flat logo layer and the finish at time t ----------
def post(t):
    flat = smooth(prog(t, T["flat"], T["flat"] + 0.40))
    k_out = 1 - sine_io(prog(t, T["out"], T["out"] + 0.6))
    dot_out = 1 - sine_io(prog(t, T["dotout"], T["dotout"] + 0.6))
    breath = 0.5 - 0.5 * math.cos(2 * math.pi * max(0.0, t - (T["flat"] + 0.4)) / 4.0)  # the K.OS Home 4 s breath
    word_in = KOS_EASE(prog(t, T["word"], T["word"] + 0.6))
    ring_u = prog(t, T["power"], T["power"] + 0.9)
    three_d = 1 - flat
    flare = math.exp(-max(0.0, t - T["dot"]) / 0.25) if t >= T["dot"] else 0.0
    return dict(
        bloom=0.05 + 0.15 * flare, flatBg=flat,
        kA=flat * k_out, dotA=flat * dot_out * (1 - 0.12 * breath), glow=flat * dot_out * (1 - 0.45 * breath),
        word=word_in * k_out, wordDy=8.0 * (1 - word_in),
        ringR=ring_radius(t), ringA=0.28 * (1 - ring_u) ** 2 if T["power"] <= t else 0.0,
        vig=0.45 * three_d, grain=1.1 * three_d)


# ---------- shaders ----------
VS = """
#version 430
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
"""

COMMON = """
#version 430
#define NK %d
out vec4 outColor;
uniform vec2 uRes;
""" % NK

FS_SCENE = COMMON + """
uniform vec2 uJit;
uniform vec3 uEye, uTgt;
uniform float uRoll, uFov, uFocus, uAper, uW;
uniform vec2 uLens;
uniform mat3 uRot;
uniform vec3 uPiv;
uniform vec3 uBarA, uBarB;
uniform float uBarI, uDotL, uEnvI, uEnvTop, uBgLift, uBgGrad, uKEmit, uKWipe, uKEdge, uDotCore;
uniform vec2 uK[NK];
uniform vec2 uDotC;
uniform float uDotR;
uniform vec3 uBg, uWhiteE, uRedE;

const float KD = 0.40;    // depth of the K
const float KC = 0.045;   // its chamfer
const float DD = 0.12;    // depth of the dot (a thin lens)
const float DC = 0.03;    // its chamfer (a polished bezel)
const float DOME = 0.05;  // the lens bulges this much
const float BAR_R = 0.012;
const vec3 BOX_LO = vec3(-1.60, -1.30, -0.46);
const vec3 BOX_HI = vec3(1.82, 1.82, 0.08);   // above the lens dome (0.05)

float sdPoly(vec2 p) {
    float d = dot(p - uK[0], p - uK[0]);
    float s = 1.0;
    for (int i = 0, j = NK - 1; i < NK; j = i, i++) {
        vec2 e = uK[j] - uK[i];
        vec2 w = p - uK[i];
        vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
        d = min(d, dot(b, b));
        bvec3 c = bvec3(p.y >= uK[i].y, p.y < uK[j].y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) s = -s;
    }
    return s * sqrt(d);
}

// extruded outline with a 45 degree chamfer on the front and back edges
vec2 slab(float d2, float z, float depth, float ch) {
    float dz = abs(z + depth * 0.5) - depth * 0.5;
    vec2 w = vec2(d2, dz);
    float ext = min(max(w.x, w.y), 0.0) + length(max(w, 0.0));
    float cut = (d2 + dz + ch) * 0.70710678;
    return vec2(max(ext, cut), cut > ext ? 1.0 : 0.0);
}

vec3 toObj(vec3 p) { return transpose(uRot) * (p - uPiv) + uPiv; }

// x: distance, y: material (1 K, 2 K chamfer, 3 dot, 4 dot chamfer)
vec2 map(vec3 pw) {
    vec3 p = toObj(pw);
    vec2 k = slab(sdPoly(p.xy), p.z, KD, KC);
    vec2 q = p.xy - uDotC;
    float rq = length(q);
    vec2 d = slab(rq - uDotR, p.z, DD, DC);
    float rs = (uDotR * uDotR + DOME * DOME) / (2.0 * DOME);
    float cap = max(max(length(vec3(q, p.z + rs - DOME)) - rs, rq - (uDotR - DC)), -p.z - 0.01);
    if (cap < d.x) d = vec2(cap, 0.0);
    return k.x < d.x ? vec2(k.x, 1.0 + k.y) : vec2(d.x, 3.0 + d.y);
}

vec3 calcNormal(vec3 p, float h) {
    const vec2 k = vec2(1.0, -1.0);
    return normalize(k.xyy * map(p + k.xyy * h).x + k.yyx * map(p + k.yyx * h).x +
                     k.yxy * map(p + k.yxy * h).x + k.xxx * map(p + k.xxx * h).x);
}

bool boxHit(vec3 ro, vec3 rd, out float t0, out float t1) {
    vec3 o = toObj(ro);
    vec3 d = transpose(uRot) * rd;
    vec3 inv = 1.0 / (d + vec3(1e-9));
    vec3 a = (BOX_LO - o) * inv, b = (BOX_HI - o) * inv;
    vec3 lo = min(a, b), hi = max(a, b);
    t0 = max(max(lo.x, lo.y), max(lo.z, 0.0));
    t1 = min(min(hi.x, hi.y), hi.z);
    return t1 > t0;
}

float softShadow(vec3 ro, vec3 rd, float tmax, float k) {
    float res = 1.0, t = 0.004;
    for (int i = 0; i < 56 && t < tmax; i++) {
        float h = map(ro + rd * t).x;
        res = min(res, k * h / t);
        if (res < 0.002) break;
        t += clamp(h, 0.004, 0.2);
    }
    return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 p, vec3 n) {
    float occ = 0.0, sca = 1.0;
    for (int i = 0; i < 5; i++) {
        float h = 0.008 + 0.07 * float(i) / 4.0;
        occ += (h - map(p + n * h).x) * sca;
        sca *= 0.8;
    }
    return clamp(1.0 - 2.5 * occ, 0.0, 1.0);
}

float softCap(vec3 d, vec3 c, float r, float w) {
    return smoothstep(r + w, r - w, acos(clamp(dot(d, normalize(c)), -1.0, 1.0)));
}

// dark studio: a ring light around the logo, in its plane (the mirror chamfers
// glow as lines, the front faces stay black), plus a soft box above
vec3 env(vec3 d, float rough) {
    float w = 0.16 + 0.8 * rough;   // rough surfaces see it wider and dimmer
    float zw = d.z / w;
    float ring = exp(-zw * zw) * (0.7 + 0.3 * d.y) * (0.16 / w);
    float top = softCap(d, vec3(0.0, 0.92, 0.40), 0.42, 0.03 + 0.9 * rough * rough);
    return vec3(ring * uEnvI + top * uEnvTop);
}

vec3 closestOnSegToRay(vec3 a, vec3 b, vec3 o, vec3 d) {
    vec3 ab = b - a, ao = a - o;
    float dab = dot(d, ab);
    float den = dot(ab, ab) - dab * dab;
    float s = den > 1e-7 ? clamp((dot(d, ao) * dab - dot(ab, ao)) / den, 0.0, 1.0) : 0.0;
    return a + ab * s;
}

vec3 closestOnSeg(vec3 a, vec3 b, vec3 p) {
    vec3 ab = b - a;
    return a + ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
}

// reflection of a glowing source of angular radius `thick` seen along r
float lobe(vec3 r, vec3 l, float thick, float rough) {
    float ang = acos(clamp(dot(l, r), -1.0, 1.0));
    float sig = 0.004 + 0.55 * rough * rough;
    float w = sqrt(sig * sig + thick * thick);
    return (thick / w) * exp(-0.5 * ang * ang / (w * w));
}

vec3 dotCentre() { return uRot * (vec3(uDotC, -0.03) - uPiv) + uPiv; }

vec3 shade(vec3 p, vec3 n, vec3 v, float mat) {
    vec3 no = transpose(uRot) * n;
    vec3 po = toObj(p);
    bool chamfer = mat == 2.0 || mat == 4.0;
    bool isDot = mat >= 3.0;
    vec3 albedo, f0, emit = vec3(0.0);
    float rough;
    if (!isDot) {
        albedo = vec3(0.004);
        f0 = chamfer ? vec3(0.91, 0.915, 0.92) : vec3(0.035);
        rough = chamfer ? 0.03 : 0.30;
        if (no.z > 0.5) {   // the K powers on: front and chamfer, where the ring has passed
            vec2 px = vec2(960.0 + 100.0 * po.x, 540.0 - 100.0 * po.y);
            float s = length(px - vec2(960.0 + 100.0 * uDotC.x, 540.0 - 100.0 * uDotC.y));
            float on = smoothstep(uKWipe + 18.0, uKWipe - 18.0, s);
            float se = (s - uKWipe) / 22.0;
            float edge = exp(-se * se);
            emit = uWhiteE * (on * uKEmit + edge * uKEdge);
        }
    } else {
        // dark ruby glass lens with the light inside: a hot core that fills the lens as it powers up
        albedo = vec3(0.02, 0.001, 0.001);
        f0 = chamfer ? vec3(0.91, 0.915, 0.92) : vec3(0.045);   // polished bezel around ruby glass
        rough = 0.025;
        float rr = length(po.xy - uDotC) / uDotR;
        float core = mix(1.0, 0.22 + 1.4 * exp(-3.2 * rr * rr), uDotCore);
        emit = uRedE * uDotL * (no.z > 0.8 ? core : (chamfer ? 0.6 * (1.0 - uDotCore) : 0.0));
    }
    float ndv = max(dot(n, v), 1e-4);
    float fr = clamp(1.0 - ndv, 0.0, 1.0);
    vec3 F = f0 + (1.0 - f0) * (fr * fr * fr * fr * fr);
    vec3 r = reflect(-v, n);
    float occ = calcAO(p, n);
    vec3 col = emit;
    // studio
    col += (albedo * env(n, 1.0) * 0.3 + F * env(r, rough)) * occ;
    // the light bar: a long thin tube
    if (uBarI > 0.0) {
        vec3 q = closestOnSeg(uBarA, uBarB, p);
        vec3 l = q - p;
        float dl = length(l);
        l /= dl;
        float sh = softShadow(p + n * 0.003, l, dl, 14.0);
        col += albedo * uBarI * 0.22 * max(dot(n, l), 0.0) / max(dl, 0.25) * sh;
        vec3 qs = closestOnSegToRay(uBarA, uBarB, p, r);
        vec3 ls = qs - p;
        float ds = length(ls);
        ls /= ds;
        if (dot(n, ls) > 0.0) {
            float shs = softShadow(p + n * 0.003, ls, ds, 14.0);
            col += F * uBarI * lobe(r, ls, BAR_R / ds, rough) * shs;
        }
    }
    // the power light lights its surroundings (red)
    if (!isDot && uDotL > 0.0) {
        vec3 c = dotCentre();
        vec3 l = c - p;
        float dl = length(l);
        l /= dl;
        float sh = softShadow(p + n * 0.003, l, max(dl - uDotR - 0.04, 0.0), 10.0);
        vec3 rad = uRedE * uDotL;
        float sr = uDotR / max(dl, uDotR);
        float solid = 3.14159 * sr * sr;
        col += albedo * rad * solid * max(dot(n, l), 0.0) * sh;
        col += F * rad * lobe(r, l, asin(clamp(uDotR / dl, 0.0, 1.0)), rough) * sh;
    }
    return col;
}

vec2 hash2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
}

vec3 background(vec2 ndc) {
    vec2 q = ndc * vec2(0.55, 0.9) - vec2(0.0, 0.15);
    return uBg * uBgLift + vec3(0.0042, 0.0042, 0.0047) * exp(-2.2 * dot(q, q)) * uBgGrad;
}

void main() {
    vec3 fw = normalize(uTgt - uEye);
    vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(rt, fw);
    vec3 rt2 = rt * cos(uRoll) + up * sin(uRoll);
    vec3 up2 = up * cos(uRoll) - rt * sin(uRoll);
    // per pixel rotation of the shared sample pattern: no structured aliasing on thin edges
    vec2 hp = hash2(gl_FragCoord.xy);
    vec2 jit = fract(uJit + 0.5 + hp) - 0.5;
    float ang = 6.2831853 * hp.y;
    vec2 lens = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * uLens;
    vec2 ndc = (2.0 * (gl_FragCoord.xy + jit) - uRes) / uRes.y;
    vec3 dir = normalize(fw + (ndc.x * rt2 + ndc.y * up2) * tan(uFov * 0.5));
    vec3 fp = uEye + dir * (uFocus / dot(dir, fw));
    vec3 ro = uEye + (rt2 * lens.x + up2 * lens.y) * uAper;
    vec3 rd = normalize(fp - ro);

    vec3 col = background(ndc);
    float t0, t1;
    if (boxHit(ro, rd, t0, t1)) {
        float t = t0;
        float mat = -1.0;
        float bestH = 1e9, bestT = 0.0, bestM = -1.0;
        for (int i = 0; i < 320; i++) {
            vec2 h = map(ro + rd * t);
            if (h.x < 2e-5 * (1.0 + t)) { mat = h.y; break; }
            if (h.x < bestH) { bestH = h.x; bestT = t; bestM = h.y; }
            t += h.x;
            if (t > t1) break;
        }
        // a ray that grazed a wall and ran out of steps still hit it
        if (mat < 0.0 && bestH < 4e-4 * (1.0 + bestT)) { mat = bestM; t = bestT; }
        if (mat > 0.0) {
            vec3 p = ro + rd * t;
            vec3 n = calcNormal(p, 1e-4 + 1e-5 * t);
            col = shade(p, n, -rd, mat);
        }
    }
    outColor = vec4(min(col, vec3(40.0)) * uW, uW);   // cap single-sample sparkles
}
"""

FS_DOWN = COMMON + """
uniform sampler2D uSrc;
uniform vec2 uTexel;
void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec2 o = uTexel;
    vec3 c = texture(uSrc, uv).rgb * 0.125;
    c += (texture(uSrc, uv + o * vec2(-2, 2)).rgb + texture(uSrc, uv + o * vec2(2, 2)).rgb +
          texture(uSrc, uv + o * vec2(-2, -2)).rgb + texture(uSrc, uv + o * vec2(2, -2)).rgb) * 0.03125;
    c += (texture(uSrc, uv + o * vec2(0, 2)).rgb + texture(uSrc, uv + o * vec2(-2, 0)).rgb +
          texture(uSrc, uv + o * vec2(2, 0)).rgb + texture(uSrc, uv + o * vec2(0, -2)).rgb) * 0.0625;
    c += (texture(uSrc, uv + o * vec2(-1, 1)).rgb + texture(uSrc, uv + o * vec2(1, 1)).rgb +
          texture(uSrc, uv + o * vec2(-1, -1)).rgb + texture(uSrc, uv + o * vec2(1, -1)).rgb) * 0.125;
    outColor = vec4(min(c, vec3(64.0)), 1.0);
}
"""

FS_UP = COMMON + """
uniform sampler2D uSrc;
uniform sampler2D uCur;
uniform vec2 uTexel;
void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec2 o = uTexel;
    vec3 s = texture(uSrc, uv + vec2(-o.x, o.y)).rgb + 2.0 * texture(uSrc, uv + vec2(0.0, o.y)).rgb +
             texture(uSrc, uv + o).rgb + 2.0 * texture(uSrc, uv + vec2(-o.x, 0.0)).rgb +
             4.0 * texture(uSrc, uv).rgb + 2.0 * texture(uSrc, uv + vec2(o.x, 0.0)).rgb +
             texture(uSrc, uv - o).rgb + 2.0 * texture(uSrc, uv + vec2(0.0, -o.y)).rgb +
             texture(uSrc, uv + vec2(o.x, -o.y)).rgb;
    outColor = vec4(texture(uCur, uv).rgb + s / 16.0, 1.0);
}
"""

FS_FINAL = COMMON + """
uniform sampler2D uHdr;
uniform sampler2D uBloom;
uniform sampler2D uWord;
uniform float uBloomAmt, uBloomLevels, uFlatBg, uKA, uDotA, uGlow, uWordA, uWordDy, uRingR, uRingA, uVig, uGrain, uSeed;
uniform vec2 uKpx[NK];
uniform vec2 uDotPx;
uniform float uDotRpx;
uniform vec3 uBgS, uWhiteS, uRedS, uGreyS;

float sdPoly(vec2 p) {
    float d = dot(p - uKpx[0], p - uKpx[0]);
    float s = 1.0;
    for (int i = 0, j = NK - 1; i < NK; j = i, i++) {
        vec2 e = uKpx[j] - uKpx[i];
        vec2 w = p - uKpx[i];
        vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
        d = min(d, dot(b, b));
        bvec3 c = bvec3(p.y >= uKpx[i].y, p.y < uKpx[j].y, e.x * w.y > e.y * w.x);
        if (all(c) || all(not(c))) s = -s;
    }
    return s * sqrt(d);
}

vec3 rolloff(vec3 c) {
    float m = max(max(c.r, c.g), c.b);
    if (m <= 0.6) return c;
    float mm = 0.6 + 0.4 * (1.0 - exp(-(m - 0.6) / 0.4));
    vec3 h = c * (mm / m);
    return mix(h, vec3(mm), 0.6 * clamp((m - 1.5) / 6.0, 0.0, 1.0));   // very hot light turns white, like film
}

vec3 toSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031 + uSeed);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec3 hdr = texelFetch(uHdr, ivec2(gl_FragCoord.xy), 0).rgb;
    vec3 bl = texture(uBloom, uv).rgb / uBloomLevels;
    vec3 c = rolloff(mix(hdr, bl, uBloomAmt));
    vec2 cc = uv - 0.5;
    cc.x *= uRes.x / uRes.y;
    c *= mix(1.0, 1.0 - 0.75 * smoothstep(0.35, 1.15, length(cc)), uVig);
    vec3 s = toSrgb(c) * 255.0;

    // the flat lock-up, composited in sRGB like the wallpaper (K, glow over it, dot, wordmark)
    float pxs = uRes.y / 1080.0;
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / pxs;
    s = mix(s, uBgS, uFlatBg);
    float covK = clamp(0.5 - sdPoly(p) * pxs, 0.0, 1.0);
    s = mix(s, uWhiteS, covK * uKA);
    float r = length(p - uDotPx);
    s = mix(s, uRedS, 0.164 * exp(-r * r / (2.0 * 45.4 * 45.4)) * uGlow);
    s = mix(s, uRedS, clamp(0.5 - (r - uDotRpx) * pxs, 0.0, 1.0) * uDotA);
    float word = texture(uWord, (gl_FragCoord.xy + vec2(0.0, uWordDy * pxs)) / uRes).r;
    s = mix(s, uGreyS, word * uWordA);
    float dr = r - uRingR;   // the power wave: a soft red band, brighter on its leading edge
    float ring = dr < 0.0 ? exp(dr / 26.0) : exp(-dr / 5.0);
    s = mix(s, uRedS, ring * uRingA * smoothstep(uDotRpx, uDotRpx + 30.0, r));

    // film grain (3D shots only, none on pure black: the screen is off) and dither before 8 bit
    float g = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.1) - 1.0;
    float lum = max(max(s.r, s.g), s.b);
    s += g * (uGrain * (0.6 + 0.02 * lum) * smoothstep(0.0, 4.0, lum) + 0.5);
    outColor = vec4(clamp(s / 255.0, 0.0, 1.0), 1.0);
}
"""


def halton(i, b):
    f, r = 1.0, 0.0
    while i > 0:
        f /= b
        r += f * (i % b)
        i //= b
    return r


def concentric(u, v):
    a, b = 2 * u - 1, 2 * v - 1
    if a == 0 and b == 0:
        return 0.0, 0.0
    if abs(a) > abs(b):
        rr, phi = a, (math.pi / 4) * (b / a)
    else:
        rr, phi = b, math.pi / 2 - (math.pi / 4) * (a / b)
    return rr * math.cos(phi), rr * math.sin(phi)


def wordmark(w, h):
    """'K.OS' in Space Grotesk Medium 28 px, tracking 0.4 em, as the wallpaper (alpha, 4x supersampled)."""
    ss = 4
    scale = h / 1080 * ss
    size = 28 * scale
    font = ImageFont.truetype(MEDIUM, round(size))
    text = "K.OS"
    adv = [font.getlength(ch) for ch in text]
    total = sum(adv) + 0.4 * size * (len(text) - 1)
    x = 960 * scale - total / 2
    # canvas around the wordmark only
    x0, y0 = int(900 * scale), int(720 * scale)
    canvas = Image.new("L", (int(220 * scale), int(60 * scale)), 0)
    d = ImageDraw.Draw(canvas)
    base = WORD_BASE * scale
    for ch, a in zip(text, adv):
        d.text((x - x0, base - y0), ch, font=font, fill=255, anchor="ls")
        x += a + 0.4 * size
    small = canvas.reduce(ss)
    full = np.zeros((h, w), np.uint8)
    ox, oy = x0 // ss, y0 // ss
    full[oy:oy + small.height, ox:ox + small.width] = np.asarray(small)
    return full


WORD_BASE = 761.5   # wordmark baseline, fitted to the wallpaper (4K pixel match)


def put(prog, **values):
    """Sets uniforms; ones the shader compiler dropped as unused are skipped."""
    for name, value in values.items():
        if name in prog:
            prog[name].value = value


class Renderer:
    def __init__(self, width, height, spp):
        self.W, self.H, self.spp = width, height, spp
        ctx = self.ctx = moderngl.create_standalone_context(require=430)
        quad = ctx.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], dtype="f4"))
        self.p_scene = ctx.program(vertex_shader=VS, fragment_shader=FS_SCENE)
        self.p_down = ctx.program(vertex_shader=VS, fragment_shader=FS_DOWN)
        self.p_up = ctx.program(vertex_shader=VS, fragment_shader=FS_UP)
        self.p_final = ctx.program(vertex_shader=VS, fragment_shader=FS_FINAL)
        self.vao = {p: ctx.vertex_array(p, [(quad, "2f", "aPos")]) for p in (self.p_scene, self.p_down, self.p_up, self.p_final)}
        self.acc = ctx.texture((width, height), 4, dtype="f4")
        self.acc.filter = (moderngl.LINEAR, moderngl.LINEAR)
        self.fbo_acc = ctx.framebuffer([self.acc])
        # bloom chain down to about 30 px high
        self.down, self.up = [], []
        w, h = width, height
        while h > 40:
            w, h = max(1, w // 2), max(1, h // 2)
            for chain in (self.down, self.up):
                tex = ctx.texture((w, h), 4, dtype="f2")
                tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
                tex.repeat_x = tex.repeat_y = False
                chain.append((tex, ctx.framebuffer([tex])))
        self.out = ctx.texture((width, height), 4)
        self.fbo_out = ctx.framebuffer([self.out])
        word = np.flipud(wordmark(width, height)).copy()
        self.word = ctx.texture((width, height), 1, word.tobytes())
        self.word.filter = (moderngl.LINEAR, moderngl.LINEAR)
        # constant uniforms
        res = (float(width), float(height))
        put(self.p_scene, uRes=res, uK=K_W3, uDotC=DOT_W3, uDotR=DOT_R3, uPiv=PIVOT, uBg=BG_L,
            uWhiteE=tuple(v * WHITE_E for v in WHITE_L), uRedE=tuple(v * RED_E for v in RED_L))
        f = lambda c: tuple(float(v) for v in c)
        put(self.p_final, uRes=res, uKpx=K_PX, uDotPx=DOT_PX, uDotRpx=DOT_D / 2, uBgS=f(BG_S), uWhiteS=f(WHITE_S),
            uRedS=f(RED_S), uGreyS=f(GREY_S), uBloomLevels=float(len(self.down)), uHdr=0, uBloom=1, uWord=2)

    def _scene_pass(self, frame):
        t0 = frame / FPS
        _, _, end = shot_at(t0)
        ps = self.p_scene
        self.fbo_acc.use()
        self.fbo_acc.clear(0, 0, 0, 0)
        self.ctx.enable(moderngl.BLEND)
        self.ctx.blend_func = moderngl.ONE, moderngl.ONE
        n = self.spp
        put(ps, uW=1.0 / n)
        order = np.random.default_rng(frame).permutation(n)
        for i in range(n):
            # stratified shutter time (never past the next cut), Halton pixel jitter and lens position
            tt = min(t0 + (order[i] + 0.5) / n * SHUTTER, end - 1e-4)
            st = scene(tt)
            put(ps, uJit=(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5),
                uLens=concentric(halton(i + 1 + frame % 7, 5), halton(i + 1 + frame % 7, 7)),
                uEye=st["eye"], uTgt=st["tgt"], uRoll=st["roll"], uFov=st["fov"], uFocus=st["focus"], uAper=st["aper"],
                uRot=tuple(st["rot"].T.flatten()),   # column major
                uBarA=st["barA"], uBarB=st["barB"], uBarI=st["barI"], uEnvI=st["env"], uEnvTop=st["envTop"],
                uDotL=st["dotL"], uBgLift=st["bgLift"], uBgGrad=st["bgGrad"], uKEmit=st["kEmit"], uKWipe=st["kWipe"],
                uKEdge=st["kEdge"], uDotCore=st["dotCore"])
            self.vao[ps].render(moderngl.TRIANGLE_STRIP)
        self.ctx.disable(moderngl.BLEND)

    def _bloom(self):
        src = self.acc
        for tex, fbo in self.down:
            fbo.use()
            put(self.p_down, uRes=(float(tex.width), float(tex.height)), uTexel=(1.0 / src.width, 1.0 / src.height), uSrc=0)
            src.use(0)
            self.vao[self.p_down].render(moderngl.TRIANGLE_STRIP)
            src = tex
        src = self.down[-1][0]
        for lvl in range(len(self.down) - 2, -1, -1):
            tex, fbo = self.up[lvl]
            fbo.use()
            put(self.p_up, uRes=(float(tex.width), float(tex.height)), uTexel=(1.0 / src.width, 1.0 / src.height), uSrc=0, uCur=1)
            src.use(0)
            self.down[lvl][0].use(1)
            self.vao[self.p_up].render(moderngl.TRIANGLE_STRIP)
            src = tex
        return src

    def frame(self, frame):
        t = frame / FPS + SHUTTER / 2
        po = post(t)
        if po["flatBg"] < 1.0:
            self._scene_pass(frame)
            bloom = self._bloom()
        else:   # the flat logo covers everything: no need to draw the 3D scene
            self.fbo_acc.clear(0, 0, 0, 0)
            bloom = self.up[0][0]
        pf = self.p_final
        self.fbo_out.use()
        self.acc.use(0)
        bloom.use(1)
        self.word.use(2)
        put(pf, uBloomAmt=po["bloom"], uFlatBg=po["flatBg"], uKA=po["kA"], uDotA=po["dotA"], uGlow=po["glow"],
            uWordA=po["word"], uWordDy=po["wordDy"], uRingR=po["ringR"], uRingA=po["ringA"], uVig=po["vig"],
            uGrain=po["grain"], uSeed=(frame * 0.618034) % 1.0)
        self.vao[pf].render(moderngl.TRIANGLE_STRIP)
        img = np.frombuffer(self.fbo_out.read(components=3, alignment=1), np.uint8)
        return np.flipud(img.reshape(self.H, self.W, 3))


def parse_size(s):
    w, h = s.lower().split("x")
    return int(w), int(h)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["stills", "sheet", "video"])
    ap.add_argument("args", nargs="*")
    ap.add_argument("--size", default=None)
    ap.add_argument("--spp", type=int, default=32)
    ap.add_argument("--ffmpeg", default=os.environ.get("FFMPEG") or shutil.which("ffmpeg") or "ffmpeg")
    a = ap.parse_args()
    os.makedirs(OUT_DIR, exist_ok=True)
    if a.mode == "stills":
        w, h = parse_size(a.size or "1920x1080")
        r = Renderer(w, h, a.spp)
        for ts in a.args:
            Image.fromarray(r.frame(round(float(ts) * FPS))).save(os.path.join(OUT_DIR, "kontak_%s.png" % ts))
    elif a.mode == "sheet":
        w, h = parse_size(a.size or "480x270")
        r = Renderer(w, h, a.spp)
        times = [float(x) for x in a.args] or [round(0.25 * i, 2) for i in range(1, 40)]
        cols = 5
        rows = (len(times) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (w + 4), rows * (h + 22)), (40, 40, 40))
        d = ImageDraw.Draw(sheet)
        for i, ts in enumerate(times):
            x, y = (i % cols) * (w + 4), (i // cols) * (h + 22)
            sheet.paste(Image.fromarray(r.frame(round(ts * FPS))), (x, y))
            d.text((x + 4, y + h + 4), "%.2f s" % ts, fill=(200, 200, 200))
        sheet.save(os.path.join(OUT_DIR, "kontak_sheet.png"))
    else:
        w, h = parse_size(a.size or "3840x2160")
        r = Renderer(w, h, a.spp)
        out = a.args[0]
        ff = subprocess.Popen([a.ffmpeg, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                               "-s", "%dx%d" % (w, h), "-r", str(FPS), "-i", "-",
                               "-c:v", "libx264", "-preset", "medium", "-crf", "6", "-pix_fmt", "yuv444p10le",
                               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                               "-vf", "scale=out_color_matrix=bt709:out_range=tv", out], stdin=subprocess.PIPE)
        n = int(round(DUR * FPS))
        for i in range(n):
            ff.stdin.write(r.frame(i).tobytes())
            if i % 60 == 0:
                print("frame %d / %d" % (i, n), flush=True)
        ff.stdin.close()
        sys.exit(ff.wait())


if __name__ == "__main__":
    main()
