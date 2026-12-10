#!/bin/sh
set -eu

case "$1" in
  local) exit 0 ;;
  ''|*[!0-9a-f]*) echo 'Expected a Git commit SHA' >&2; exit 1 ;;
esac

revision=$(printf '%.7s' "$1")
site_dir=$(dirname "$2")

# Give the whole web import graph fresh URLs. The scanner still imports from js/.
mkdir -p "$site_dir/js-$revision"
cp -R "$site_dir/js/." "$site_dir/js-$revision/"

sed -i \
  -e "s/<meta name=\"app-revision\" content=\"\">/<meta name=\"app-revision\" content=\"$revision\">/" \
  -e "s|href=\"css/\([a-z-]*\.css\)\"|href=\"css/\1?v=$revision\"|g" \
  -e "s|src=\"js/main.js\"|src=\"js-$revision/main.js\"|" \
  "$2"
