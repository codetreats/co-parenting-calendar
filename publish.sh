#!/usr/bin/env bash
set -euo pipefail
: "${FTP_HOST:?}" "${FTP_USER:?}" "${FTP_PASSWORD:?}"
: "${CALENDAR_PATH:?}" "${HTPASSWD_PATH:?}" "${HTPASSWD_REMOTE_PATH:?}"
# Always resolve the destination from the FTP root, even after a nested login.
remote=${REMOTE_PATH:-/}
remote="/${remote#/}"
if [[ ! $remote =~ ^/[a-zA-Z0-9._/-]*$ || "/$remote/" == */../* ]]; then
    echo 'Ungültiger REMOTE_PATH. Erlaubt sind Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich und Slash, ohne .. als Pfadsegment.' >&2
    exit 1
fi
if [[ ! $HTPASSWD_REMOTE_PATH =~ ^/[a-zA-Z0-9._/-]*\.htpasswd$ ]]; then
    echo 'HTPASSWD_REMOTE_PATH muss der absolute Serverpfad zur .htpasswd sein.' >&2
    exit 1
fi
test -s "$CALENDAR_PATH" && test -s "$HTPASSWD_PATH" || {
    echo 'Konfiguration oder Benutzerdatei fehlt oder ist leer.' >&2
    exit 1
}
root=$(dirname "$(realpath "$0")")
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
tar -C "$root" --exclude=.git --exclude=.idea --exclude=.env --exclude='.env.*' --exclude='*.ics' --exclude='*.pem' --exclude='*.key' --exclude=calendar.json --exclude=.htpasswd -cf - . | tar -C "$stage" -xf -
cp "$CALENDAR_PATH" "$stage/calendar.json"
cp "$HTPASSWD_PATH" "$stage/.htpasswd"
sed -i "s|__HTPASSWD_REMOTE_PATH__|$HTPASSWD_REMOTE_PATH|" "$stage/.htaccess"
cd "$stage"
LFTP_PASSWORD="$FTP_PASSWORD" lftp --env-password -u "$FTP_USER" "ftp://$FTP_HOST" <<LFTP
set cmd:fail-exit yes
set net:max-retries 2
set ftp:ssl-force yes
set ftp:ssl-protect-data yes
cd "$remote" || mkdir -p "$remote"
cd "$remote"
put .htaccess
put .htpasswd
put calendar.json
mirror --reverse --ignore-time --no-perms --exclude-glob .htaccess --exclude-glob .htpasswd --exclude-glob calendar.json . .
bye
LFTP
