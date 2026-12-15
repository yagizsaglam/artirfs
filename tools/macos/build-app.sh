#!/bin/bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOGO="${1:-$REPO_ROOT/artirfs-logo-siyah-4k.png}"
OUT="$HOME/Desktop/artirfs.app"

WORK="$(mktemp -d /tmp/artirfs-build.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$WORK/Artirfs.iconset" "$WORK/app/Contents/MacOS" "$WORK/app/Contents/Resources"

for s in 16 32 128 256 512; do
	sips -z "$s" "$s" "$LOGO" --out "$WORK/Artirfs.iconset/icon_${s}x${s}.png" >/dev/null
	sips -z "$((s * 2))" "$((s * 2))" "$LOGO" --out "$WORK/Artirfs.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
sips -z 1024 1024 "$LOGO" --out "$WORK/Artirfs.iconset/icon_512x512@2x.png" >/dev/null
iconutil -c icns "$WORK/Artirfs.iconset" -o "$WORK/app/Contents/Resources/Artirfs.icns"

cat > "$WORK/app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleDisplayName</key>
	<string>artirfs</string>
	<key>CFBundleExecutable</key>
	<string>launcher</string>
	<key>CFBundleIconFile</key>
	<string>Artirfs</string>
	<key>CFBundleIdentifier</key>
	<string>com.artirfs.launcher</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>artirfs</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>0.1</string>
	<key>CFBundleVersion</key>
	<string>1</string>
	<key>LSMinimumSystemVersion</key>
	<string>11.0</string>
	<key>NSHighResolutionCapable</key>
	<true/>
</dict>
</plist>
PLIST

cat > "$WORK/app/Contents/MacOS/launcher" <<'LAUNCHER'
#!/bin/bash
PROJECT_DIR="$HOME/Projects/artirfs-deepseek"
OPENCODE_BIN="$HOME/.opencode/bin/opencode"

tmp="$(mktemp -t artirfs-launch)"
{
	printf '#!/bin/bash\n'
	printf 'cd "%s" || exit 1\n' "$PROJECT_DIR"
	if [ "$#" -gt 0 ]; then
		SEE_SH="$PROJECT_DIR/tools/ocr/see.sh"
		promptfile="$(mktemp -t artirfs-prompt)"
		imgs=()
		msg="You dropped these files onto the Artirfs app for me to see:"
		for f in "$@"; do
			msg="$msg \"$f\""
			case "${f##*.}" in
				png|jpg|jpeg|heic|gif|webp|bmp|tif|tiff) imgs+=("$f") ;;
			esac
		done
		if [ "${#imgs[@]}" -gt 0 ] && [ -f "$SEE_SH" ]; then
			seen="$(bash "$SEE_SH" "${imgs[@]}" 2>/dev/null | head -c 8000)"
			if [ -n "$seen" ]; then
				msg="$msg
Here is the text extracted from the images with the see tool:
$seen"
			fi
		fi
		printf '%s' "$msg" > "$promptfile"
		printf 'exec "%s" --prompt "$(cat "%s")"\n' "$OPENCODE_BIN" "$promptfile"
	else
		printf 'exec "%s"\n' "$OPENCODE_BIN"
	fi
} > "$tmp"
chmod +x "$tmp"

if [ "$ARTIRFS_DRY_RUN" = "1" ]; then
	cat "$tmp"
	rm -f "$tmp"
	exit 0
fi

osascript <<OSA
tell application "Terminal"
	activate
	do script "exec '$tmp'"
end tell
OSA
LAUNCHER
chmod +x "$WORK/app/Contents/MacOS/launcher"

rm -rf "$OUT"
cp -R "$WORK/app" "$OUT"
touch "$OUT"

/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$OUT" >/dev/null 2>&1 || true

echo "artirfs app installed at $OUT"
