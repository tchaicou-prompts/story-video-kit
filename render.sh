#!/usr/bin/env bash
# Render de um Story (30 fps) + conferência (specs, loudness, folha de contato a cada 0,5 s).
# Uso (em 03_motion/hyperframes): bash _story-kit/render.sh <pasta-do-story> [versão=v1]
set -e
FF=$(ls -d ~/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_*/ffmpeg-*-full_build/bin | head -1); export PATH="$FF:$PATH"
P="${1%/}"; V="${2:-v1}"
cd "$P"; mkdir -p renders
OUT="renders/${P}_${V}.mp4"
npx --yes hyperframes@0.8.173 render --fps 30 --quality delivery --video-frame-format png --workers 4 --no-browser-gpu -o "$OUT" > "renders/render_${V}.log" 2>&1 || { tail -30 "renders/render_${V}.log"; exit 1; }
{
  ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate:format=duration -of csv=p=0 "$OUT"
  ffmpeg -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I:|Peak:)"
  grep -i "lowered" "renders/render_${V}.log" || true
} > "renders/qa_${V}.txt"
ffmpeg -v error -y -i "$OUT" -vf "fps=2,scale=216:-2,tile=8x4" -frames:v 1 "renders/qa_${V}.jpg"
echo "pronto $P/$OUT"; cat "renders/qa_${V}.txt"
