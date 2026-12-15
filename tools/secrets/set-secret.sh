#!/bin/bash
set -euo pipefail

# usage: set-secret.sh KEY_NAME
# Prompts for a secret value (input hidden), stores it as KEY_NAME=VALUE in /etc/artirfs.env.
# Run it on the server yourself: ssh artirfs 'bash /home/artirfs/artirfs/tools/secrets/set-secret.sh TURNSTILE_SECRET_KEY'
# The secret never appears in chat, logs, or the repo (R15).

KEY_NAME="${1:?usage: set-secret.sh KEY_NAME}"
ENV_FILE="/etc/artirfs.env"

if [ ! -f "$ENV_FILE" ]; then
	echo "env file $ENV_FILE not found" >&2
	exit 1
fi

printf "%s value: " "$KEY_NAME" >&2
IFS= read -rs VALUE || exit 1
printf "\n" >&2

if [ -z "$VALUE" ]; then
	echo "empty value — not saved" >&2
	exit 1
fi

if grep -q "^${KEY_NAME}=" "$ENV_FILE"; then
	sed -i "s|^${KEY_NAME}=.*|${KEY_NAME}=${VALUE}|" "$ENV_FILE"
else
	printf '%s=%s\n' "$KEY_NAME" "$VALUE" >> "$ENV_FILE"
fi
chmod 600 "$ENV_FILE"
echo "saved ${KEY_NAME} (value not printed)" >&2
