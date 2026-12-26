# vendor/alphatab

Liest Guitar-Pro- und MusicXML-Dateien und zeichnet Noten und Tabulatur
(Werkzeug `#/werkzeug/noten`).

| Datei | Herkunft im npm-Paket | SHA-256 |
| --- | --- | --- |
| `alphatab.core.min.js` | `dist/alphaTab.core.min.mjs` | `bc8aa20762f4802d19a09b9864ca5ef27e98ce2586a318f7c03a9f7b479c4934` |
| `bravura.woff2` | `dist/font/Bravura.woff2` | `181e0e7c4889f9ad57dde0a11988fa61b941617aa499ecdb9dfd4713896c2b19` |

- **Quelle:** https://github.com/CoderLine/alphaTab, npm-Paket `@coderline/alphatab`
- **Version:** 1.9.0. Beide Dateien sind unverändert, nur umbenannt: `.js` statt
  `.mjs`, weil nicht jeder Webserver `.mjs` als JavaScript ausliefert.
- **Lizenzen:** alphaTab MPL 2.0 (`LICENSE`), Bravura SIL OFL 1.1
  (`LICENSE-bravura.txt`). Die MPL gilt dateiweise: Wer `alphatab.core.min.js`
  ändert, muss die Änderung unter der MPL offenlegen. Der übrige Code der App
  bleibt davon unberührt.
- **Hinweis „♪ alphaTab.net“:** alphaTab setzt ihn in Stücke ab elf Takten. Er
  muss sichtbar bleiben; entfernen, verdecken oder beschneiden braucht die
  Erlaubnis des Projekts (https://alphatab.net/docs/attribution).

**Nicht übernommen:** Synthesizer-Soundfont, Worker, Worklet. Gespielt wird über
den Audio-Kern der App (`js/partitur.js` → `js/audio/`).

**Nicht in der `SHELL` von `sw.js`** (1,5 MB bei jedem Release). Der Service
Worker legt beide Dateien beim ersten Öffnen in den Cache.

**Größe:** Die Datei liegt über der Grenze von 1 MB je Datei und steht deshalb
mit eigener Grenze in `DATEI_AUSNAHMEN` (`scripts/validate.py`).

**Aktualisieren:** Dateien aus dem npm-Paket kopieren, Version und Prüfsummen
nachziehen, `node scripts/pruefe_partitur.mjs` laufen lassen, das Werkzeug im
Browser öffnen, `CACHE` in `sw.js` erhöhen.
