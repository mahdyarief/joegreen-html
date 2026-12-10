#!/bin/sh
set -eu

case "$1" in
  local) exit 0 ;;
  ''|*[!0-9a-f]*) echo 'Expected a Git commit SHA' >&2; exit 1 ;;
esac

version=$(printf '%.7s' "$1")
sed -i "s/<meta name=\"app-version\" content=\"local\">/<meta name=\"app-version\" content=\"$version\">/" "$2"
