#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo 'Install Node.js 20+ from https://nodejs.org/'; exit 1; }
printf 'Open http://127.0.0.1:4173 in your browser\n'
exec node server.mjs
