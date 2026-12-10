#!/usr/bin/env bash
# Offline recovery from a verified local upload; never trust materialization metadata.
set -euo pipefail
umask 077
[[ $# -ge 1 && $# -le 2 ]] || { echo "Usage: $0 ARCHIVE [INSTALL_ROOT]" >&2; exit 2; }
version=4.5.17
bytes=377826816
sha=b7d09d1aa7c346fed1e56390e815dbf1589d47324734fbad9e2007fe75ca0b8d
archive="$(realpath -- "$1")"
here="$(cd -- "$(dirname -- "$0")" && pwd)"
[[ -f "$archive" ]] || { echo "Archive missing: $archive" >&2; exit 1; }
actual="$(stat -c %s -- "$archive")"
[[ "$actual" == "$bytes" ]] || { echo "Archive truncated or wrong size: $actual != $bytes; rematerialize in a fresh directory" >&2; exit 1; }
printf '%s  %s\n' "$sha" "$archive" | sha256sum --check --status || { echo "Archive SHA-256 mismatch" >&2; exit 1; }
install="$(mkdir -p -- "${2:-$HOME/.local/share/virtual-pet/blender}" && cd -- "${2:-$HOME/.local/share/virtual-pet/blender}" && pwd)"
ready="$install/verified-$version-$sha"
root="blender-$version-linux-x64"
if [[ -d "$ready" ]]; then
  python3 "$here/fmc-blender-preflight.py" --binary "$ready/blender" --version "$version" >&2
  printf '%s\n' "$ready/blender"
  exit 0
fi
stage="$(mktemp -d "$install/.extract.XXXXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
tar -xJf "$archive" --no-same-owner -C "$stage"
python3 "$here/fmc-blender-preflight.py" --binary "$stage/$root/blender" --version "$version" >&2
mv -T -- "$stage/$root" "$ready"
printf '%s\n' "$ready/blender"
