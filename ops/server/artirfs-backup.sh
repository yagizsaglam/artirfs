#!/bin/bash
set -e
BACKUP_DIR=/var/backups/artirfs
mkdir -p "$BACKUP_DIR"
sqlite3 /var/lib/artirfs-web/artirfs.db ".backup \"$BACKUP_DIR/db-$(date +%Y%m%d).db\""
find "$BACKUP_DIR" -name "db-*.db" -mtime +14 -delete
chmod 600 "$BACKUP_DIR"/db-*.db
