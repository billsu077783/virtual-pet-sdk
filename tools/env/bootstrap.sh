#!/usr/bin/env bash
set -euo pipefail
# Usage: bash tools/env/bootstrap.sh ARCHIVE GLB WORK_DIR [OLD_BLEND]
[[ $# -ge 3 ]] || { echo "Usage: $0 ARCHIVE GLB WORK_DIR [OLD_BLEND]" >&2; exit 2; }
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]] || { echo "Linux x86_64 required" >&2; exit 2; }
archive=$(realpath "$1"); source=$(realpath "$2"); work=$(realpath -m "$3"); shift 3
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
read -r version build expected < <(python3 -c 'import json,sys; b=json.load(open(sys.argv[1]))["blender"]; print(b["version"],b["build_hash"],b["sha256"])' "$here/versions.json")
printf '%s  %s\n' "$expected" "$archive" | sha256sum -c -
mkdir -p "$work/tools" "$work/preflight"
dir="$work/tools/blender-$version-linux-x64"
run() { env -u LD_PRELOAD -u MALLOC_CONF -u PYTHONMALLOC "$dir/blender" "$@"; }
valid() { [[ -x "$dir/blender" ]] && run --version | grep -Fq "build hash: $build"; }
if ! valid; then
  stage=$(mktemp -d "$work/tools/.blender-stage.XXXXXX")
  trap 'rm -rf -- "$stage"' EXIT
  tar -xJf "$archive" -C "$stage" --strip-components=1
  env -u LD_PRELOAD -u MALLOC_CONF -u PYTHONMALLOC "$stage/blender" --version | grep -F "build hash: $build"
  # Never overwrite a possibly valuable existing install.
  if [[ -e "$dir" ]]; then mv -- "$dir" "$dir.invalid.$(date +%s).$$"; fi
  mv -- "$stage" "$dir"
  trap - EXIT
fi
run --version
run --background --factory-startup --threads 5 --python-exit-code 1 --python "$here/preflight.py" -- "$source" "$work/preflight" "$@" 2>&1 | tee "$work/preflight/verify.log"
