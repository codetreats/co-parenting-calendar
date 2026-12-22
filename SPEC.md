# Betreuungskalender

Die eigenständige [Anleitung für Kalenderänderungen](KALENDER-KI.md)
beschreibt die Felder `kids` und `all_kids` für die KI. Die Webansicht verwendet
weiterhin die Titel aus den Kalendern.

## Daten und Zugriff

Drei Google-Kalender liefern ICS-Daten ohne zusätzliche Anmeldung. Die externe
Datei `calendar.json` enthält unter `calendar` genau drei Einträge. Ihre Reihenfolge
bestimmt die Anordnung überlappender Termine von links nach rechts.
Die Beispiel-URLs durch die jeweiligen Google-iCal-Adressen ersetzen.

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

Die Oberfläche verwendet HTML, CSS und JavaScript mit lokal eingebundenem
ical.js 2.2.1. Der PHP-Proxy liest die Konfiguration aus demselben Verzeichnis.
Er liefert Namen und Farben sowie je nach Kalenderindex den vollständigen
ICS-Feed. Er akzeptiert ausschließlich konfigurierte HTTPS-Adressen auf
`calendar.google.com`. Alle angemeldeten Benutzer können sämtliche Inhalte
dieser Kalender lesen. Deshalb nur dafür bestimmte Kalender verwenden.

## Ansicht

- Ein Warnsymbol markiert Lücken von mehr als einer Stunde zwischen
  Betreuungsterminen, auch über Mitternacht. Antippen zeigt den Zeitraum.
  Die Prüfung berücksichtigt auch ausgeblendete Kalender und entfällt bei
  Ladefehlern. Vor dem ersten und nach dem letzten Termin gibt es keine Warnung.

- Beim Laden sind alle Kalender sichtbar. Mit den Checkboxen neben den Namen
  lassen sich Kalender einzeln aus- und einblenden. Die sichtbaren Termine
  teilen sich den verfügbaren Platz neu auf. Die Scrollposition bleibt erhalten.

- Alle Wochen von einem Jahr vor heute bis zwei Jahre nach heute werden
  einschließlich der Randwochen auf einer scrollbaren Seite dargestellt.
- Montag bis Sonntag stehen nebeneinander. Die Ansicht zeigt ungefähr vier
  bis fünf Wochen. Beim Öffnen steht die Vorwoche über der aktuellen Woche.
  Ein Klick auf die ISO-Kalenderwoche (z. B. `KW01`) unter der Jahreszahl
  setzt einen teilbaren Anker wie `#2026-KW53`. Beim Öffnen ersetzt diese
  Woche die heutige Woche als Ziel. Die Pfeile wechseln um einen Kalendermonat.
  Die Anzeige mit fester Breite zeigt Monat und Jahr der Ansicht. Ein Klick
  darauf führt zurück zu heute. Beide Pfeile und die Monatsanzeige laden die
  Seite mit dem KW-Anker der Zielwoche neu.
- Die Tageshöhe entspricht 00 bis 24 Uhr in der lokalen Browserzeit.
  Ganztägige Termine füllen den Tag aus. Mehrtägige Termine werden an
  Mitternacht geteilt. Das Enddatum ganztägiger Einträge ist exklusiv.
- Überschneidungen stehen nebeneinander. Die Farbe bezeichnet den Kalender.
  Der Titel aus SUMMARY enthält die Kindernamen. Antippen öffnet den
  vollständigen Titel mit Zeitraum und Kalender, auch bei sehr kleinen
  Blöcken auf Smartphones.
- Reguläre Serientermine erscheinen mit 50 % Deckkraft. Einzeltermine und
  separat gespeicherte Serienausnahmen (`RECURRENCE-ID`) bleiben vollständig
  deckend. Ladefehler erscheinen
  je Kalender in der Legende.

## Veröffentlichung

Vorausgesetzt werden HTTPS, Apache 2.4 mit aktivem `.htaccess` und
`AllowOverride AuthConfig`, PHP 8 mit cURL.

### Docker

`CALENDAR_PATH` und `HTPASSWD_PATH` auf die lokalen Dateien setzen und
`./publish-docker.sh` ausführen. Das Skript kopiert die Anwendung mit
`docker cp` in den Container `app` nach `/var/www/html/betreuung`.
Das übergeordnete Verzeichnis `/var/www/html` muss existieren.
Das Skript kopiert die Benutzerdatei nach `/var/www/html/betreuung/.htpasswd`.
Es überspringt `.htaccess` und lässt eine vorhandene Datei im Container unverändert.
Der Webserver muss den Zugriff auf die Anwendung schützen und direkte
Abrufe von `calendar.json` und `.htpasswd` sperren.

### FTP

Für FTP ist explizites TLS erforderlich. Das Zielverzeichnis wird bei Bedarf angelegt.
Unter Ubuntu 24.04 lässt sich lftp mit `sudo apt install lftp` installieren.

Die folgenden Umgebungsvariablen setzen und `./publish-ftp.sh` ausführen. `publish.sh` bleibt als identische Kopie erhalten.

| Variable | Bedeutung |
| --- | --- |
| FTP_HOST | FTP-Hostname ohne Protokoll |
| FTP_USER | FTP-Benutzername |
| FTP_PASSWORD | FTP-Passwort |
| REMOTE_PATH | Zielordner ab FTP-Root, z. B. kalender oder /kalender. Ohne Angabe gilt / |
| CALENDAR_PATH | Lokaler Pfad zur externen calendar.json |
| HTPASSWD_PATH | Lokaler Pfad zur Benutzerdatei im Apache-htpasswd-Format |
| HTPASSWD_REMOTE_PATH | Absoluter Dateisystempfad aus Apache-Sicht, z. B. /var/www/html/kalender/.htpasswd |

Um den absoluten Pfad vor der ersten Veröffentlichung zu ermitteln, die
`path.php` einzeln in den Zielordner hochladen und im Browser aufrufen.
Die erste Zeile zeigt das Verzeichnis auf dem Server, die zweite den Wert
für `HTPASSWD_REMOTE_PATH`. Nach der Veröffentlichung gilt der
Anmeldeschutz auch für `path.php`. Ein falscher Pfad in einer bereits aktiven
`.htaccess` kann die Anmeldung und damit den Aufruf verhindern.

Das Skript erstellt eine temporäre Kopie ohne `.git`, setzt den Serverpfad
in der kopierten `.htaccess` ein und lädt den Zugriffsschutz vor den
Kalenderdaten hoch. Alle Dateien landen im gewählten Zielordner.
Bei `REMOTE_PATH=kalender` liegt die Benutzerdatei unter `/kalender/.htpasswd`
im FTP-Dateisystem. Entspricht der FTP-Root auf dem Server `/var/www/html`,
lautet der passende Wert `HTPASSWD_REMOTE_PATH=/var/www/html/kalender/.htpasswd`.
Dieser Wert wird nur für Apaches `AuthUserFile` verwendet. Bei einem Wechsel des
Zielordners muss er ebenfalls angepasst werden.
Fremde Dateien auf dem Server bleiben erhalten. Die Vorlage im Repository
enthält einen Platzhalter und ist erst nach dem Ersetzen einsatzbereit.

Vor dem ersten Einsatz mit echten Daten den Zugriffsschutz mit Testdaten
prüfen. Ohne Anmeldung müssen Website und Proxy HTTP 401 liefern.
Direkte Anfragen an `calendar.json` und `.htpasswd` müssen auch nach
Anmeldung gesperrt bleiben. Bei deaktivierter Auswertung der `.htaccess`
fehlt dieser Schutz.
