# Co-Parenting Calendar

This self-hosted application displays childcare arrangements from three Google
Calendars. The interface, date formats and example calendar labels are in German.
The front end uses HTML, CSS, JavaScript and a local copy of ical.js 2.2.1.
A PHP proxy fetches the read-only ICS feeds.

## Configuration

Keep `calendar.json` outside the repository. Replace the sample URLs with the
Google Calendar iCal addresses. The `calendar` array must contain exactly three
entries. Their order determines the left-to-right order of overlapping events.

```json
{
  "kids": ["Lea", "Mia", "Ben"],
  "all_kids": "Alle",
  "calendar": [
    {"name": "Vater", "url": "https://calendar.google.com/calendar/ical/VATER/public/basic.ics", "color": "#4285F4"},
    {"name": "Mutter", "url": "https://calendar.google.com/calendar/ical/MUTTER/public/basic.ics", "color": "#E91E63"},
    {"name": "Sonstige", "url": "https://calendar.google.com/calendar/ical/SONSTIGE/public/basic.ics", "color": "#4CAF50"}
  ]
}
```

The optional `kids` array lists all children. The `all_kids` string represents
the entire group in event titles. These fields provide context for scheduling
tools. The calendar displays each event’s original `SUMMARY` and checks coverage
across calendars without interpreting individual names.

The proxy reads `calendar.json` from its own directory on the server.
`proxy.php` returns the calendar names and colors. Requests such as
`proxy.php?id=0` return the full ICS feed for the zero-based calendar index.
Only configured HTTPS URLs on `calendar.google.com` are accepted.

Treat private iCal URLs as credentials. Anyone with access to the proxy can
read the complete contents of all three calendars. Use dedicated calendars
and protect the application with authentication.

## Calendar view

- The scrollable timeline spans one year before today through two years
  after today, including the full weeks at both ends. Each row runs from
  Monday to Sunday. About four to five weeks fit on screen.
- The previous week appears above the current week on initial load. Select
  the ISO week number below the year to share a link such as `#2026-KW53`.
  Opening the link focuses that week. The fixed-width month and year label
  follows the visible weeks. Select it to return to today. The arrows move
  one calendar month at a time. These controls reload the target week’s URL.
- Each day runs from midnight to midnight in the browser’s local time zone.
  All-day events fill the entire day and have an exclusive end date.
  Multi-day events split at midnight.
- Overlapping events appear side by side in their calendar colors. Tap an
  event to see the full title, time range and calendar. Regular occurrences
  of recurring events use 50% opacity. Individual events and recurrence
  exceptions with a `RECURRENCE-ID` remain fully opaque.
- All calendars are visible on load. Toggle the checkboxes to hide or show
  individual calendars. Visible events resize without moving the scroll position.
- A warning marks gaps longer than one hour between events, including gaps
  across midnight. Tap it to see the interval. Hidden calendars still count
  towards coverage. The check excludes time before the first event and after
  the last. If any feed fails to load, the legend identifies the affected
  calendar and gap detection is disabled.

## Deployment

Use HTTPS, Apache 2.4 with `.htaccess` support and `AllowOverride AuthConfig`,
and PHP 8 with cURL. The supplied `.htaccess` is a template. Replace its
`AuthUserFile` placeholder with the absolute path visible to Apache.

### FTP

Install lftp with `sudo apt install lftp` on Ubuntu 24.04. The server must
support explicit FTP over TLS. Export the following variables and run
`./publish.sh` from the project directory.

| Variable | Value |
| --- | --- |
| FTP_HOST | FTP hostname without a protocol prefix |
| FTP_USER | FTP username |
| FTP_PASSWORD | FTP password |
| REMOTE_PATH | Destination relative to the FTP root, such as `calendar` or `/calendar`. Defaults to `/` |
| CALENDAR_PATH | Local path to the external `calendar.json` |
| HTPASSWD_PATH | Local path to the Apache password file in htpasswd format |
| HTPASSWD_REMOTE_PATH | Absolute path to the deployed `.htpasswd` as seen by Apache |

For example, if the FTP root maps to `/var/www/html` and `REMOTE_PATH=calendar`,
set `HTPASSWD_REMOTE_PATH=/var/www/html/calendar/.htpasswd`. Ask your hosting
provider for the mapping if needed. Update both paths when moving the site.
An incorrect password file path can prevent login.

The script prepares a temporary copy, fills in the Apache path and creates
the destination directory if needed. It uploads the access controls before
the calendar data. Unrelated files already on the server remain in place.

### Docker

For a manual deployment to a container named `app`, prepare the application
files, `calendar.json` and `.htpasswd` in a temporary directory. If the server
already handles authentication, omit the template `.htaccess` and retain any
existing access controls. Use `docker cp` to copy the directory contents to
`app:/var/www/html/betreuung`. The parent directory must exist. If using the
template, set `AuthUserFile` to `/var/www/html/betreuung/.htpasswd`.

### Verify access before using real data

Test with sample data. Unauthenticated requests to the site and proxy must
return HTTP 401. Direct requests for `calendar.json` and `.htpasswd` must be
blocked even after login. If Apache ignores `.htaccess`, configure equivalent
access rules on the server before uploading private data.
