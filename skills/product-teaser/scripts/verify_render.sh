#!/usr/bin/env bash
set -euo pipefail

# Preflight check, optional keyframe snapshots, 60fps looks render, and audio/stream audit
# for HyperFrames product teaser projects.
#
# Usage:
#   verify_render.sh [project_dir] [output_mp4] [--snapshots t1,t2,...]

PROJECT_DIR="${1:-.}"
OUT_MP4="${2:-teaser.mp4}"
SNAPSHOT_TIMES=""

if [[ "${3:-}" == "--snapshots" && -n "${4:-}" ]]; then
  SNAPSHOT_TIMES="$4"
fi

export TMPDIR=/tmp
cd "$PROJECT_DIR"

echo "=== 1. HyperFrames Preflight Check ==="
CHECK_JSON=$(TMPDIR=/tmp npx --yes hyperframes@0.9.97 check --json)
node -e '
const r = JSON.parse(process.argv[1]);
const cats = ["lint", "runtime", "layout", "motion", "contrast", "craft", "audio"];
for (const c of cats) {
  const s = r[c];
  if (!s) continue;
  console.log(`  ${c.padEnd(10)} ok=${s.ok} errors=${s.errorCount} warnings=${s.warningCount}`);
}
if (!r.ok) {
  console.error("Preflight check failed overallOk=false");
  process.exit(1);
}
' "$CHECK_JSON"

if [[ -n "$SNAPSHOT_TIMES" ]]; then
  echo "=== 2. Capturing Keyframe Snapshots ($SNAPSHOT_TIMES) ==="
  TMPDIR=/tmp npx --yes hyperframes@0.9.97 snapshot --at "$SNAPSHOT_TIMES"
fi

echo "=== 3. Rendering 60fps Master (looks / CRF 16) ==="
TMPDIR=/tmp npx --yes hyperframes@0.9.97 render . --fps 60 --quality looks -o "$OUT_MP4" --skill=hyperframes

echo "=== 4. Audio Loudness & Clipping Audit ==="
AUDIO_JSON=$(TMPDIR=/tmp npx --yes hyperframes@0.9.97 audio "$OUT_MP4" --json)
node -e '
const d = JSON.parse(process.argv[1]);
const it = d.items?.[0];
if (!it) { console.error("No audio stream found"); process.exit(1); }
console.log("  loudness :", JSON.stringify(it.loudness));
console.log("  silence  :", JSON.stringify(it.silence));
console.log("  warnings :", JSON.stringify(it.warnings));
if ((it.loudness?.clipping?.count ?? 0) > 0) process.exit(1);
' "$AUDIO_JSON"

echo "=== 5. ffprobe Stream Summary ==="
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,channels,sample_rate -of default=noprint_wrappers=1 "$OUT_MP4"
echo "Done: $OUT_MP4"
