#!/usr/bin/env bash
# Cuts a 4x4 sheet of pictures (as Gemini makes them) into 16 numbered 256x256 WebP files in public/assets.
#
#   scripts/slice-sheet.sh <sheet.png> <prefix> [first-number] [grid]
#
#   scripts/slice-sheet.sh ~/Downloads/folk.png spr_folk        -> spr_folk_01.webp ... spr_folk_16.webp
#   scripts/slice-sheet.sh ~/Downloads/more.png spr_beast 17    -> spr_beast_17.webp ... spr_beast_32.webp
#   scripts/slice-sheet.sh ~/Downloads/props.png spr_prop 1 3   -> a 3x3 sheet, 9 files
#
# Existing files of the same name are overwritten. Needs ffmpeg and cwebp.
set -euo pipefail

sheet=${1:?sheet image}
prefix=${2:?file prefix, e.g. spr_folk}
first=${3:-1}
grid=${4:-4}
# a few pixels are trimmed from each cell so the gutter between pictures is not carried over
inset=${INSET:-6}

here=$(cd "$(dirname "$0")/.." && pwd)
out="$here/public/assets"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$sheet" | tr x ' ')
cw=$((w / grid))
ch=$((h / grid))
n=$first
for row in $(seq 0 $((grid - 1))); do
	for col in $(seq 0 $((grid - 1))); do
		name=$(printf '%s_%02d' "$prefix" "$n")
		ffmpeg -v error -y -i "$sheet" -vf "crop=$((cw - 2 * inset)):$((ch - 2 * inset)):$((col * cw + inset)):$((row * ch + inset)),scale=256:256:flags=lanczos" "$tmp/$name.png"
		cwebp -quiet -q 92 "$tmp/$name.png" -o "$out/$name.webp"
		echo "$out/$name.webp"
		n=$((n + 1))
	done
done
echo "Done. Open the Art gallery (Esc menu) to check the new pictures; new files join the game through FAMILIES in src/liveries.ts."
