#!/usr/bin/env bash
# Rebuild the K.OS startup video v6 "Kontak" from source.
# Output: system_files/usr/share/kos/boot/kos-startup.webm (10 s, 3840x2160, 60 fps, VP9 + Opus)
#         plus kos-startup-1440.webm, a lighter 2560x1440 copy made from the same master
# Needs: python3 with numpy, scipy, pillow, fonttools, moderngl; a graphics card with OpenGL 4.3;
#        ffmpeg with libx264, libvpx-vp9 and libopus.
# Run from anywhere:  bash art/boot/rebuild.sh
# Other Python or ffmpeg:  PYTHON=/path/to/python FFMPEG=/path/to/ffmpeg bash art/boot/rebuild.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "${HERE}/../.." && pwd)"
OUT="${HERE}/out"
BOOT="${REPO}/system_files/usr/share/kos/boot"
PYTHON="${PYTHON:-python3}"
export FFMPEG="${FFMPEG:-ffmpeg}"
mkdir -p "${OUT}"

cd "${HERE}"

# Two-pass VP9 (keeps the dark gradients clean at a smaller size), tagged BT.709 TV range
vp9() {   # vp9 <crf> <extra filter args...> -- writes ${OUT}/vp9.webm from the master
    local crf="$1"; shift
    local opts=(-c:v libvpx-vp9 -b:v 0 -crf "${crf}" -aq-mode 1 -tune-content 2 -arnr-strength 1
                -row-mt 1 -tile-columns 2 -deadline good -cpu-used 2 -pix_fmt yuv420p
                -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an)
    "${FFMPEG}" -v error -y -i "${OUT}/picture.mkv" "$@" "${opts[@]}" -pass 1 -passlogfile "${OUT}/vp9" -f null -
    "${FFMPEG}" -v error -y -i "${OUT}/picture.mkv" "$@" "${opts[@]}" -auto-alt-ref 1 -lag-in-frames 25 \
        -pass 2 -passlogfile "${OUT}/vp9" "${OUT}/vp9.webm"
    rm -f "${OUT}"/vp9-*.log
}

echo "1/4 Sound (kontak_sound.py, already at -16 LUFS, true peak under -1.5 dBTP)"
"${PYTHON}" kontak_sound.py "${HERE}/audio/kos-startup-sound.wav"

echo "2/4 Picture (kontak.py), 600 frames at 3840x2160"
"${PYTHON}" kontak.py video "${OUT}/picture.mkv" --spp 96

echo "3/4 Encode VP9, 4K (slow on small machines)"
vp9 16
"${FFMPEG}" -v error -y -i "${OUT}/vp9.webm" -i "${HERE}/audio/kos-startup-sound.wav" -map 0:v -map 1:a \
    -c:v copy -c:a libopus -b:a 192k -shortest "${BOOT}/kos-startup.webm"

echo "4/4 Lighter 1440p copy for screens up to 2560x1440 (K.OS Home intro)"
vp9 20 -vf scale=2560:1440:flags=lanczos
"${FFMPEG}" -v error -y -i "${OUT}/vp9.webm" -i "${BOOT}/kos-startup.webm" -map 0:v -map 1:a \
    -c copy "${BOOT}/kos-startup-1440.webm"
rm -f "${OUT}/vp9.webm"

echo "Done: ${BOOT}/kos-startup.webm (and kos-startup-1440.webm)"
