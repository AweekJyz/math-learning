#!/bin/zsh
set -eu
here="$(cd -- "$(dirname -- "$0")" && pwd)"
exec /usr/bin/swift "$here/board-ocr.swift" "$@"
