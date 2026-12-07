#!/usr/bin/env bash

load_env_file() {
  local env_file="$1"
  local node_bin

  if [[ ! -f "$env_file" ]]; then
    echo "ERROR: environment file $env_file not found."
    exit 1
  fi

  node_bin="$(type -P node || type -P node.exe || true)"
  if [[ -z "$node_bin" ]]; then
    echo "ERROR: node not found."
    exit 1
  fi

  # Parse key/value pairs without shell-sourcing the environment file.
  while IFS= read -r env_line; do
    [[ -z "$env_line" ]] && continue
    export "$env_line"
  done < <(ENV_FILE_PATH="$env_file" "$node_bin" - <<'NODE'
const fs = require('fs')
const content = fs.readFileSync(process.env.ENV_FILE_PATH, 'utf8')

for (const rawLine of content.split(/\r?\n/)) {
  const line = rawLine.trim()
  if (!line || line.startsWith('#')) continue

  const index = line.indexOf('=')
  if (index === -1) continue

  const key = line.slice(0, index).trim()
  let value = line.slice(index + 1)

  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1)
  }

  console.log(`${key}=${value}`)
}
NODE
)
}
