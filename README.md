# Co-Parenting Calendar

See who’s looking after the children, when care changes hands and where a gap
needs attention. This self-hosted, read-only calendar combines three Google
Calendar feeds in one scrollable view. Edit events in Google Calendar and
reload the page to see the changes.

![Four weeks of fictional childcare schedules in April 2026, with a coverage gap on Friday, April 17](docs/calendar.png)

*The screenshot uses fictional events. The interface is in German. Blue, pink
and green represent the father, mother and other caregivers in this example.
“Alle” means all children.*

## Reading the schedule

- **Handoffs and overlaps.** Each column shows a full day. Simultaneous events
  appear side by side in configuration order. Select an event to see its title,
  calendar and exact times.
- **Recurring care.** Regular occurrences appear at half opacity. One-off
  events and individually edited occurrences stay fully opaque.
- **Coverage gaps.** A yellow warning marks more than one hour between events
  with no care scheduled on any calendar. Select it to see the interval.
  The check includes hidden calendars and does not assess each child separately.
- **Navigation.** Select a week number such as `KW16` to share a link to that
  week. Use the arrows to change months or select the month to return to today.
  The checkboxes filter the view without changing your calendars.

## Getting started

You need three Google Calendar iCal feeds and an HTTPS server running PHP 8
with cURL. The included deployment script uses Bash, lftp, explicit FTP over
TLS and Apache 2.4 with `.htaccess` support. The browser loads the bundled
ical.js library locally. There is no JavaScript build step.

1. Copy the [example configuration](SPEC.md#configuration) into a file named
   `calendar.json` outside the repository. Set the three calendar names,
   colors and feed URLs. Start with test calendars.
2. Create an Apache password file outside the repository. Set the
   [deployment variables](SPEC.md#ftp), then run `./publish.sh`.
3. [Verify access controls](SPEC.md#verify-access-before-using-real-data)
   before switching to private feeds. For container deployments, see the
   [Docker instructions](SPEC.md#docker).

**Privacy:** Keep private iCal URLs and password files out of version control.
Everyone who can access the proxy can read the full contents of all three
feeds, including details that the calendar view does not display.

## License

The application is available under the [MIT License](LICENSE).
The bundled [ical.js](vendor/ical.min.js) library has its own
[Mozilla Public License 2.0](vendor/ical.LICENSE).
