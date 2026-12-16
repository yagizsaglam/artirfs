#!/bin/bash
# Safe local prompt for the DeepSeek API key.
# Uses a hidden native macOS dialog; never prints or logs the key.
set -euo pipefail

KEY_FILE="$HOME/.config/artirfs/deepseek.key"

KEY="$(osascript <<'OSA'
try
  return text returned of (display dialog "Enter your DeepSeek API key. It is hidden and will be saved only to ~/.config/artirfs/deepseek.key with mode 600." default answer "" with hidden answer with title "artirfs — DeepSeek API key" buttons {"Cancel", "Save"} default button "Save" cancel button "Cancel")
on error number -128
  return ""
end try
OSA
)"

if [ -z "$KEY" ]; then
	echo "cancelled"
	exit 1
fi

if [ "${#KEY}" -lt 20 ]; then
	osascript -e 'display dialog "That key looks too short. Nothing was saved." buttons {"OK"} default button "OK" with title "artirfs"'
	exit 1
fi

mkdir -p "$HOME/.config/artirfs"
umask 077
printf '%s' "$KEY" > "$KEY_FILE"
chmod 600 "$KEY_FILE"
unset KEY

osascript -e 'display dialog "DeepSeek key saved privately (mode 600). You can close this." buttons {"OK"} default button "OK" with title "artirfs"'
