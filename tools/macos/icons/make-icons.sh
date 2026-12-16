#!/bin/bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ ! -x "$CHROME" ]; then
	echo "Google Chrome not found at $CHROME" >&2
	exit 1
fi

PROFILE="$(mktemp -d /tmp/artirfs-icons-chrome.XXXXXX)"
trap 'rm -rf "$PROFILE"' EXIT

LOGO_SRC="$DIR/../../../artirfs-logo-acik-4k.png"
LOGO_SMALL="$PROFILE/logo-1024.png"
sips -z 1024 1024 "$LOGO_SRC" --out "$LOGO_SMALL" >/dev/null
xcrun swift "$DIR/make-glyph.swift" "$LOGO_SMALL" "$DIR/glyph-1024.png"

for name in chat paper; do
	"$CHROME" \
		--headless=new \
		--disable-gpu \
		--hide-scrollbars \
		--allow-file-access-from-files \
		--force-device-scale-factor=1 \
		--window-size=1024,1024 \
		--default-background-color=00000000 \
		--user-data-dir="$PROFILE" \
		--screenshot="$DIR/$name-1024.png" \
		"file://$DIR/$name.html" >/dev/null 2>&1
	echo "$name-1024.png:"
	sips -g pixelWidth -g pixelHeight "$DIR/$name-1024.png" | tail -2
done
