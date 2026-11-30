#!/usr/bin/env bash
# MIDI を楽器音源で音声ファイルにする
#   必要: fluidsynth, ffmpeg, GM サウンドフォント（FluidR3_GM が無ければ default-GM）
set -euo pipefail
cd "$(dirname "$0")"
SF=/usr/share/sounds/sf2/FluidR3_GM.sf2
if [ ! -f "$SF" ]; then
  apt-get install -y fluidsynth fluid-soundfont-gm >/dev/null 2>&1 || true
fi
[ -f "$SF" ] || SF=/usr/share/sounds/sf2/default-GM.sf2
command -v fluidsynth >/dev/null || { echo "fluidsynth が必要です"; exit 1; }

node compose.mjs
OUT=../public/audio
mkdir -p "$OUT" out/wav

for f in title fall clear perfect good miss; do
  fluidsynth -ni -g 0.6 -R 1 -C 1 -r 44100 -F "out/wav/$f.raw.wav" "$SF" "out/$f.mid" >/dev/null
  bpm=$(node -e "console.log(require('./out/$f.json').bpm)")
  bars=$(node -e "console.log(require('./out/$f.json').bars)")
  if [ "$f" = fall ]; then
    # 2回目の8小節だけ切り出して、つなぎ目のないループにする
    len=$(node -e "console.log(8*4*60/$bpm)")
    ffmpeg -loglevel error -y -ss "$len" -t "$len" -i "out/wav/$f.raw.wav" "out/wav/$f.wav"
  else
    # 曲ごとの長さ（秒）。最後をフェードアウト
    case "$f" in
      title) d=24 ;; clear) d=19 ;; perfect) d=2.8 ;; good) d=1.9 ;; miss) d=4.2 ;;
    esac
    fo=$(node -e "console.log(Math.max(0, $d - 0.6))")
    ffmpeg -loglevel error -y -t "$d" -i "out/wav/$f.raw.wav" -af "afade=t=out:st=$fo:d=0.6" "out/wav/$f.wav"
  fi
  ffmpeg -loglevel error -y -i "out/wav/$f.wav" -af "loudnorm=I=-16:TP=-1.5" -ar 44100 -c:a libvorbis -q:a 4 "$OUT/$f.ogg"
  ffmpeg -loglevel error -y -i "out/wav/$f.wav" -af "loudnorm=I=-16:TP=-1.5" -ar 44100 -c:a libmp3lame -b:a 128k "$OUT/$f.mp3"
  echo "$f: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$f.ogg")s"
done
