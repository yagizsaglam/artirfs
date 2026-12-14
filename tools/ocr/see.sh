#!/bin/bash
DIR="$(cd "$(dirname "$0")" && pwd)"
CACHE="$HOME/.artirfs/bin"
BIN="$CACHE/artirfs-see"
mkdir -p "$CACHE"

if [ ! -x "$BIN" ] || [ "$DIR/see.swift" -nt "$BIN" ]; then
	swiftc -O "$DIR/see.swift" -o "$BIN" 2>/dev/null || true
fi

for f in "$@"; do
	echo "=== $(basename "$f") ==="
	if [ -x "$BIN" ]; then
		"$BIN" "$f" 2>/dev/null || tesseract "$f" stdout -l eng 2>/dev/null || echo "SEE_ERROR: could not read $f"
	else
		tesseract "$f" stdout -l eng 2>/dev/null || echo "SEE_ERROR: could not read $f"
	fi
done
