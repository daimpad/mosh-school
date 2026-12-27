<div align="center">

# 🤘 ZERRER

**Extreme Metal spielen lernen — Riff für Riff, direkt im Browser.**

Gitarre · Bass · Schlagzeug · Gesang — für Hardcore, Metalcore, Thrash, Death, Black & Doom.

[![Live Demo](https://img.shields.io/badge/live-zerrer.org-5b16a8?style=for-the-badge&logo=firefoxbrowser&logoColor=white)](https://zerrer.org/)

![Code: MIT](https://img.shields.io/badge/Code-MIT-24bd47?style=flat-square)
![Inhalte: CC BY-NC 4.0](https://img.shields.io/badge/Inhalte-CC%20BY--NC%204.0-1568ad?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-offline--f%C3%A4hig-750787?style=flat-square)
![Buildfrei](https://img.shields.io/badge/Build-none-333?style=flat-square)
![Vanilla JS](https://img.shields.io/badge/Vanilla-JS%20ESM-f7df1e?style=flat-square&logo=javascript&logoColor=black)
![Sprache](https://img.shields.io/badge/Sprache-Deutsch-5b16a8?style=flat-square)

`No Ads` · `No Cookies` · `No Influencer-BS` · `Kein Platz für Faschos` · 🏳️‍🌈 *Queer willkommen*

</div>

---

## Was ist das?

**ZERRER** ist eine clientseitige Lern-App fürs Spielen von Extreme-Metal-Instrumenten —
vom ersten Powerchord bis zum Blastbeat. Sie läuft **komplett auf deinem Gerät**: kein Login,
kein Konto, keine Server-Komponente. Der Fortschritt lebt im `localStorage`, offline
funktioniert alles. Hinter dem Namen steht außerdem ein **Kollektiv**, das Shows im Raum
Köln/Bonn organisiert und durchführt (`#/kollektiv`, `#/shows`).

> Rein statisch, **buildfrei**: HTML/CSS/JS als ES-Module, keine Bundler, keine
> Laufzeit-Abhängigkeiten. Inhalte kommen aus JSON, sichtbare Texte laufen durch eine kleine i18n-Schicht.

**Zum Datenschutz, genau:** ZERRER setzt keine Cookies, bindet keine Werbenetzwerke ein und legt
kein Nutzerprofil an. Für eine anonyme Reichweitenmessung ist
[GoatCounter](https://www.goatcounter.com/) eingebunden — beim normalen Besuch die **einzige** Ausnahme vom Grundsatz,
keine Ressourcen von externen Anbietern zu laden. Schriften, Icons und Bibliotheken liegen alle
lokal im Repo. Nachzulesen in der [Datenschutzerklärung](https://zerrer.org/#/datenschutz).

Ausführlicher — was ZERRER kann, wofür es taugt, für wen es gedacht ist und was es
ausdrücklich **nicht** ist: [`docs/ueber-zerrer.md`](docs/ueber-zerrer.md).

## In Zahlen

| | |
| --- | --- |
| **552** Bausteine | über 66 Inhaltsdateien, 4 Instrumente + 5 Querschnitts-Domänen |
| **288** Fehlerbilder | Trainer-Layer: typische Fehler als Diagnose |
| **41** Trainingseinheiten | kuratierte Sitzungen (Erwärmung → Hauptteil → Ausklang) |
| **16** Genres | von Hardcore bis Noise Rock |
| **919** SVG-Grafiken | 840 Motive (552 Bausteine + 288 Fehlerbilder) + 79 Lehrgrafiken, alle deterministisch erzeugt |
| **16** Werkzeuge | die klingenden auf einem gemeinsamen, DOM-freien Audio-Kern |

## Features

| | |
| --- | --- |
| 🎸 **Vier Instrumente** | Gitarre, Bass, Schlagzeug, Gesang — je nach Könnensstufe (Einsteiger → Fortgeschritten → Profi). |
| 🔥 **Genre-Achse** | Hardcore, Metalcore, Thrash, Death, Black, Doom, Crust, Grindcore, Powerviolence, Sludge, Deathcore, Djent, Stoner/Post-Metal, Screamo, Mathcore, Noise Rock. |
| 🧭 **Nach Tätigkeit geordnet** | Lernen · Üben · Songwriting · Experimentieren — Werkzeuge tauchen dort auf, wo man sie braucht. |
| 🛠️ **Werkzeuge** | Metronom mit Tempo-Ramp, Stimmgerät (deckt den ganzen Tuning-Pool ab, bis hinunter zu 27,5 Hz), Play-along-Loops, Pattern-Bibliothek, „Töne & Akkorde“ (Musiktheorie zum Hören und Bauen, mit Hörtest), Griffbrett für Skalen und Akkorde, ASCII-Tabulatur, Guitar-Pro-Dateien als Noten und Tab mit Mitspiel-Tempo, Zeitlupe für eigene Aufnahmen (langsamer bei gleicher Tonhöhe), Gear-Explorer, Verstärker-Simulator mit High-Gain-Aufnahmen (auch für die eigene Gitarre), Pedalboard- & Amp/Box-Baukasten, Song-Struktur, Riff- & Mehrspur-Recorder. |
| 🎛️ **Zerr-Labor** | Zehn Zerrkennlinien und fünf synthetisierte Boxen-Impulsantworten — hörbar **und** sichtbar als Übertragungskurve. Als Signal fünf Clips aus echten Gitarren-Einzeltönen im Direktsignal (ohne Verstärker, ohne Zerre): Chugs, Anschlagsdynamik, Powerchord, stehender Ton, hohe Lage. |
| 🩺 **Trainer-Layer** | Typische Fehlerbilder als Diagnose — mit abstrakten, monochromen SVG-Grafiken. |
| 🖼️ **Shows** | Vergangene Abende des Kollektivs (`#/shows`), dokumentiert über ihre Flyer — ein Mikro-CMS aus zwei Orten: `data/shows.json` und `images/shows/`, beides über die GitHub-Weboberfläche pflegbar, ohne Build-Schritt. |
| ✍️ **Editor im Browser** | Unter `#/shows/login` ein Formular für eine Show: Markdown-Text, Flyer-Bild wird im Browser auf Zielmaß gerechnet, Live-Vorschau mit demselben Code, der auch die echte Seite rendert. Speichert Bild und JSON als **einen** Commit auf einen Zweig — ohne Server, ohne Backend, über die GitHub-API. |
| 🎲 **Experimentieren** | Impuls-Karten, Gefühlslandkarte (Gefühl → Genre) und Genre-Mix-Generator. |
| 📴 **Offline-first PWA** | Service Worker cacht die ganze Hülle; einmal geladen, läuft alles ohne Netz. Nur Fotos und Klangproben bleiben bewusst draußen — sie kommen beim ersten Gebrauch und werden dann mitgecacht. |
| 🔎 **Crawlbare Zwillingsseiten** | 589 statische Seiten unter echten Pfad-URLs — für Suchmaschinen, die hinter `#/` nicht schauen. |

## Live ausprobieren

👉 **[zerrer.org](https://zerrer.org/)**

## Architektur in einem Absatz

Die **Engine** (die Logik unter `js/`, getrennt von den Ansichten in `js/ansichten/`) ist
themenneutral und DOM-frei testbar; der **Inhalt** liegt getrennt in `data/` als JSON. Bausteine
tragen sprachneutrale IDs, sichtbare Titel und Oberflächentexte kommen aus
`data/labels/<sprache>.json` (derzeit nur `de.json`). Der Voraussetzungsgraph *sortiert* nur, er *sperrt nie*. Ein
gemeinsamer, DOM-freier **Audio-Kern** (`js/audio/`) trägt alle Werkzeuge — ein `AudioContext`,
ein Lookahead-Scheduler, synthetische Stimmen, WAV-Export. Klang entsteht durchweg aus Synthese
statt aus Samples; die eine Ausnahme ist das Zerr-Labor, dessen Aussage am echten
Instrumentensignal hängt. Der Fortschritt ist baustein-gebunden in einem einzigen,
versionierten `localStorage`-Schema.

Die App ist eine **Hash-Routing-SPA** (`#/baustein/<id>`). Weil Suchmaschinen alles hinter `#`
als dieselbe URL sehen, erzeugt `scripts/build_seiten.py` zusätzlich einen **statischen
Seiten-Layer** unter echten Pfaden (`/baustein/<id>/`) — eingecheckt wie jedes andere generierte
Artefakt, kein Build-Schritt beim Deploy.

```
js/            Engine + Ansichten (ES-Module, buildfrei)
js/audio/      themenneutraler Audio-Kern (Kontext, Scheduler, Stimmen, Zerre, Box, WAV)
data/          Inhalte als JSON (Bausteine, Labels, Grafiken, Songs, Tunings …)
assets/        lokal eingecheckte Schriften, Bilder (Marke, Favicons, Porträts) und Klangproben
css/           Stylesheets (app.css trägt fast alles), alles über Tokens (dunkel ist Default)
scripts/       Helfer: validate · lift · Index-, Grafik- & Seiten-Build · Physik-Prüfungen
baustein/ pfad/ instrument/ kollektiv/   generierte statische Seiten (Artefakt, eingecheckt)
sw.js          Service Worker (Offline-Hülle)
```

Details für Beitragende und KI-Assistenten stehen in [`CLAUDE.md`](CLAUDE.md).

## Lokal starten

Nichts zu installieren — nur ein Server, weil `fetch()` der JSON-Dateien über `file://`
nicht funktioniert:

```sh
python3 -m http.server 8000     # dann http://localhost:8000 öffnen
```

Vor jedem Commit (dieselben Prüfungen laufen in der CI):

```sh
python3 scripts/validate.py                # Cross-File-Konsistenz über den Pool
python3 scripts/pruefe_labels.py           # t()-Schlüssel gegen labels/de.json
python3 scripts/lift.py                    # Titel nach labels/de.json geliftet
python3 scripts/build_index.py             # Such-Index neu erzeugt (nach Pool-Änderungen)
python3 scripts/build_marken.py --check    # Marken-Masken reproduzierbar
python3 scripts/build_portraets.py --check # Kollektiv-Porträts reproduzierbar
python3 scripts/build_grafiken.py --check  # Grafik-Bundles reproduzierbar
python3 scripts/build_seiten.py --check    # statische Seiten + Sitemap reproduzierbar
python3 scripts/pruefe_zerrlabor.py        # Zerr-Kennlinien treffen ihre Sollwerte
python3 scripts/pruefe_boxen.py            # Box-Impulsantworten treffen ihre Beschreibung
node scripts/pruefe_tonhoehe.mjs           # Stimmgerät deckt den ganzen Tuning-Pool ab
```

Zu den beiden Physik-Prüfungen gehört je ein **Mutationstest**
(`pruefe_zerrlabor_mutation.py`, `pruefe_boxen_mutation.py`): Er setzt Parameter absichtlich
falsch und verlangt, dass die Prüfung anschlägt **und richtig begründet**. Ohne ihn wären
mehrere Prüfungen still wirkungslos gewesen — bei den Boxen kamen im ersten Lauf 9 von 10
falschen Werten durch.

## Mitmachen

Feedback, Fehlermeldungen und Pull Requests sind willkommen — jede Rückmeldung hilft.
Es gibt sogar einen eingebauten Review-Modus (Kommentator) über den `?feedback`-Link in der App.

**Eine Show eintragen** geht ohne Checkout — entweder über den Editor unter
`#/shows/login` (Formular, Bild wird im Browser verkleinert, ein Commit auf einen Zweig)
oder direkt auf github.com: Flyer-Bild nach
[`images/shows/`](images/shows/) hochladen, dann einen Eintrag in
[`data/shows.json`](data/shows.json) ergänzen. Die Feldliste steht in derselben Datei unter
`_meta`, die Bildvorgaben in [`images/shows/README.md`](images/shows/README.md). Zwei Commits,
weil die GitHub-Weboberfläche nicht beides auf einmal kann — dazwischen meldet die CI das Bild
als Waise (Warnung, kein Fehler), genau damit dieser Weg nicht bei jedem Mal rot läuft.

## Lizenz

- **Code:** [MIT](LICENSE) — nutze, verändere und teile ihn frei.
- **Inhalte:** [Creative Commons BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.de) — Namensnennung, nicht kommerziell.
