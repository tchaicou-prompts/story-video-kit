#!/usr/bin/env bash
# Prepara os takes de 00_inbox/STORYS para os Stories (cópias; originais intactos).
# Usa a versão limpa/upscale de 01_footage/storys_limpos quando existir; senão o original com lanczos + nitidez leve.
# Saída: _story-kit/media/<id>.mp4 (1080x1920, 30 fps, mudo, GOP curto) e <id>.wav (48 kHz)
set -e
FF=$(ls -d ~/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_*/ffmpeg-*-full_build/bin | head -1); export PATH="$FF:$PATH"
ROOT="${ROOT:-$PWD}"; IN=$ROOT/00_inbox/STORYS; CL=$ROOT/01_footage/storys_limpos
OUT=$ROOT/03_motion/hyperframes/_story-kit/media; mkdir -p "$OUT"
for f in "$IN"/*.mp4; do
  b=$(basename "$f" .mp4); id=s${b:16:3}
  src=$f; tag=orig
  [[ -f "$CL/${b}_limpo_1080.mp4" ]] && { src=$CL/${b}_limpo_1080.mp4; tag=limpo; }
  [[ -f "$OUT/$id.mp4" && "$(cat "$OUT/$id.src" 2>/dev/null)" == "$tag" && -z "$FORCE" ]] && continue
  if [[ $tag == limpo ]]; then vf="fps=30,format=yuv420p"; else vf="fps=30,scale=1080:1920:flags=lanczos,unsharp=5:5:0.6:5:5:0.0,format=yuv420p"; fi
  ffmpeg -v error -y -i "$src" -an -vf "$vf" -c:v libx264 -preset medium -crf 17 -g 15 -keyint_min 15 -sc_threshold 0 -movflags +faststart "$OUT/$id.mp4"
  ffmpeg -v error -y -i "$f" -vn -ac 2 -ar 48000 -c:a pcm_s16le "$OUT/$id.wav"
  echo "$tag" > "$OUT/$id.src"; echo "ok $id ($tag)"
done
