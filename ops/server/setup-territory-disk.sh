#!/bin/bash
set -euo pipefail
# Artirfs territory disk quota: put /var/lib/artirfs-web on a 512 MiB ext4 loop image.
# Idempotent. Keeps the old directory at /var/lib/artirfs-web.quota-old as rollback.
SIZE_MB="${ARTIRFS_TERRITORY_DISK_MB:-512}"
IMG=/var/lib/artirfs-web.img
MOUNT=/var/lib/artirfs-web
TMP=/mnt/artirfs-web-new
BACKUP=/var/backups/artirfs

if mountpoint -q "$MOUNT"; then
  echo "territory disk already mounted at $MOUNT"
  df -h "$MOUNT" | tail -1
  exit 0
fi
if [ "$(id -u)" -ne 0 ]; then echo "run as root"; exit 1; fi
if [ ! -d "$MOUNT" ]; then echo "missing $MOUNT"; exit 1; fi
if [ -e "$IMG" ]; then echo "refusing: $IMG already exists but $MOUNT is not mounted"; exit 1; fi
mkdir -p "$BACKUP" "$TMP"
systemctl stop artirfs-web || true
if [ -f "$MOUNT/artirfs.db" ]; then
  sqlite3 "$MOUNT/artirfs.db" ".backup '$BACKUP/pre-territory-quota-$(date +%Y%m%d-%H%M%S).db'"
fi
dd if=/dev/zero of="$IMG" bs=1M count="$SIZE_MB" status=none
chmod 600 "$IMG"
mkfs.ext4 -F -q "$IMG"
mount -o loop,noatime "$IMG" "$TMP"
cp -a "$MOUNT/." "$TMP/"
chown -R artirfsweb:artirfsweb "$TMP"
sync
umount "$TMP"
rmdir "$TMP"
mv "$MOUNT" "${MOUNT}.quota-old"
mkdir -p "$MOUNT"
chown artirfsweb:artirfsweb "$MOUNT"
chmod 750 "$MOUNT"
mount -o loop,noatime "$IMG" "$MOUNT"
if ! grep -q "^$IMG " /etc/fstab; then
  echo "$IMG $MOUNT ext4 loop,defaults,noatime 0 2" >> /etc/fstab
fi
if [ -f /etc/systemd/system/artirfs-web.service ]; then
  systemctl start artirfs-web
  sleep 2
  systemctl is-active artirfs-web
fi
df -h "$MOUNT" | tail -1
find "$MOUNT" -maxdepth 2 -printf '%u:%g %p\n' | head -10
