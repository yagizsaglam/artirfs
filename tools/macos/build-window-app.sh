#!/bin/bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PRESET="${1:-artirfs}"
BASE_URL="${ARTIRFS_BASE_URL:-https://artirfs.com}"

case "$PRESET" in
	artirfs)
		APP_NAME="artirfs"
		BUNDLE_ID="com.artirfs.app"
		URL="$BASE_URL/chat?app=1&amp;tabbed=1"
		WIDTH=1040
		HEIGHT=900
		MIN_WIDTH=420
		MIN_HEIGHT=560
		FLOATING=false
		BACKGROUND="#e9e6df"
		OUT="${ARTIRFS_OUT:-$HOME/Desktop/artirfs.app}"
		DEFAULT_LOGO="$REPO_ROOT/artirfs-logo-siyah-4k.png"
		TABS_XML="<key>ArtirfsTabs</key>
	<array>
		<dict><key>title</key><string>chat</string><key>url</key><string>$BASE_URL/chat?app=1&amp;tabbed=1</string></dict>
		<dict><key>title</key><string>paper</string><key>url</key><string>$BASE_URL/paper?app=1&amp;tabbed=1</string></dict>
		<dict><key>title</key><string>artirfs</string><key>url</key><string>$BASE_URL/?app=1&amp;tabbed=1</string></dict>
	</array>"
		;;
	chat)
		APP_NAME="chat"
		BUNDLE_ID="com.artirfs.chat"
		URL="${ARTIRFS_CHAT_URL:-$BASE_URL/chat?app=1}"
		WIDTH=460
		HEIGHT=680
		MIN_WIDTH=380
		MIN_HEIGHT=520
		FLOATING=true
		BACKGROUND="#e9e6df"
		OUT="${ARTIRFS_OUT:-$HOME/Desktop/chat.app}"
		DEFAULT_LOGO="$REPO_ROOT/tools/macos/icons/chat-1024.png"
		TABS_XML=""
		;;
	paper)
		APP_NAME="paper"
		BUNDLE_ID="com.artirfs.paper"
		URL="${ARTIRFS_PAPER_URL:-$BASE_URL/paper?app=1}"
		WIDTH=940
		HEIGHT=1000
		MIN_WIDTH=560
		MIN_HEIGHT=600
		FLOATING=false
		BACKGROUND="#f1f1ef"
		OUT="${ARTIRFS_OUT:-$HOME/Desktop/paper.app}"
		DEFAULT_LOGO="$REPO_ROOT/tools/macos/icons/paper-1024.png"
		TABS_XML=""
		;;
	*)
		echo "usage: $0 [artirfs|chat|paper]" >&2
		exit 1
		;;
esac

LOGO="${ARTIRFS_LOGO:-$DEFAULT_LOGO}"
if [ ! -f "$LOGO" ]; then
	echo "icon for $PRESET missing, falling back to artirfs-logo-siyah-4k.png" >&2
	LOGO="$REPO_ROOT/artirfs-logo-siyah-4k.png"
fi

WORK="$(mktemp -d /tmp/artirfs-window.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$WORK/App.iconset" "$WORK/app/Contents/MacOS" "$WORK/app/Contents/Resources"

for s in 16 32 128 256 512; do
	sips -z "$s" "$s" "$LOGO" --out "$WORK/App.iconset/icon_${s}x${s}.png" >/dev/null
	sips -z "$((s * 2))" "$((s * 2))" "$LOGO" --out "$WORK/App.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
sips -z 1024 1024 "$LOGO" --out "$WORK/App.iconset/icon_512x512@2x.png" >/dev/null
iconutil -c icns "$WORK/App.iconset" -o "$WORK/app/Contents/Resources/App.icns"

xcrun swiftc -O \
	-o "$WORK/app/Contents/MacOS/window-app" \
	"$REPO_ROOT/tools/macos/window-app.swift" \
	-framework Cocoa -framework WebKit

cat > "$WORK/app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleDisplayName</key>
	<string>$APP_NAME</string>
	<key>CFBundleExecutable</key>
	<string>window-app</string>
	<key>CFBundleIconFile</key>
	<string>App</string>
	<key>CFBundleIdentifier</key>
	<string>$BUNDLE_ID</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>$APP_NAME</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>0.2</string>
	<key>CFBundleVersion</key>
	<string>2</string>
	<key>LSMinimumSystemVersion</key>
	<string>11.0</string>
	<key>NSHighResolutionCapable</key>
	<true/>
	<key>ArtirfsTitle</key>
	<string>$APP_NAME</string>
	<key>ArtirfsURL</key>
	<string>$URL</string>
	$TABS_XML
	<key>ArtirfsWidth</key>
	<integer>$WIDTH</integer>
	<key>ArtirfsHeight</key>
	<integer>$HEIGHT</integer>
	<key>ArtirfsMinWidth</key>
	<integer>$MIN_WIDTH</integer>
	<key>ArtirfsMinHeight</key>
	<integer>$MIN_HEIGHT</integer>
	<key>ArtirfsFloating</key>
	<$FLOATING/>
	<key>ArtirfsBackground</key>
	<string>$BACKGROUND</string>
</dict>
</plist>
PLIST

rm -rf "$OUT"
mkdir -p "$(dirname "$OUT")"
cp -R "$WORK/app" "$OUT"
touch "$OUT"
codesign --force --sign - "$OUT" >/dev/null 2>&1 || true

if [ -z "${ARTIRFS_OUT:-}" ]; then
	/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$OUT" >/dev/null 2>&1 || true
fi

echo "$APP_NAME installed at $OUT"
