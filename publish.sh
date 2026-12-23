#!/usr/bin/env bash
set -euo pipefail
: "${FTP_HOST:?}" "${FTP_USER:?}" "${FTP_PASSWORD:?}"
: "${CALENDAR_PATH:?}"
# Always resolve the destination from the FTP root, even after a nested login.
remote=${REMOTE_PATH:-/}
remote="/${remote#/}"
if [[ ! $remote =~ ^/[a-zA-Z0-9._/-]*$ || "/$remote/" == */../* ]]; then
    echo 'Invalid REMOTE_PATH. Use letters, digits, dots, hyphens, underscores and slashes. Path segments must not equal ..' >&2
    exit 1
fi
test -s "$CALENDAR_PATH" || {
    echo "The calendar configuration is missing or empty." >&2
    exit 1
}
root=$(dirname "$(realpath "$0")")
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp -R "$root"/{index.html,app.js,style.css,proxy.php,apple-touch-icon.png,favicon.png,vendor,LICENSE} "$stage/"
cp "$CALENDAR_PATH" "$stage/calendar.json"
cd "$stage"
LFTP_PASSWORD="$FTP_PASSWORD" lftp --env-password -u "$FTP_USER" "ftp://$FTP_HOST" <<LFTP
set cmd:fail-exit yes
set net:max-retries 2
set ftp:ssl-force yes
set ftp:ssl-protect-data yes
cd "$remote" || mkdir -p "$remote"
cd "$remote"
put calendar.json
mirror --reverse --ignore-time --no-perms --exclude-glob calendar.json . .
bye
LFTP
