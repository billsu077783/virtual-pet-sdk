#!/usr/bin/env bash
# Restore exactly Blender 4.5.17 Linux x64; do not trust partial archives.
set -euo pipefail
umask 077
version=4.5.17
name="blender-$version-linux-x64.tar.xz"
expected_bytes=377826816
base=https://download.blender.org/release/Blender4.5
here="$(cd -- "$(dirname -- "$0")" && pwd)"
cache="$(mkdir -p -- "${1:-$HOME/.cache/virtual-pet/blender}" && cd -- "${1:-$HOME/.cache/virtual-pet/blender}" && pwd)"
install="$(mkdir -p -- "${2:-$HOME/.local/share/virtual-pet/blender}" && cd -- "${2:-$HOME/.local/share/virtual-pet/blender}" && pwd)"
archive="$cache/$name"
manifest="$cache/blender-$version.sha256"
stage=$(mktemp -d "$cache/.download.XXXXXXXX")
extract=''
cleanup(){ rm -rf -- "$stage"; if [[ -n "$extract" ]]; then rm -rf -- "$extract"; fi; }
trap cleanup EXIT
download(){ curl --fail --location --silent --show-error --retry 4 --retry-all-errors --connect-timeout 20 --max-time 600 "$1" --output "$2"; }
if [[ "${FMC_BLENDER_OFFLINE:-0}" != 1 ]]; then
  download "$base/blender-$version.sha256" "$stage/checksums"
  mv -f -- "$stage/checksums" "$manifest"
fi
[[ -f "$manifest" ]] || { echo 'Official checksum manifest missing' >&2; exit 1; }
sha=$(awk -v n="$name" '$2==n || $2=="*"n {print $1}' "$manifest")
[[ "$sha" =~ ^[0-9a-fA-F]{64}$ ]] || { echo 'Invalid or ambiguous checksum' >&2; exit 1; }
valid_archive(){ [[ -f "$1" ]] && [[ "$(stat -c %s -- "$1")" == "$expected_bytes" ]] && printf '%s  %s\n' "$sha" "$1" | sha256sum --check --status; }
if ! valid_archive "$archive"; then
  [[ "${FMC_BLENDER_OFFLINE:-0}" != 1 ]] || { echo 'Offline archive incomplete or invalid' >&2; exit 1; }
  download "$base/$name" "$stage/$name"
  valid_archive "$stage/$name" || { echo 'Downloaded archive failed size or SHA-256 verification' >&2; exit 1; }
  xz -t -- "$stage/$name"
  mv -f -- "$stage/$name" "$archive"
fi
python3 "$here/fmc-blender-preflight.py" --archive "$archive" --sha256 "$sha" --archive-only >&2
root="blender-$version-linux-x64"
extract=$(mktemp -d "$install/.extract.XXXXXXXX")
tar -xJf "$archive" --no-same-owner -C "$extract"
python3 "$here/fmc-blender-preflight.py" --binary "$extract/$root/blender" --version "$version" >&2
# Publish a new installation only after smoke succeeds, preserving previous directories.
ready=$(mktemp -d "$install/verified-$version.XXXXXXXX")
rmdir -- "$ready"
mv -- "$extract/$root" "$ready"
printf '%s\n' "$ready/blender"
