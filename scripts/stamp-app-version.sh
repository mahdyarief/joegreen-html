#!/bin/sh
set -eu

case "$1" in
  local) exit 0 ;;
  ''|*[!0-9a-f]*) echo 'Expected a Git commit SHA' >&2; exit 1 ;;
esac

version=$(printf '%.7s' "$1")
site_dir=$(dirname "$2")

# Give the whole web import graph fresh URLs. The scanner still imports from js/.
mkdir -p "$site_dir/js-$version"
cp -R "$site_dir/js/." "$site_dir/js-$version/"

sed -i \
  -e "s/<meta name=\"app-version\" content=\"local\">/<meta name=\"app-version\" content=\"$version\">/" \
  -e "s|href=\"css/\([a-z-]*\.css\)\"|href=\"css/\1?v=$version\"|g" \
  -e "s|src=\"js/main.js\"|src=\"js-$version/main.js\"|" \
  "$2"
