# CLAUDE.md

Leitfaden für Beitragende und KI-Assistenten an dieser Codebasis. Kurz halten,
was der Code schon sagt; hier steht nur, was man **wissen muss, bevor** man etwas ändert.

## Was das ist

**ZERRER** — eine clientseitige Lernapp fürs Spielen von Extreme-Metal-Instrumenten
(Gitarre, Bass, Schlagzeug, Gesang) in den Kerngenres Hardcore, Metalcore, Thrash, Death,
Black und Doom — dazu zehn verwandte Stile (die vollständige, verbindliche Liste steht in
`vokabulare.stil`, derzeit 16). Rein statisch: HTML/CSS/JS als ES-Module, **kein Build-Schritt, keine
Server-Komponente, keine npm-Laufzeitabhängigkeiten**. Inhalte kommen aus JSON in `data/`,
Fortschritt lebt in `localStorage`. Quellsprache Deutsch, du-Form. (Die App ist aus einer
Crossminton-Lern-Engine geforkt — die Engine ist themenneutral, der Inhalt ist Metal.)

## Name, Speicher, Pfade — drei Ebenen, die auseinanderfallen dürfen

Das Projekt heißt seit der Umbenennung **ZERRER**, Subline **„Mosh School“**. Drei
Dinge tragen den alten Namen weiter, und zwar mit Absicht:

- **Speicher-Schlüssel bleiben `moshschool.*`** (`zustand.v1`, `werkzeuge.v1`,
  `songs.v1`) und die IndexedDB-Datenbanken `moshschool-aufnahmen` /
  `moshschool-mehrspur`. Sie umzubenennen hieße: **jeder bestehende Nutzer
  verliert seinen Fortschritt und seine Aufnahmen.** Der Schlüssel ist eine
  technische Adresse, kein Anzeigename — er wird nicht mitgezogen. Das gilt auch
  für das Inline-Theme-Skript im `<head>` von `index.html`, das denselben
  Schlüssel liest.
- **Repository und GitHub-Pages-Deployment heißen weiter `mosh-school`.**
  Produktiv läuft die Seite unter der Domain **`zerrer.org`**, gehostet bei
  netcup: ein Webhook auf netcup zieht bei jedem Push nach `main` den
  aktuellen Stand direkt von GitHub — **kein** GitHub-Pages-Custom-Domain-
  Mechanismus, also auch keine `CNAME`-Datei. `.github/workflows/pages.yml`
  veröffentlicht denselben Stand parallel weiter unter
  `daimpad.github.io/mosh-school/` (Repo-Name/Pages-URL ziehen den
  Domain-Wechsel bewusst nicht nach). Weil beide Kopien exakt denselben
  statischen Stand ausliefern, verhindert allein ein korrektes `canonical`
  auf `https://zerrer.org/` Duplicate-Content — deshalb zeigen `canonical`,
  `og:url`, das `ld+json` in `index.html`, `sitemap.xml` und `robots.txt` auf
  `zerrer.org`. DNS und TLS-Zertifikat für `zerrer.org` liegen bei netcup,
  nicht in diesem Repo.
- **Sichtbarer Name kommt aus `t('app_titel')`** (= „ZERRER“), die Subline im
  Seitentitel aus `t('hero_untertitel')` (= „Mosh School“). Nie hart schreiben.
- **Die zwei Zweige unter der Marke** — „Zerrer Mosh Skool“ (Lernangebot) und
  „Zerrer Kollektiv“ (Shows Köln/Bonn) — stehen **nur noch im Startseiten-Hero**,
  gerendert von `markenZeilenHtml()` (`js/oberflaeche.js`) aus den vier Labels
  `marke_{schule,kollektiv}_{name,kurz}`; die Namen tragen einen Chip und
  verlinken ihren Bereich (`#/lernen`, `#/kollektiv`). Die **Fußzeilen** (App und
  statische Tier-2-Seiten) trugen dieselben zwei Zweige ausgeschrieben und tragen
  jetzt eine kurze Zeile aus `marke_footer_claim` — beide Bereiche sind aus den
  Spalten daneben ohnehin verlinkt. In `index.html` steht dafür ein leeres
  `<span class="footer-marke-claim">`, das `beschrifteRahmen()` füllt (nie hart
  schreiben); `scripts/build_seiten.py` setzt denselben Labelwert statisch ein.
- **Die Kollektiv-Seite (`#/kollektiv`) zeigt vier Porträts** (Damian, Patrick,
  Christian, Björn — Namen in `data/app-info.json` → `kollektiv.mitglieder`). Das sind
  **keine Fotos und keine Nachzeichnungen**: `scripts/build_portraets.py` würfelt je
  Vorname ein Gewirr schwarzer Striche in eine Kopf-und-Schultern-Silhouette auf weißem
  Grund und legt Turbulenz-Verzerrung plus waagerechte Unschärfe darüber — niemand soll
  darauf erkennbar sein. Wie Flyer kippen sie nicht mit dem Thema. `alt=""` mit Absicht,
  der Name steht darunter. Neue Person: Dateiname in `PORTRAETS`, Eintrag in
  `mitglieder`, Generator laufen lassen.
- **Die Fußzeile trägt keine Rechtstext-Links mehr.** Impressum und Datenschutz
  stehen im Menü (`index.html`, `.menue-mini`), der GoatCounter-Hinweis als
  Fußnote am Ende der „Über“-Seite (`goatHinweisHtml()` in
  `js/ansichten/info.js`). **Ausnahme: die statischen Tier-2-Seiten.** Sie
  haben kein Menü, deshalb tragen sie Impressum und Datenschutz in der
  Fußzeilen-Spalte „Info“ (`seiten_fuss()` in `scripts/build_seiten.py`, Labels
  `footer_impressum`/`footer_datenschutz`). Ohne diese Links führte von dort kein
  Weg zum Impressum, das nach § 5 DDG von jeder Seite aus unmittelbar erreichbar
  sein muss — und gerade über diese Seiten kommen Besucher aus Suchmaschinen.

## Nicht verhandelbare Architektur

- **Rein clientseitig, buildfrei.** Keine Abhängigkeit, die einen Bundler oder eine Laufzeit
  voraussetzt. Bibliotheken/Schriften nur als lokal eingecheckte statische Datei. **Eine
  dokumentierte Ausnahme:** das Reichweitenmessungs-Skript von GoatCounter (`gc.zgo.at/count.js`,
  eingebunden am Ende von `index.html` und in jeder von `scripts/build_seiten.py` erzeugten
  Tier-2-Seite). GoatCounter rät selbst vom Vendoren/Self-Hosting des Skripts ab, weil es
  synchron mit der Server-Version bleiben muss — ein lokal eingecheckter Stand würde
  stillschweigend veralten. In der SPA läuft es mit `no_onload`: `js/app.js` (`rendern()`)
  zählt stattdessen selbst bei jedem echten Routenwechsel (`window.goatcounter?.count?.(…)`),
  sonst zählte eine Hash-Routing-App nur den ersten Aufruf. Details/Rechtsgrundlage:
  `data/app-info.json` → `rechtliches.datenschutz` (Abschnitt „Cookies und Tracking“).
  **Eine zweite Ausnahme, aber anderer Bauart:** das eingebettete Pad unter `#/intern`.
  Es lädt **nur nach einem ausdrücklichen Klick**, nie beim Aufrufen der Seite — ohne
  Klick entsteht gar kein Drittkontakt, und die Adresse steht nur verschlüsselt im Quelltext (s.
  „Interner Bereich“ unten). Deshalb bleibt GoatCounter die einzige Ausnahme *beim
  normalen Besuch*; genau so steht es jetzt auch im Datenschutztext, der sonst zur
  Falschaussage geworden wäre. **Eine dritte Verbindung geht nach draußen, aber nie
  von selbst:** Der Shows-Editor (`#/shows/login`) schreibt über `api.github.com`.
  Er lädt nichts nach — er sendet, und zwar nur, wenn jemand mit hinterlegtem Token
  auf „Speichern“ klickt. Für einen Besucher passiert dort nichts.
- **Inhalt getrennt von der Engine.** `js/` ist themenneutral. Bausteine sind JSON in `data/`;
  sichtbare Texte kommen aus `data/labels/<sprache>.json`. Nie einen Anzeigetext hart in
  JS/HTML schreiben — immer `t()`, `label()` oder `text()` aus `js/i18n.js`.
- **Ein Baustein-Pool, mehrere Dateien.** `INHALTSDATEIEN` in `js/daten.js` listet die zu
  mischenden `data/bausteine.*.json`; `baueIndizes` konkateniert sie. **Nur die erste Datei
  trägt den `vokabulare`-Block** (kanonisch) — weitere Dateien tragen keins und dürfen nur
  bestehende Vokabelwerte nutzen.
- **Identität getrennt von Beschriftung.** Sprachneutrale IDs in der Inhalts-JSON, sichtbare
  Titel geliftet nach `data/labels/de.json` (`bausteine`-Abschnitt). Der Laufzeit-Titelpfad ist
  einheitlich das Label-File (`label('baustein', id)`).
- **Fortschritt ist baustein-gebunden** (nie pfad-gebunden), Zustand in `js/zustand.js`
  (ein `localStorage`-Schlüssel `moshschool.zustand.v1`, versioniertes Schema).
- **Zwei-Ebenen-Logik.** Der Voraussetzungsgraph (`voraussetzungen`) *sortiert* nur, *sperrt
  nie*. Fehlende Voraussetzungen erscheinen als Hinweis, nie als Zugangssperre. Kanten dürfen
  datei-, stufen- und domänenübergreifend zeigen.

## Domänen, Stufen, Achsen

- **Domänen** (`vokabulare.domaene`): die vier Instrumente `gitarre`/`bass`/`schlagzeug`/`gesang`
  plus die Querschnitts-Domänen `koerper` (Gesundheit/Aufwärmen), `mentales`, `theorie`,
  `ausruestung`, `kontext`. Die Domäne klassifiziert einen Baustein fachlich.
- **Könnensstufen** (`vokabulare.kompetenzstufe`): `einsteiger` → `fortgeschritten` → `experte`,
  dazu orthogonal `trainer`. Der Kompetenzpfad ist **stufen-kumulativ** (ein Fortgeschrittener
  sieht Einsteiger + Fortgeschritten).
- **Genre-Achse** (`vokabulare.stil`, Route `#/pfad/stil`): bündelt Bausteine mit `stil:[…]`
  domänen- und stufenübergreifend zu einem Thema pro Genre. `stil` ist optional und
  klassifiziert nichts um — ein Baustein bleibt an seiner Domäne/Stufe. (Verdrahtet in
  `js/pfade.js` `stile()`/`stilpfad()`, analog zur alten Spielform-Achse.)
- **Pfade:** Kompetenz (`#/pfad/kompetenz/<stufe>`), Themen (`#/pfad/themen`, Domänen-Facetten),
  Individual (`#/pfad/individual`, nach Spielziel), Training (`#/training`). Die aus dem Fork
  geerbten Achsen sind ungleich belegt: **Spielform** ist derzeit inhaltlich unbespielt (dormant), **Umgebung** trägt als Kontext-Achse (`#/pfad/umgebung`, Menüpunkt „Kontext“) die Bausteine mit `typ: "umgebungs_baustein"` — die
  Home-Kacheln blenden sich bei 0 Treffern aus.

**Kapitel langer Listen** (`data/themen-kapitel.json`): Je Domäne steht dort eine Folge von
Kapiteln mit Baustein-IDs in Lesereihenfolge. Daraus gliedern sich alle langen Listen
(`mitKapiteln()` in `js/pfade.js`, Ansicht `pfadListeHtml()`): Themenseiten direkt, die Reiter
der Instrumente als Ausschnitt davon, Genre-, Stufen- und Zielseiten nach Domäne (Duos und
Bandübungen als „Zusammenspiel“, große Gruppen innen wieder nach Kapiteln), die Bandseite nach Besetzung. Unter `KAPITEL_AB` Bausteinen bleibt es
eine schlichte Liste. „Weiter“ in der Baustein-Ansicht folgt derselben Reihenfolge, und
`gegliedert()` in `build_seiten.py` baut die statischen Seiten genauso. **Ein neuer Baustein
gehört in ein Kapitel jeder seiner Domänen**, sonst landet er unter „Weitere“; `validate.py`
warnt dann, ebenso wenn ein Baustein vor seiner Voraussetzung steht.

## Informationsarchitektur (Navigation)

Die App ist nach **Tätigkeit** geordnet, nicht nach Inhaltstyp. Vier Aktivitäts-Hubs
sind reine Sammelseiten (`js/ansichten/hub.js` + `experimentieren.js`), die auf bestehende
Routen zeigen — **keine eigenen Inhalte, kein eigener Fortschritt**; Werkzeuge dürfen bewusst
in mehreren Hubs auftauchen:

- **Lernen** (`#/lernen`) — Instrumente, Genres, Kontext, Kompetenz, Suche, Geräte, Prüfung.
- **Üben** (`#/ueben`) — Training, Profil, Metronom/Stimmgerät/Loops, Patterns.
- **Songwriting** (`#/songwriting`) — Song-Struktur/Riff-/Mehrspur-Recorder, Amp-Box, Songs.
- **Experimentieren** (`#/experimentieren`) — eigener View (Deck + Grenzgänger).

**Untere Leiste (mobil):** Home · Tools (`#/werkzeuge`) · Profil · Mehr (öffnet das Menü).
**Menü:** die vier Hubs als Hauptpunkte (`.menue-haupt`), abgesetzt die Referenzbereiche
(Genres, Kontext, Geräte, Stimmungen, Patterns, Shows), abgesetzt Profil/Über/Impressum/Datenschutz. Der
**Themen-Umschalter steht in der Kopfzeile und im Profil** (nicht im Menü): in der
Kopfzeile als Icon-Knopf neben der Lupe, der nur zwischen hell und dunkel wechselt —
die dritte Stellung `auto` bleibt dem Profil-Auswahlfeld vorbehalten, weil ein Knopf
ohne Beschriftung drei Zustände nicht unterscheidbar anzeigen kann. Aktiv-Zustand + Rahmen-Labels
in `js/app.js` (`aktualisiereNavigation`/`beschrifteRahmen`); `data-nav`-Schlüssel = Label-Key.
**Geräte** (`#/werkzeug/explorer`) trägt vier Instrument-Kacheln zu den Geräte-Landings
(`#/geraete/<instrument>`, `js/ansichten/geraete.js`) — daten-getrieben aus `domaene ⊇
{ausruestung, <instrument>}`.
**`#/intern` steht bewusst in KEINER Navigation** — weder Menü noch Fußzeile. Es ist eine
Arbeitsfläche, kein Angebot; ein Menüpunkt wäre ein Wegweiser auf genau das, was man nicht
betonen will. Erreichbar nur über die getippte Adresse. Aus demselben Grund steht auch
nichts davon in `robots.txt`: Hash-Routen haben für Suchmaschinen keine eigene URL, ein
`Disallow` wäre nur ein öffentlicher Hinweis ohne Wirkung.

**Unbekannte Adressen zeigen „Nicht gefunden“, nicht die Startseite.** Der letzte
`else`-Zweig in `rendern()` (`js/app.js`) rendert `nichtGefundenHtml()` und schreibt
`console.warn('Unbekannte Route: …')`; `renderHeim()` läuft nur noch bei leerer Route
(`#/`). Früher fiel dieser Zweig kommentarlos auf die Startseite zurück — man las das als
„die Seite existiert“, und ein **vergessener Dispatch-Zweig fiel nie auf**. Heute fällt er
sofort auf: Wer eine neue Route baut und den Zweig in `rendern()` vergisst, sieht „Nicht
gefunden“ und die Warnung in der Konsole. Dieselbe Regel gilt innerhalb der Ansicht: Eine
unbekannte ID (Baustein, Show, Stufe, Genre) fängt die View **selbst** ab und rendert
`nichtGefundenHtml()` — der Router kennt die IDs nicht. **Nicht abgefangen** sind bewusst
`#/werkzeug/<unbekannt>` (Hub), `#/instrument/<unbekannt>` (Instrument-Auswahl) und
`#/patterns/<unbekannt>` (das Genre ist dort nur eine Vorauswahl): Sie fallen auf ihre
Übersichtsseite zurück, was dort eine plausible Antwort ist.

## Wo was liegt

| Ebene | Dateien | Regel |
| --- | --- | --- |
| Daten | `js/daten.js`, `js/graph.js` | reine Funktionen, kein DOM; Indizes + `pruefeDaten` |
| Engine | `js/pfade.js`, `js/fortschritt.js`, `js/plan.js`, `js/suche.js`, `js/aktionen.js` | reine Funktionen über Daten+Zustand; **kein DOM** |
| Zustand | `js/zustand.js` | einziger `localStorage`-Zugriff, versioniertes Schema |
| i18n | `js/i18n.js` | alle sichtbaren Texte laufen hier durch |
| Ansichten | `js/ansichten/*.js` | rendern HTML-Strings + binden Events; lesen die Engine, mutieren nie direkt |
| Audio-Kern | `js/audio/*.js` | **themenneutral, DOM-frei**: ein `AudioContext`, ein Scheduler, Stimmen, WAV — trägt alle Werkzeuge |
| Shell | `js/app.js` | Boot, Hash-Router, Navigation |
| Oberfläche | `js/oberflaeche.js` | Icons (Baustein-Grafiken über `bausteinIcon()`, Instrument-SVGs, `domaeneIcon`), Theme, Hero |

**Faustregel:** Logik gehört in die Engine (testbar, DOM-frei), nicht in die Ansichten.

## Werkzeuge (Audio) — `#/werkzeuge`

Der Bereich **Werkzeuge** bündelt interaktive Werkzeuge, die die Lern-Bausteine
praktisch stützen — derzeit 18: Gear-Explorer, Klick/Metronom, Play-along-Loops,
Stimmgerät, Töne & Akkorde, Griffbrett, Tabulatur, Noten & Guitar Pro, Zeitlupe, Song-Struktur, Riff- und Mehrspur-Rekorder, Verstärker, Pedalboard,
Amp/Box, Zerr-Labor, Gefühlslandkarte, Genre-Mix. Referenzbereich wie
Stimmungen/Patterns — **NICHT im Baustein-Pool, kein Fortschritt**. Hub-View
`js/ansichten/werkzeuge.js` (die Liste dort ist die Quelle der Wahrheit), je
Werkzeug eine eigene View + Route `#/werkzeug/<name>`.

- **Ein gemeinsamer Audio-Kern** (`js/audio/`, themenneutral, DOM-frei) trägt ALLE
  Werkzeuge — nie sechs getrennte Audio-Implementierungen:
  - `kontext.js` — **ein** `AudioContext` (Singleton) + Master-Gain + geteilter
    Rausch-Puffer. `aktiviere()` startet/`resume()`t den Kontext **nur aus einer
    User-Geste** (Autoplay-Policy); jede Werkzeug-View zeigt bis dahin „Audio
    aktivieren". `istBereit()` steuert diesen Schritt.
  - `scheduler.js` — **ein** Lookahead-Scheduler (Muster „A Tale of Two Clocks“:
    25 ms-Tick, 100 ms-Planung gegen `currentTime`). Schritt-basiert und
    tempo-agnostisch: `schrittDauer(i)→s|null` (konstant = Metronom, steigend =
    Ramp, aus Tabelle = Tempo-Map; `null` beendet). **Naives `setInterval`/
    `setTimeout`-Timing für Klang ist unzulässig** (hörbare Drift) — die Audio-Uhr
    trägt das Timing, der Timer weckt nur zum Nachplanen.
  - `stimmen.js` — die Stimmen (`klick`, `kick`, `snare`, …, `saite`); jede
    nimmt `ctx`+`ziel` entgegen, damit sie live **und** im `OfflineAudioContext`
    (WAV-Export) identisch klingt, und gibt die Liste ihrer Klangquellen zurück
    (zum Abbrechen). **Schlagzeug, Gitarre und Bass spielen Samples, die Synthese
    darunter bleibt der Rückfall** — bis die Bank geladen ist, offline ohne Cache,
    bei einer fehlenden Datei. Kein Werkzeug darf stumm bleiben, weil ein Sample
    fehlt. **Klick und Referenzton sind bewusst reine Synthese:** beim Klick zählt
    die Flanke, beim Stimmgerät jeder Cent.
    **Entschieden wird per Gehör, nicht über Messwerte allein:** Die erste
    Clean-Gitarre traf jeden Ton auf ±10 Cent und klang nach Klavier. Neue
    Klänge gehen deshalb erst als Kandidaten in die Hörprobe (Artefakt mit
    Urteilen je Klang) und werden nach Freigabe eingebaut. Eine Probe kann eine
    eigene Abspielrate tragen (`rate` in `SAMPLES`, etwa der tiefe Tom).
  - `samples.js` — die Sample-Bank: 58 One-Shots aus ElevenLabs (Sound Effects),
    aufbereitet von `scripts/build_samples.mjs` nach `assets/sounds/samples/`
    (Herkunft, Prompts, Auswahl: `HERKUNFT.txt` dort, Rohdateien + Generierungs-IDs
    in `scripts/samples_quelle/`). Gitarre/Bass liegen in **gemessenen**
    Grundtönen vor (`grundton`, ±10 Cent nachgeprüft — ElevenLabs trifft eine
    verlangte Tonhöhe nicht verlässlich, man erzeugt viele Varianten und nimmt die,
    die Lücken füllen; höchstens 5 Halbtöne Abstand); `waehleTon()` nimmt den
    nächsten und stimmt über die Abspielrate um. `saite()` kennt `instrument`
    (`gitarre`/`bass`), `klang` (`zerre`/`clean`), `gedaempft` (Chug- bzw.
    gedämpfte Bass-Proben), `tot` (Dead Note), `dauer`, `pegel`. **Round-Robin:**
    Einträge mit `wechsel: '<name>'` sind weitere Treffer derselben Stimme und
    spielen reihum (Kick, Snare, Hi-Hat). `snare()` nimmt `betonung` und spielt bei
    −1 die Ghost Note, bei +1 den Rimshot — die Hörbeispiele geben die Betonung
    mit; der Pegel kommt weiter aus ihren Gain-Knoten. Neue Demo-Instrumente
    `tom_mid`, `ride_bell`, `splash`, `stack`, `hihat_pedal` (Labels
    `demo_instr_*`, `DEMO_INSTRUMENTE` in `validate.py`).
    Die Mischpegel sind **eingemessen** (lautestes 50-ms-Fenster: neue Varianten
    gegen ihr Hauptsample, neue Grundtöne gegen den Mittelwert ihrer Gruppe, die
    ersten 20 gegen die Synthese), damit nichts springt.
    Geladen wird beim Erzeugen des Kontexts (braucht keine Geste); `aktiviere()`
    wartet höchstens 1,5 s darauf. **Fallstrick Grundton-Messung:** HPS über den
    ganzen Bereich greift bei verzerrten Tönen eine Oktave tiefer (beim Powerchord
    ist die Unteroktave tatsächlich die gemeinsame Periode) — gemessen wird
    deshalb nur im Fenster einer Quarte um den Sollwert. Pattern-Werkzeug,
    Loops, Hörbeispiele und Tab-Werkzeug laufen alle über diese Stimmen;
    `patterns.js` hatte bis dahin eine eigene, zweite Synthese.
    **Reserve:** `scripts/samples_quelle/reserve.json` führt erzeugte und
    ausgewählte, aber nicht eingebaute Klänge (Gesangstechniken, Live-Geräusche,
    gesprochenes Einzählen, Gitarren-Effekte) mit `flow_id`/`session_id` — die
    Dateien liegen im ElevenLabs-Konto, nicht im Repo; vor dem Einbau anhören.
  - **Gesprochenes Einzählen:** `zaehlwort()` spielt „Eins“ bis „Vier“ (vier
    Proben `zaehl_*`, aus EINER Aufnahme geschnitten, damit sie nach demselben
    Sprecher am selben Tag klingen) auf die Schläge des Einzähltakts — in
    Metronom, Loops und Hörbeispielen, jeweils über einem **leisen Klick**: das
    Wort sagt, wo man ist, der Klick bleibt die Flanke. `vorlauf` je Probe legt
    den Vokal statt des „Zw“ auf den Schlag; über vier hinaus und ohne Bank zählt
    der Klick.
  - `klangbeispiele.js` — **Klangbeispiele:** kurze Aufnahmen neben Bausteinen
    (Gesangstechniken, Bühne/Proberaum, Gitarrentechniken), optionales
    Baustein-Feld `klangbeispiele: [<id>…]`, Ansicht `js/ansichten/klangbeispiele.js`
    (Knöpfe, eins spielt zugleich, Routenwechsel stoppt). Anders als die Bank:
    ausgeliefert wird die **MP3-Rohdatei** (`assets/sounds/beispiele/`, kein
    Groove, also stört der MP3-Vorlauf nicht, und als WAV wäre es dreimal so
    schwer), Ausschnitt `ab`/`dauer` und `pegel` stehen im Modul, geladen wird
    **erst beim Klick**. Pegel gemessen mit `node scripts/build_samples.mjs
    --beispiele` (`--check` dazu: Abweichung > 1 dB bricht ab). Bei Gesangs-
    Bausteinen steht der Gesundheitshinweis über den Knöpfen
    (`klangbeispiele_hinweis_gesang`), unter allen „Erzeugt mit ElevenLabs.“
    `validate.py` (`pruefe_klangbeispiele()`) prüft Baustein-IDs, Dateien,
    Labels (`vokabeln.klangbeispiel`) und Herkunft. Die **Stimmungen-Seite**
    spielt Saiten jetzt über `saite()` (verzerrte Gitarre bzw. Bass), Intervalle
    und Skalen clean — das Stimmgerät bleibt beim synthetischen Referenzton.
  - `klangprobe.js` — lädt und dekodiert eine Datei zu einem `AudioBuffer`, mit
    Cache je URL. Bewusst schmal — **kein Sampler**, keine Tonhöhen-Zuordnung, keine
    Velocity-Schichten; was mit dem Puffer passiert, entscheidet der Aufrufer
    (Zerr-Labor, `samples.js`). Fehler werden **nicht** geschluckt, damit
    der Aufrufer offline auf Synthese zurückfallen kann.
  - `wav.js` — rendert eine geplante Klangfolge über `OfflineAudioContext` in einen
    WAV-Blob (DAW-tauglicher als `MediaRecorder`-WebM/Opus).
- **Verlinkungs-Konvention Baustein → Werkzeug** (`js/werkzeug-links.js`):
  Route-Form `#/werkzeug/<name>?<preset>`; Presets sind einfache Query-Parameter,
  die die View beim Laden liest (`bpm`, `rampe`, später `stil`/`note`). Unbekannte
  Parameter ignoriert die View — Vorbelegung ist immer optional. `werkzeugeFuer(b)`
  liefert die Links über zwei Ebenen (explizite ID-Regeln schlagen generische
  Regeln über `spielziele`/`stil`); die Baustein-Ansicht rendert daraus die
  „Passendes Werkzeug“-Chips. **Neue Anbindungen NUR hier** — die Werkzeuge kennen
  die Bausteine nicht.
- **Persistenz:** Audio-Werkzeug-Einstellungen sind **flüchtiger Modul-State**
  (wie patterns.js). Für gespeicherte Strukturen (Pedalketten, später Song-
  Strukturen) gibt es `js/werkzeug-speicher.js` — ein **eigener localStorage-
  Namespace** (`moshschool.werkzeuge.v1`), bewusst getrennt vom versionierten
  `zustand.js`-Fortschritts-Schema. Audio-Blobs liegen in **IndexedDB** —
  Riff-Recorder in `js/audio/riff-db.js` (DB `moshschool-aufnahmen`), Mehrspur-
  Skizzen in `js/audio/spuren-db.js` (DB `moshschool-mehrspur`) — nicht in
  localStorage (Größe) und nicht im Zustand-Schema.
- **SW-Pflege:** neue `js/audio/*`- und `js/ansichten/werkzeug*`-Module gehören in
  `SHELL` + `CACHE`-Bump (wie jedes Kern-Modul). **Die Sample-Bank
  (`assets/sounds/samples/*.wav`, gut 4 MB) steht NICHT in `SHELL`:** Die
  Installation lädt die Hülle mit `cache: 'reload'` bei jeder neuen Version
  komplett neu — bei einem Release je PR wären das jedes Mal 4 MB. Die Bank lädt
  beim ersten Werkzeug mit Ton und landet über `bedieneRest()` im Cache; bis dahin
  spielt die Synthese. `validate.py` (`pruefe_samples()`) prüft je Eintrag in
  `SAMPLES` Datei, Format, Rohquelle und Herkunft und warnt, wenn ein Sample doch
  in `SHELL` steht. Zugänglichkeit: tastaturbedienbar,
  ARIA; Tuner/Klick brauchen **nicht-farbliche** Signale (Zahl/Form, nicht nur Farbe).

## Neuen Inhalt einbinden (Content-Pipeline)

Für jede neue `data/bausteine.<stufe>-<instrument>.json`:

1. **Datei nach `data/` legen.** Schema-Vorlage: `data/bausteine.einsteiger-gitarre.json`.
   Top-Level `{ "_meta", "delta_bausteine": [], "bausteine": [] }`, **kein** `vokabulare`.
   Je Baustein: `id` (eindeutig im Gesamtpool), `anzeigetitel.de`, `domaene` (Liste),
   `kompetenzstufe` (Liste), `typ:"micro"`, optional `stil`/`voraussetzungen`/`spielziele`,
   und **genau eines** von `uebungsteil` (`{titel, ziel, schritte[], steigerung,
   selbstkontrolle}`) oder `reflexionsaufgabe` (Text).
2. **Pfad in `INHALTSDATEIEN`** (`js/daten.js`) ergänzen. Reihenfolge = Erzählreihenfolge.
3. **Titel liften:** `python3 scripts/lift.py` (hebt alle `anzeigetitel.de` nach
   `data/labels/de.json`). **Nur `de.json`** — die leeren `en/fr/pl`-Skelette sind entfernt,
   `--skelette` erzeugt sie bei Bedarf wieder.
3a. **In Kapitel einsortieren:** jede neue ID in `data/themen-kapitel.json` (je Domäne einmal).
3b. **Such-Index neu bauen:** `python3 scripts/build_index.py` (regeneriert
   `data/index.json` aus dem Pool + gelifteten Titeln — generiertes Artefakt, eingecheckt).
3c. **Statische SEO-Seiten neu bauen:** `python3 scripts/build_seiten.py` (regeneriert
   `baustein/**`, `pfad/**` und `sitemap.xml` — s. „Tier-2-SEO“ unten).
4. **Service Worker:** die neue Datei in `SHELL` (`sw.js`) aufnehmen **und** `CACHE` erhöhen
   (auf `zerrer-v<PR-Nummer>`, s. „Fallstricke“). Sonst bekommen Offline-Nutzer die Datei nie.
5. **Validieren:** `python3 scripts/validate.py` (muss „OK — strukturell sauber“ zeigen).
6. **Verifizieren:** `python3 -m http.server 8000` + Playwright durchklicken (s. u.).

**Neuer Vokabelwert** (neuer `stil`, neue `domaene`, neuer `spielziele`-Faktor) ist eine
*koordinierte* Erweiterung: Wert in `vokabulare` der **kanonischen Gitarren-Datei** ergänzen
**und** Label unter `vokabeln.*` bzw. `spielziele` in `data/labels/de.json`. Erst dann nutzbar.

## Tier-2-SEO (statische Seiten)

ZERRER ist eine Hash-Routing-SPA (`#/baustein/<id>`, `#/pfad/stil/<stil>`, …) — für
Suchmaschinen zählt alles hinter `#` als dieselbe URL wie `/`, bekommt also nie einen eigenen
Title/Snippet. `scripts/build_seiten.py` erzeugt deshalb einen **zusätzlichen, generierten
Seiten-Layer** unter echten Pfad-URLs, 1:1 auf die Hash-Routen gespiegelt (kein Build-Schritt
zur Laufzeit, wie `data/index.json`/`data/grafiken.json` ein eingechecktes Artefakt):

- `baustein/<id>/index.html` — je Pool-Baustein (derzeit 552), **nicht** für Fehlerbilder (keine
  eigene Route; sie erscheinen stattdessen als Trainer-Layer-Abschnitt auf der Seite ihres
  Basis-Bausteins).
- `pfad/stil/<stil>/`, `pfad/kompetenz/<stufe>/`, `pfad/themen/<domaene>/` — Landingpages,
  plus je eine Hub-Übersichtsseite (`pfad/stil/`, `pfad/kompetenz/`, `pfad/themen/`), auf die
  `index.html` im Footer mit echten (Nicht-Hash-)Links zeigt — Crawler-Einstiegspunkt
  unabhängig von der Sitemap-Einreichung in der Search Console.
- `instrument/<name>/` — die vier Instrument-Landingpages plus Hub (`instrument/`). Die App
  zeigt die Bereiche als **In-Page-Reiter** (Theorie/Praxis/Tools/Prüfung/Geräte/Stimmung/
  Patterns); statisch werden daraus **gestapelte Abschnitte** — Reiter sparen Platz auf dem
  Schirm, statisch gibt es diesen Zwang nicht und alles landet in EINEM crawlbaren Dokument
  statt hinter Klicks. Reihenfolge Praxis → Equipment → Tools → (Tuning/Patterns) → Theorie:
  Das Instrument-Eigene steht oben, die auf allen vier Seiten identische Theorie-Menge unten.
  Der Reiter **Prüfung** (Könnens-Check) entfällt — ein reines Frage-Antwort-Widget aus
  clientseitigem Zustand, das statisch nichts aussagt; er wird stattdessen verlinkt.
- Jede Seite: eigenes `<title>`/`canonical`/`og:*`/JSON-LD, lesbarer Inhalt aus denselben
  Quellen wie die SPA, **kein** clientseitiger Zustand (Mastery/Merken/Demo-Player entfallen),
  CTA „In ZERRER üben“ → `#/baustein/<id>` in die echte App. **Kein** automatischer
  JS-Redirect: die statische Seite bleibt selbst die dauerhaft indexierte, kanonische URL.
  `sitemap.xml` wird von hier mitgeneriert (nicht mehr handgepflegt).
- Nach jeder Pool-Änderung neu bauen: `python3 scripts/build_seiten.py` (Normallauf,
  räumt `baustein/`+`pfad/` komplett auf und schreibt neu). `--check` (auch in
  `verify.yml`) baut nur im Speicher und meldet Drift/Waisen, schreibt nichts.
- **`lastmod` in der Sitemap kommt aus `scripts/seiten_stand.json`** (generiert, eingecheckt):
  je Adresse ein Hash über Titel, Beschreibung und `<main>` plus das Datum, an dem er
  zuletzt wechselte. Ein lastmod, das bei jedem Bau auf „heute“ springt, wäre schlimmer als
  keins — Google lernt, dass es nichts bedeutet. Eine reine Fußzeilen-Änderung ändert
  deshalb kein Datum. Die Startseite (`index.html`, nicht generiert) läuft mit. Erzeugt
  wird das Datum im Normallauf; `--check` meldet einen veralteten Stand wie jede Drift.
- **Genre-Landings tragen mehr als die Liste:** Einordnung, Klischees und verwandte Stile
  (Port von `genreInszenierungHtml`, Reihenfolge `EINORDNUNG` aus dem JS gelesen), dazu die
  Patterns des Genres und die zugeordneten Stimmungen aus `data/tunings.json`. Vorher hatten
  kleine Genres 50–90 Wörter, und Google ließ rund 70 Seiten im Oktober 2026 als
  „Gecrawlt – zurzeit nicht indexiert“ liegen.
- `sw.js`: **keine** Änderung nötig — die Seiten liegen bewusst außerhalb von `SHELL` (kein
  `cache.addAll`-Bloat durch hunderte Einträge) und werden nie als Unterressource geladen.
- **Konstanten werden aus den JS-Quellen GELESEN, nicht kopiert.** `js_liste()`/`js_objekt()`
  ziehen `INSTRUMENTE`, `INSTR_WERKZEUGE` (aus `js/mastery.js` bzw.
  `js/ansichten/pfad.js`) sowie `LOOP_STILE` und `GEAR_REGION` (aus `js/werkzeug-links.js`)
  direkt aus dem Quelltext — wie schon immer `INHALTSDATEIEN` aus `js/daten.js`. Wer dort
  einen Wert ergänzt, muss hier **nichts** nachziehen. Beide Leser **brechen hart ab**, wenn
  sie nicht parsen können (Umbenennung, geändertes Literal-Format): ein Leser, der im Zweifel
  leer liefert, wäre schlimmer als die Kopie — aus „läuft auseinander“ würde „ist lautlos
  leer". Das gilt inzwischen auch für `INSTR_STIMMUNG` (früher eine Kopie, weil die App die
  Auswahl nur in einer Bedingung trug) — es gibt keine handgepflegte Liste mehr.
- **Die Mengen-Logik lässt sich nicht lesen** (`instrument_mengen` ist ein Nachbau von
  `instrumentpfad` in `js/pfade.js` — Code, kein Literal). Dagegen wacht
  `pruefe_mengen_invarianten()` vor jedem Bau: Theorie/Praxis/Equipment müssen **paarweise
  disjunkt** sein und den Instrumentbestand vollständig abdecken. Genau diese Regel ist
  zweimal gebrochen worden (erst Praxis∩Theorie, dann Equipment∩Theorie — jeweils derselbe
  Baustein zweimal auf einer Seite); ein dritter Fall fällt jetzt beim Bauen auf.

## Shows (`#/shows`) — Mikro-CMS in zwei Dateien

Vergangene Abende des Kollektivs, dokumentiert über ihre Flyer. Referenzbereich wie
Stimmungen/Zerrtypen — **NICHT im Baustein-Pool**, kein Fortschritt, kein
`vokabulare`-Block, keine Titel-Liftung. Das ganze „CMS“ sind **zwei Orte**:
`data/shows.json` (Texte) und `images/shows/` (Flyer-Bilder), beides über die
GitHub-Weboberfläche pflegbar. Ansicht: `js/ansichten/shows.js` (Gitter + Detailseite
`#/shows/<id>`).

**Der Bereich heißt „Shows“, nicht „Flyer-Archiv“.** Der Flyer ist das Dokument, die
Show der Gegenstand — deshalb `shows_*` bei Labels, Klassen und Konstanten, und „Flyer“
nur noch dort, wo das Blatt selbst gemeint ist (`bild`, `alt`, Bildunterschrift).

- **Sichtbare Texte stehen IN der Datei, nicht in `data/labels/de.json`.** Die Lift-Regel gilt
  dem Baustein-Pool; die Referenzdateien halten ihren Text bei sich (`zerrtypen.json`:
  `bezeichnung`, `genres.json`: `kurz`). Der Titel ist der Eigenname eines Abends. Die
  **Rahmen**-Beschriftungen der Ansicht laufen dagegen wie überall durch `t()`.
- **Pflichtfelder** `id`, `datum`, `titel`, `bild`; optional `format`, `alt`, `ort`, `bands`,
  `stil`, `text`. Die Feldliste steht in `_meta` der JSON selbst — also dort, wo jemand beim
  Editieren im Browser sie offen hat, statt nur hier. Die Detailseite zeigt **Datum und Ort**
  (im Hero) und den Fließtext; die früheren Angaben `veranstalter`/`gestaltung`/`quelle` sind
  entfernt, ebenso der Untertitel der Übersicht und der Rechte-Hinweis darunter. Eine
  Urheberangabe gehört jetzt in `text`.
- **IDs sind Adressen und werden NIE umbenannt.** Form `<jahr>-<monat>-<tag>-<kurzname>`,
  ASCII-klein mit Bindestrich; die ID **muss** mit dem Jahr aus `datum` beginnen (Fehler,
  nicht Warnung). Der häufigste Pflegefehler ist „Eintrag kopiert, Datum geändert, ID
  vergessen" — das fällt als doppelte ID auf. Der umgekehrte Fall fällt **nur** über diese
  Kopplung auf und sortierte den Flyer sonst still an die falsche Stelle.
- **Keine gepflegten Pixelzahlen.** Das Gitter-Verhältnis steht in CSS (immer hoch, `contain`)
  und kann deshalb gar nicht driften. Das optionale Wort `format` (`hoch`/`quer`/`quadrat`)
  wird von `validate.py` gegen die **gemessenen** Maße geprüft (`bildmasse()`, PNG/GIF/JPEG/
  **WebP** ohne Fremdbibliothek). Getippte `breite`/`hoehe` wären falsch und niemandem fiele
  es auf — ein falsches Verhältnis springt nur ein bisschen, statt zu krachen.
- **Waise ist Warnung, Eintrag ohne Bild ist Fehler.** Die Asymmetrie folgt dem Pflegeweg:
  Über die GitHub-Weboberfläche lässt sich in EINEM Commit entweder eine Datei hochladen
  ODER eine Textdatei ändern. Der normale Ablauf ist also zweistufig; wäre die Waise ein
  Fehler, liefe die CI bei **jedem** Pflegevorgang einmal rot — und eine Prüfung, die im
  Normalbetrieb rot ist, wird weggeklickt.
- **Eigenes Budget neben der globalen Grenze:** `SHOWS_BUDGET` (10 MB über `images/shows/`)
  plus 400 KB je Bild als Fehler, 250 KB als Warnung. Ohne die zweite Grenze frisst ein
  wachsender Bestand still den Kopfraum, den die Inhalts-Pipeline braucht (~12 KB je neuem
  Baustein über Quelle, Index, Grafik und Tier-2-Seite), und der Knall käme später in einem
  fremden Commit. Eskalationswege stehen am Konstantenkommentar und in
  `images/shows/README.md`.
- **Flyer-Bilder werden NIE über `.bildkachel`/`bildEbene()` gebaut.** Jene Bildebene zoomt
  (`--bild-zoom`), regelt die Deckkraft herunter und entsättigt im hellen Thema
  (`--bild-saettigung`). Für ein Foto hinter einer Überschrift richtig, für ein Plakat
  dreimal falsch: beschnittener Rand (dort steht auf einem Flyer das Datum), ausgewaschene
  Farbe, und ein Dokument, das je nach Themenschalter anders aussieht. **Die Farbe eines
  Flyers ist Information** — sie kippt nicht mit dem Thema, aus demselben Grund wie
  `--marke-farbe`. Das ist das erste echte Raster-`<img>` der App; getrennt statt
  `.karte`-Fläche über `--flaeche-2` als Passepartout und `--trennlinie` als Haarlinie
  (nicht `--karten-kante`: die verspricht einen Klick).
- **Fällt ein Bild aus, bleibt der Eintrag stehen** (Klasse `.bild-fehlt`, Titel/Datum/Ort
  als Textkachel). **Fallstrick:** `error` von `<img>` steigt NICHT auf — ein Horcher am
  Container ohne drittes Argument sieht davon nichts, und zwar lautlos. Einfangphase (`true`).
- **Der Bestand ist leer** (`shows: []`, `images/shows/` nur mit README). Die beiden
  Testflyer, die die Gegensätze abdeckten (beide Formate, voller Tag gegen Jahr+Monat),
  sind auf Wunsch raus. Die Ansicht fängt das ab und zeigt `shows_leer`; wer die Kacheln
  wieder sehen will, legt eine echte Show an — über `#/shows/login` oder von Hand.
- **Kein Tier-2-SEO für Shows.** `scripts/build_seiten.py` erzeugt bewusst nichts unter
  `shows/`. Statische Zwillinge müssten nach **jeder** Änderung neu gebaut werden, und
  `--check` liefe in der CI rot, sobald jemand eine Show über die Weboberfläche ergänzt —
  genau der Pflegeweg, für den die Seite gebaut ist. Der Preis ist, dass die Shows für
  Suchmaschinen hinter `#` verschwinden; das ist hier der günstigere Tausch.
- **SW:** `data/shows.json` gehört in `SHELL`, die **Bilder ausdrücklich nicht** (Gewicht,
  wie `images/bg/`). `validate.py` prüft beides — die Datei als Fehler, ein Bild in `SHELL`
  als Warnung.

## Shows-Editor (`#/shows/login`) — Mini-CMS im Browser

Formular für eine Show: Angaben, Markdown-Text, Flyer-Bild. Schreibt Bild und
`data/shows.json` als **einen** Commit auf den Zweig `shows/editor`.
Ansicht `js/ansichten/shows-editor.js`, GitHub-Zugriff DOM-frei in `js/github.js`.

- **Das Passwort schützt nichts, der Token tut es.** Das Passwort steht im
  ausgelieferten Quelltext (anders als bei `#/intern`, wo es seit v212 ein Schlüssel ist). Geschrieben wird, weil ein fein
  granulierter GitHub-Token im Browser liegt (nur dieses Repo, „Contents: read and
  write"), gespeichert im Werkzeug-Namespace (`moshschool.werkzeuge.v1`) — also
  **nicht** im Fortschritts-Schema, dessen Export der Nutzer weitergibt. Die Seite
  sagte das bis v207 selbst (`editor_hinweis`); der Absatz ist auf Wunsch raus —
  die Tatsache bleibt, sie steht jetzt nur noch hier und in `js/github.js`.
- **Zweig statt `main`.** Der Editor committet nach `shows/editor`, nie direkt auf
  `main`. So läuft die CI, BEVOR netcup zieht. Der Preis ist ein Merge-Klick je
  Stapel; dafür kann ein Tippfehler die Seite nicht umwerfen.
- **`shows.json` wird VOM SERVER gelesen, nicht aus `daten`** — und zwar vom
  Arbeitszweig, wenn der der Basis voraus ist, sonst von `main`. Beides ist
  nötig: Der beim Seitenaufruf geladene Stand wäre veraltet, sobald zwischendurch
  gemergt wurde, und ein Zweig, der nach dem Mergen ZURÜCKLIEGT, darf nicht
  weiterbenutzt werden. Sonst macht der dritte Eintrag die ersten beiden wieder
  rückgängig — lautlos, weil JSON-Ersetzen keinen Konflikt erzeugt.
- **Ein Commit, nicht zwei** (Git-Data-API: Blob → Tree → Commit → Ref). Die
  Contents-API schriebe je Datei einen Commit und hinterließe zwischendurch ein
  Bild ohne Eintrag. Löschen läuft über `sha: null` im Baum, damit Eintrag und
  Bild im selben Commit verschwinden.
- **Zweignamen mit Schrägstrich dürfen NICHT `encodeURIComponent` sehen.** Aus
  `shows/editor` würde `shows%2Feditor`, und GitHub findet den Ref nicht mehr.
  `refPfad()` kodiert je Segment und lässt den Trenner stehen — im *Query*-Teil
  (`?ref=…`) ist die Kodierung dagegen richtig.
- **Das Bild wird im Browser gerechnet**, nicht von Hand vorbereitet: längste
  Kante 1400 px, WebP, Qualität absteigend bis unter 250 KB. `format` wird aus den
  gemessenen Maßen abgeleitet und nie getippt. **`imageOrientation: 'from-image'`
  ist Pflicht:** Handyfotos tragen ihre Drehung im EXIF, ohne das läge ein
  hochformatiger Flyer quer — und `format` wäre falsch GEMESSEN, also auch von der
  Prüfung nicht gefangen. HEIC dekodiert kein Browser; das meldet der Editor.
- **Die Prüfliste spiegelt `pruefe_shows()`** aus `scripts/validate.py` und sperrt
  den Speichern-Knopf bei Fehlern. Sie ersetzt die CI nicht, sie verhindert nur
  einen Zweig, der garantiert rot wird. Läuft eine Regel dort auseinander, gehört
  sie hier nachgezogen.
- **Die Vorschau benutzt `kachelHtml()`/`detailHtml()` aus `shows.js`**, nicht
  nachgebautes Markup. Eine zweite Fassung liefe auseinander und zeigte dann
  etwas, das die echte Seite gar nicht rendert. Deshalb sind die beiden Bauer
  exportiert und `detailHtml()` liefert einen String, statt selbst zu schreiben.
- **Rückfall ohne Token:** Bild und fertige `shows.json` zum Herunterladen, Ablegen
  von Hand auf github.com. Greift auch, wenn der Token abgelaufen ist.
- **`login` ist als Show-ID gesperrt** (`SHOWS_GESPERRTE_IDS` in `validate.py`).
  Eine Show mit dieser ID wäre unter `#/shows/login` nicht erreichbar — und das
  fiele NICHT auf: Die Übersicht zeigte die Kachel, erst der Klick landete im
  Editor. Der Dispatch in `js/app.js` prüft `segmente[1] === 'login'` deshalb VOR
  dem ID-Zweig.
- **Markdown-Teilmenge** in `js/markdown.js` (DOM-frei): Absätze, `**fett**`,
  `*kursiv*`, `[Text](https://…)`, `- `-Listen. **Escaping zuerst, Auszeichnung
  danach** — nach `esc()` gibt es keine spitzen Klammern mehr, also kann keine
  Ersetzung versehentlich Markup öffnen. Links nur mit `http(s)`. Fett vor kursiv,
  sonst reißt `**` auseinander.
- `#/shows/login` wird wie `#/intern` **nicht von GoatCounter gezählt** und steht
  in keiner Navigation.

## Interner Bereich (`#/intern`) — das Passwort ist der Schlüssel

Bettet das Arbeitsdokument des Kollektivs per iframe ein (`js/ansichten/intern.js`) —
**seit v220 ein Google Doc**, vorher CryptPad. Passwort eingeben → das Dokument
erscheint. Niemand muss eine Adresse eintragen. **Warum nicht mehr CryptPad:** cryptpad.fr
sperrt das Einbetten seiner Dokumente in **jedem** Rahmen („Einbettung ist für diese
CryptPad-Anwendung deaktiviert" — erst mit `/embed/`, dann auch mit der normalen
Adresse, in Chrome wie Firefox). Das ist eine Server-Einstellung dort, von hier nicht
zu umgehen. Der Preis des Wechsels: Google Docs ist **nicht** Ende-zu-Ende-verschlüsselt,
und Bearbeiten im Rahmen klappt nur für bei Google Angemeldete in Browsern, die
Drittanbieter-Cookies zulassen — der Ausweich-Link in den neuen Tab bleibt deshalb.

- **Die Adresse steht VERSCHLÜSSELT im Repo, nie im Klartext.** Bei CryptPad steckte der
  Schlüssel im URL-**Fragment**, bei einem Google Doc mit „Jeder mit dem Link“ ist die
  Dokument-ID dasselbe — die Adresse IST der Schlüssel; im Klartext
  committet wäre das Pad unwiderruflich öffentlich (Historie, Klone, Pages-Spiegel, SW-
  Cache). Deshalb liegt sie in `js/intern-schluessel.js` als PBKDF2(600 000 Runden)+AES-GCM-
  Chiffrat (`js/tresor.js`, WebCrypto, keine Bibliothek). Das eingegebene Passwort
  **entschlüsselt** — es gibt keinen Vergleichswert und keinen Hash im Quelltext; ein
  falsches Passwort scheitert am Auth-Tag von AES-GCM.
- **`validate.py` schlägt bei jeder Klartext-Dokumentadresse an** — CryptPad,
  `docs.google.com/{document,spreadsheets,presentation,forms}/d/…` **auch mit Konto-Index**
  (`/u/1/d/…`, so sieht die Adresse aus der Browserleiste bei mehreren angemeldeten Konten aus)
  und in der veröffentlichten Form (`/d/e/2PACX-…`), dazu `drive.google.com/file/d/…`,
  `/open?id=…` und `/drive/folders/…` (`PAD_ADRESSE`, über eingecheckte **und** noch nicht
  gestagte Dateien). Das ist der Riegel vor genau dem
  Fehler, der sich nicht zurücknehmen lässt.
- **Neue Adresse oder neues Passwort:** `scripts/verschluessele_pad.mjs` (Werte über
  Umgebungsvariablen `PAD_EINBETTEN`/`PAD_OEFFNEN`/`PAD_PASSWORT`, mindestens 16 Zeichen,
  Gegenprobe vor dem Schreiben), danach `CACHE` erhöhen. Zwei Adressen: `einbetten` (fürs
  iframe) und `oeffnen` (für den Ausweich-Link im neuen Tab); derzeit beide die
  `…/edit`-Adresse des Google Docs. (Die Variablennamen heißen historisch `PAD_*`.)
- **Die Stärke hängt allein am Passwort.** Das Chiffrat ist öffentlich, raten geht offline;
  die PBKDF2-Runden bremsen, ein kurzes Wörterbuchwort rettet das nicht. **Nie ein Passwort,
  das schon einmal im Quelltext stand** — `verzerrer` (bis v211 hier im Klartext, und
  weiterhin der Vorhang vor dem Shows-Editor) ist verbrannt. Das Passwort wird nur mündlich
  bzw. direkt weitergegeben, nie in Repo, Issue oder PR.
- **Getrimmt und klein geschrieben** (`normalisiere()` in `tresor.js`): Telefon-Tastaturen
  setzen den ersten Buchstaben groß. Gilt beim Verschlüsseln wie beim Entschlüsseln — an
  einer Stelle geändert, passt kein Passwort mehr.
- **Weder Passwort noch Adresse dürfen in die URL.** `js/app.js` zählt die volle Hash-Route
  samt Query an GoatCounter; ein `#/intern?pw=…` schriebe das dauerhaft in ein fremdes
  Analytics-Log. Aus demselben Grund zählt der Router `#/intern` **gar nicht** mit.
- **Passwort und entschlüsselte Adresse liegen nirgends.** Nur flüchtiger Modul-State —
  nicht in `zustand.js` (dessen `exportiereZustand()` landet in der herunterladbaren
  Backup-JSON, die Nutzer weitergeben), nicht in `localStorage`, nicht in der URL. Ein
  Reload fragt erneut, **und ebenso das Verlassen der Route**: Der Aufräum-Haken setzt den
  Zustand zurück, wer zurückkommt, gibt das Passwort noch einmal ein und klickt „Öffnen“.
  Sonst lüde der Rahmen beim zweiten Besuch derselben Sitzung ohne den Klick, auf den sich
  der Datenschutzabschnitt stützt. (Eine Neuzeichnung derselben Route — Themenwechsel — läuft
  nicht durch den Haken und lässt den Bereich offen.) Wer während der etwa einsekündigen
  Schlüsselableitung wegnavigiert, entsperrt nichts mehr (`form.isConnected`).
  **WebCrypto gibt es nur in sicheren Kontexten** (https, localhost): Über eine LAN-Adresse
  per http meldet die Seite `intern_kein_krypto` statt „Passt nicht“ — sonst suchte man bei
  richtigem Passwort den Fehler an der falschen Stelle.
- **Erst nach dem Passwort.** Das iframe entsteht erst, wenn die Entschlüsselung geklappt
  hat — also nach dem Klick auf „Öffnen“, nie im gerenderten Markup.
  Ohne Klick gibt es keinen Verbindungsaufbau, keine IP-Übermittlung und keine Cookies auf
  der fremden Origin — das ist der ganze Grund, warum der Datenschutzabschnitt kurz bleiben
  kann. Beim Routenwechsel räumt ein `registriereAufraeumen`-Haken es ab.
- **Der Ausweich-Link steht IMMER da**, nicht bedingt. Eine blockierte Einbettung
  (`X-Frame-Options`/`frame-ancestors` des Dienstes) ist aus dem Elterndokument **nicht**
  zuverlässig erkennbar: `onerror` feuert nicht, `load` verhält sich je nach Browser anders,
  `contentDocument` ist cross-origin unlesbar. Ein leeres iframe ist dann ärgerlich statt
  kaputt.
- **Zur `sandbox` ehrlich bleiben:** Ein Editor wie Google Docs (früher CryptPad) braucht
  `allow-scripts` UND `allow-same-origin` (Sitzung, eigener Speicher) — zusammen hebt das
  den Schutzwert für diese Origin weitgehend auf. Was sie hier wirklich leistet, ist das
  **fehlende** `allow-top-navigation`: Ohne das kann die eingebettete Seite ZERRER nicht
  wegnavigieren. Enger gesetzt bricht das Dokument, statt sicherer zu werden. Die
  vollständige Liste steht in `haengeRahmenEin()` (`js/ansichten/intern.js`):
  `allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms
  allow-downloads allow-modals allow-storage-access-by-user-activation`. Letzteres, damit
  das Dokument in Firefox/Safari nach einem Klick um seinen Speicher bitten kann. Dazu
  `title` (WCAG), `referrerpolicy="no-referrer"` und `allow="clipboard-read;
  clipboard-write"` — ein Editor ohne Einfügen über das Menü ist kaputt; Kamera, Mikrofon,
  Standort bleiben zu.
- **Gesperrter Drittanbieter-Speicher im Rahmen ist eine Browser-Einstellung, kein Fehler
  hier.** Das war der Befund bei CryptPad („CryptPad needs localStorage to work“) und
  äußert sich bei Google Docs als Anmeldeaufforderung im Rahmen. Blockiert der Browser
  Drittanbieter-Cookies (Chrome-Einstellung bzw. Inkognito, Brave standardmäßig), sperrt er
  auch den Speicher eingebetteter fremder Seiten. Nachgestellt mit einer Attrappe:
  Standardeinstellung → Speicher geht; Drittanbieter-Cookies blockiert → `SecurityError`,
  **mit und ohne** unsere `sandbox`. Von der einbettenden Seite aus ist das weder
  abstellbar noch zuverlässig erkennbar. Abhilfe beim Nutzer: Ausnahme für `zerrer.org`
  erlauben, oder der Ausweich-Link.
- **Entschlüsselte Adressen werden geprüft** (`https:` und parsebar, `istBrauchbar()`). Ohne das nähme das iframe
  auch `javascript:`/`data:` entgegen.
- **Datenschutz mitziehen:** `data/app-info.json` → `rechtliches.datenschutz` trägt den
  eigenen Abschnitt „Eingebettetes Dokument (interner Bereich)“ — Anbieter Google, keine
  Ende-zu-Ende-Verschlüsselung, Drittland USA; die Aussage „GoatCounter ist die
  einzige Ausnahme" steht dort jetzt mit dem Zusatz „beim normalen Besuch“.

## Trainings-Loop (Unterbau)

Der Trainings-Loop (zeigen → üben → markieren → Fortschritt sehen) hebt vorhandene
Struktur, statt neue Inhalte zu verlangen. Der Unterbau (§0 der Übergabe):

- **Such-/Metadaten-Index** `data/index.json` (generiert via `scripts/build_index.py`,
  eingecheckt wie `grafiken.json`). Ein Eintrag je Baustein/Fehlerbild: Facetten
  (`domaene/kompetenzstufe/stil/spielziele/typ`), `voraussetzungen`, `hat_demo` und
  ein gedeckeltes, kleingeschriebenes `text`-Token-Feld für die reine In-Memory-Suche
  (kein externer Index, keine Lib). `typ` ist abgeleitet (`uebung`/`reflexion`/
  `fehlerbild`). Geladen in `js/daten.js` als `daten.suchindex`.
- **Fortschritts-Store = `js/zustand.js`** (kein zweiter Store — das versionierte
  Ein-Schlüssel-Schema bleibt kanonisch). **Schema 2** ergänzt additiv:
  `status` (baustein-gebundener Mastery-Zustand `neu`/`in_arbeit`/`sitzt`, getrennt
  vom teil-genauen `fortschritt`), `log` (Übe-Tagebuch), `ziele`, `bestwerte`,
  `meilensteine`, `onboarding`. Alt-Stände (Schema 1) heben sich per `tiefMerge`
  verlustfrei. Neu: `exportiereZustand()`/`importiereZustand()` (portables
  JSON-Backup, kein Konto). Jeder Mutator persistiert über `schreibe()`; Sichten
  rendern nach einer Änderung über das `app:rendern`-Ereignis (`neuRendern`) neu.
- **Optionales Baustein-Feld `tempo`** (`{start, ziel, puls?}`, BPM, neben dem
  Übungsteil, weil sprachneutral): der Tempo-Anker einer Übung, derzeit an 145
  Übungen. Die Ansicht zeigt ihn direkt hinter dem Ziel, samt Link ins Metronom
  (`bpm` = Start, `ziel` = Rampenziel; die Rampe schaltet der Link **nicht** ein).
  Dieselbe Vorbelegung trägt der „Passendes Werkzeug“-Chip — vorher öffnete jede
  Timing-Übung pauschal mit 160 BPM, auch Einsteiger-Übungen und Doom-Grooves.
  `start == ziel` heißt festes Tempo (Doom, Pocket, Stopps); `ziel < start` ist
  erlaubt, bei Doom/Sludge ist langsamer die Steigerung. `puls: "achtel"` für
  ungerade Takte, in denen der Klick die Achtel zählt. Bewusst **ohne** Tempo
  bleiben Übungen ohne festen Wert: mehrere Tempi in einer Übung (Powerviolence-
  Kanten), Tempo relativ zum eigenen Maximum, reine Klang-/Stimmübungen.
  `validate.py` prüft Grenzen (40..260 wie die Metronom-Regler) **und dass jede
  BPM-Zahl im Übungstext in die Spanne passt** (±5) — Text und Tempo-Zeile stehen
  auf derselben Seite, wie Lehrgrafik und Hörbeispiel.
  Dieselbe Prüfung gilt für `demonstration.bpm`: Das Hörbeispiel muss in der Spanne
  der Übung liegen (vorher lagen 19 Demos daneben, meist über dem Zieltempo).
- **Optionales Baustein-Feld `demonstration`** (rückwärtskompatibel): `pattern`
  (Rhythmus-Raster, `spuren[].instrument/schritte`), `tab` (Saite × Zeit,
  `events[].saite/bund/technik`; `saiten_reihenfolge` ist Pflicht, sonst steht das Tab
  kopf; `klang: "clean"` spielt die cleane statt der verzerrten Gitarre) oder `hoerbeispiel` (`verweis_genre`). Abgespielt
  über den **Audio-Kern der Werkzeuge** (Sample-Bank, Synthese als Rückfall). `validate.py`
  akzeptiert Abwesenheit und prüft bei Anwesenheit die Struktur (erlaubte
  Instrumente/Techniken, Rasterlänge = `aufloesung*takte`, `saite` 1..6).
  **Betonung** (optional, additiv): `-1` leise (Ghost Note) / `0` normal / `+1`
  betont — beim Pattern als Liste `betonung` je Spur (gleich lang wie
  `schritte`), beim Tab direkt am Ereignis. Ohne diese Ebene klingen Akzent-,
  Ghost-Note- und Rebound-Übungen wie eine Reihe gleich lauter Schläge, also
  genau NICHT wie das, was ihr Übungsteil beschreibt. Umgesetzt ist sie über
  **drei vorbereitete Gain-Knoten je Wiedergabe** (`js/ansichten/demonstration.js`),
  nicht über einen Pegel-Parameter an den Stimmen: Die Stimmen sollen live und
  im `OfflineAudioContext` identisch klingen, und ein Knoten je Schlag wären
  bei 16 Schlägen im Takt mit Schleife hunderte Knoten pro Minute.

## Verifikation (Pflicht vor jedem Commit)

```sh
python3 scripts/validate.py              # Cross-File-Konsistenz über den gemischten Pool
python3 scripts/pruefe_labels.py         # t()-Aufrufe ↔ ui-Labels: fehlende Schlüssel, Platzhalter
python3 scripts/lift.py                  # idempotent — Titel nach data/labels/de.json geliftet
python3 scripts/build_grafiken.py --check # Grafik-Bundles aus den Quellen reproduzierbar
python3 scripts/build_marken.py --check   # Marken-Masken aus den Logo-Quellen reproduzierbar
python3 scripts/build_portraets.py --check # Kollektiv-Porträts aus der Quelle reproduzierbar
python3 scripts/pruefe_version.py <PR> origin/main  # CACHE = zerrer-v<PR-Nummer> (CI bei jedem PR)
python3 scripts/build_seiten.py --check   # Tier-2-SEO-Seiten + Sitemap aus den Quellen reproduzierbar
node scripts/pruefe_sw_routen.mjs        # Offline-Rückfall in sw.js kennt jede statische Seitenart
python3 scripts/pruefe_zerrlabor.py      # Zerr-Kennlinien treffen ihre Sollwerte
python3 scripts/pruefe_zerrlabor_mutation.py  # …und die Pruefung schlaegt bei Fehlern auch an
python3 scripts/pruefe_boxen.py          # Box-Impulsantworten treffen ihre Beschreibung
python3 scripts/pruefe_boxen_mutation.py # …und die Pruefung schlaegt bei Fehlern auch an
node scripts/pruefe_tonhoehe.mjs         # Stimmgeraet deckt den ganzen Stimmungs-Pool ab
node scripts/pruefe_partitur.mjs         # Zeitplan des Noten-Werkzeugs (Wiederholungen, Tempo, Spielweisen)
node scripts/pruefe_schlagzeugnoten.mjs  # Schlagzeugnoten: dieselben Schläge wie im Raster, jeder Takt genau gefüllt
node scripts/pruefe_tonlehre.mjs        # „Töne & Akkorde“: Stufen, Akkordnamen, Akkorde einer Tonart
node scripts/pruefe_zeitlupe.mjs         # Zeitlupe: Tonhöhe bleibt, Tempo und Schleife stimmen (echtes WASM)
node scripts/build_gitarrenprobe.mjs --check  # Klangproben aus dem Rohbestand reproduzierbar
node scripts/build_samples.mjs --check   # Sample-Bank aus den ElevenLabs-Rohdateien, Grundtöne ±10 Cent
node scripts/build_samples.mjs --beispiele --check  # Pegel der Klangbeispiele ±1 dB
node scripts/build_appicons.mjs --check  # App-Icons, favicon-96.png und favicon.ico aus favicon.svg
node scripts/build_share.mjs --check     # Vorschaubild (og:image) aus Labels, Token und Schriften
                                         # (alle vier brauchen Chromium + Server auf :8123, daher nicht in der CI)
python3 -m http.server 8000              # dann im Browser / per Playwright durchklicken
```

Dieselben Prüfungen laufen bei jedem PR automatisch über
`.github/workflows/verify.yml` (plus JSON-Wohlgeformtheit und JS-Syntax) — lokal
vorab laufen lassen bleibt trotzdem schneller als auf die CI zu warten.

**Fallstrick JS-Syntaxprüfung:** `node --check <datei>` ist für die Module dieser
App **unbrauchbar** — enthält eine Datei ein `import`, erkennt Node sie als ESM
und liefert Exit 0 **auch bei kaputter Syntax**. Das betrifft praktisch jedes
Modul, die Prüfung wäre also durchgehend falsch-grün. Richtig ist
`node --check --input-type=module < datei.js`; nur `sw.js` (klassisches Skript,
kein Modul) wird mit dem einfachen `node --check sw.js` geprüft.

**Groessenbremse:** `validate.py` deckelt den eingecheckten Bestand — **1 MB je Datei**
und **30 MB insgesamt**, beides als Fehler. Anlass: Einmal sind 124 MB Rohaufnahmen
(122 FLACs, zusammen 124 MB) in `main` gelandet und erst Monate später aufgefallen;
herausholen liess sich das nur mit einem Rewrite der Historie, der 429
Commit-Signaturen vernichtet und jeden bestehenden Klon ungültig gemacht hat.
**Zwei Grenzen, weil eine nicht reicht:** Der eingetretene Fall war keine einzelne
fette Datei, sondern die Menge — eine Pro-Datei-Grenze bei 2 MB hätte gar nichts
gemeldet. Beide sind bewusst **Fehler statt Warnungen**: Ein Hinweis, den man
wegklicken kann, hätte den Fall nicht verhindert. Wird eine Grenze zu eng, gehört
sie im Diff hochgesetzt — von einem Menschen, mit Begründung. Geprüft wird der
**eingecheckte** Bestand (`git ls-files`), nicht der Arbeitsbaum: Ein Lauf über das
Dateisystem schlüge bei jedem lokalen `node_modules` an, und eine Prüfung, die
ständig falsch meldet, wird bald ignoriert.

**Es gibt kein `tests/`-Verzeichnis** (der Fork-Testlauf war crossminton-spezifisch und wurde
entfernt). `scripts/validate.py` spiegelt die Engine-Prüfungen (`pruefeDaten` + Kahn-Topo aus
`js/graph.js`): eindeutige IDs, auflösbare `voraussetzungen`, keine Zyklen, genau ein
Aufgabenteil je Baustein, gültige Vokabelwerte, echte Umlaute, gelieftete Titel.

**Playwright** (Chromium unter `/opt/pw-browsers/chromium`, `localStorage` per
`addInitScript` *vor* `goto` seeden mit Schlüssel `moshschool.zustand.v1`): prüfe Dunkel-Default,
Themen-/Kompetenz-/Genre-Achse und Deep-Links der neuen Bausteine — **ohne Konsolen- oder
404-Fehler**. Beide Themes (dunkel/hell/auto) rendern.
**Fallstrick Offline-Test:** `context.setOffline(true)` schaltet nur den Seitenkontext
offline — der Service Worker holt weiter übers Netz. Ein so „offline“ geprüfter Abruf
prüft also den Netzpfad, nicht den Cache. Für eine echte Offline-Prüfung den lokalen
Server stoppen.

## CI / Design (grungy, düster, hart — hardcorig)

Farben/Typografie sind CSS-Variablen in `css/app.css` (`:root`) — Ansichten lesen **nur
Tokens**, nie harte Farben.

- **Dunkel ist Default.** Beide Umschalter (Kopfzeile + Profil) setzen
  `einstellungen.thema` (`auto`/`hell`/`dunkel`); das **Inline-Skript im `<head>`** von
  `index.html` setzt `data-theme` flackerfrei vor dem ersten Anstrich, `wendeThemaAn()`
  (`js/oberflaeche.js`) zur Laufzeit. **Wichtig:** Das Inline-Skript liest denselben
  `localStorage`-Schlüssel wie `js/zustand.js` (`moshschool.zustand.v1`) — bei einer
  Schlüssel-Änderung beide nachziehen. Der Kopfzeilen-Knopf zeigt das Thema, in das er
  **wechselt**, nicht das geltende (ein Knopf, der den Ist-Zustand zeigt, wird
  regelmässig andersherum gelesen); das `aria-label` sagt es ausdrücklich. Er hängt am
  Ereignis `app:thema`, das `wendeThemaAn()` feuert — **nicht** am eigenen Klick: Das
  Profil-Auswahlfeld rendert bewusst nicht neu (sonst verlöre es den Fokus), und ohne
  den Mithörer blieb der Knopf nach einer Umstellung im Profil auf dem alten Symbol
  stehen und bot den Wechsel in das Thema an, das bereits galt.
- **Hell ist ein eigener Zustand, kein aufgehelltes Dunkel.** Weisses Blatt: `#ffffff`
  als einzige Fläche, **keine Schatten**, Hero-Fotos in **Graustufen**
  (`--bild-saettigung: 0`), neutrale statt warmer Tinte. Was im Dunkeln der
  Versatz-Schatten leistet — Container trennen —, leistet hier die Tintenkante
  (`--karten-kante`, 1px). **Die Kante ist eine Klick-Zusage**: Sie erscheint nur
  an `a.karte-link`, `button.karte` und `.station` — Heros, `.abschnitt` und reine
  Inhalts-Karten bleiben randlos und tragen ihre Struktur über Überschrift und
  Abstand. Dieselbe Regel gilt für Hover (Kante rot, Anheben): nur wo geklickt
  werden kann. Die Breite (`--karten-kante-breite`) liegt an **allen** Containern
  transparent an, damit das Setzen der Farbe keinen Layout-Sprung auslöst.
  Trennlinien *innerhalb* eines Containers sind keine Ränder und laufen über
  `--trennlinie` (hell deutlich leichter als `--linie`, dunkel identisch) — sonst
  zerschneidet jede Listenzeile die Karte. Alles davon steht **ausschliesslich als Token** im Block
  „HELLES THEMA — weisses Blatt“ **am Ende von `css/app.css`** (er muss später
  stehen als die `--bild-*`-Tokens). Der Block enthält bewusst **keine
  Komponentenregel**: Lässt sich etwas nicht abschalten, wird der Wert oben zum
  Token gemacht (so entstanden `--schatten-leiste/-schublade/-dialog/-ring`,
  `--filter-marke/-medaille`, `--schatten-plastisch`, `--karten-kante`,
  `--karten-kante-breite`, `--trennlinie`, `--widget-kante`, `--hero-rueckhalt`,
  `--balken-spur`, `--hue-kachel-bg`, `--trainer-bg`). **Hero-Text über Fotos:**
  Der flächige `.genre-landing-scrim` läuft erst ab 62 % Höhe an — Titel und
  Fließtext sitzen darin, die kleine Hue-Augenbraue steht darüber im Bild. In
  Graustufen trifft sie regelmäßig Mittelgrau, deshalb trägt
  `.genre-landing-inhalt::before` (über `--hero-rueckhalt`, nur hell) denselben
  textnahen Rückhalt wie `.bildkachel-inhalt::before`. Er reicht seitlich
  bewusst über den Hero hinaus (`inset: … -100% … -2.5rem`), sonst steht seine
  Kante als heller Kasten im Foto.
  **Fallstrick:** `box-shadow: none, inset …`
  ist ungültig — ein abzuschaltender Schatten in einer *Liste* wird zum
  Null-Schatten `0 0 0 0 transparent`, nicht zu `none`. Die Hell-Selektoren
  (`:root[data-theme='hell']` + `@media (prefers-color-scheme: light) :root:not([data-theme='dunkel'])`)
  schliessen Dunkel beide aus — deshalb braucht es keine Rücknahme, dafür die
  Doppelung des Token-Blocks.
- **Hero-Aufbau** (`landingHeroHtml`): Augenbraue → H1 → Unterzeile, alle drei in
  `var(--tinte)` und mit `--hero-textschatten` (dunkel schwarz, hell weiß) — die
  Buchstabenkante muss über jedem Bildausschnitt halten. Die Augenbraue trägt
  **kein Symbol und keine Fläche**: Das kleine Akzent-Icon stand im Foto und war je
  nach Bildstelle nicht zu erkennen, ein weißer Chip war ein zweites Kästchen über
  dem Titel. Mit `augenbraueHref` wird sie zum Link auf ihren Bereich. Für HTML
  statt Text in der Unterzeile gibt es `untertitelHtml` (so sitzt der Stufen-Chip
  im Baustein-Hero).
- **Hero-Text steht in derselben Spalte wie der Fließtext.** Der Hintergrund läuft
  randlos (`width: 100vw` + negative Margins), das Innenmass spiegelt `main` GENAU:
  `max(1rem, calc(50vw - 21rem))` bzw. ab 768 px `max(1.5rem, calc(50vw - 20.5rem))`
  — 22rem für die halbe `max-width` **minus** dessen eigenes Innenmass. Heros tragen
  deshalb auch **keine** (auch keine transparente) Kante: ihre 2 px schöben den Text
  um genau diese 2 px aus der Spalte.
- **Lila ist Akzent** (Links, Aktion, Aktiv-Zustand, Icons), keine Flächenfarbe;
  Ampellogik für Status (offen/teilweise/erledigt). Hell & Dunkel über denselben Token-Satz.
  Bis v220 war der Akzent Blutrot; seit dem Farbwechsel ist es Lila, **zwei Töne, einer je
  Thema**: `--primaer` `#5b16a8` hell (9,9:1 auf Weiß), `#b57bff` dunkel (6,8:1 auf dem
  Schwarz). Ein einziger Ton kann für Text auf Weiß und auf Schwarz nicht beides Mal 4,5:1
  halten — das ist rechnerisch ausgeschlossen, deshalb hat die App auch schon beim Rot zwei
  Töne gehabt. **Warn- und Fehlerzustände bleiben ROT** (`--signal-rot*`: `.zerr-warnung`,
  `.intern-fehler`, `.editor-fehler`, `.chip-rot`, `.knopf-gefahr`): Rot heißt dort
  „Achtung“, nicht „Marke“. Nie `--primaer` für eine Fehlermeldung nehmen — ein lila Fehler
  wird nicht als solcher gelesen.
  **Primär-CTA:** hell lila mit **weißer** Schrift (9,9:1 — Tinte auf `#5b16a8` wären nur
  1,9:1), dunkel umgekehrt weiße Fläche mit Tinte und erst im Hover lila gefüllt (Tinte auf
  `#b57bff`: 6,8:1).
  Quittier-CTAs (`[data-quittiere]`) sind davon ausgenommen und behalten ihren
  Ghost-Look, der Zustand zeigt statt Wichtigkeit — **mit eigener Schriftfarbe**
  (`var(--tinte)`), sonst erben sie das Weiß des gefüllten Knopfes und stehen
  hell auf hell. **Jeder** Knopf fällt im Hover lila (Sekundär wie Primär); der
  Hover ändert nur die Farbe, nie den Schatten — ein mitwachsender Schatten
  lässt den Knopf beim Überfahren zappeln.
- **Kopfzeilen-Knöpfe** (Hamburger, Lupe): weißes Zeichen auf schwarzem Grund, im
  Hover lila gefüllt. Sie sind Navigation, kein Inhalt — Schwarz setzt sie in beiden
  Themen gleich ab, ohne Lila zu verbrauchen (das gehört der Aktion).
- **Icons in aktiven Chips erben die Schriftfarbe** (`.chip-akzent .fa-solid`,
  `.chip.aktiv .fa-solid`). Ohne das behalten sie ihr globales Lila und stehen im
  gefüllten Zustand lila auf lila — unsichtbar genau dann, wenn der Filter greift.
  Im Ruhezustand bleibt das lila Icon der Akzent auf neutraler Fläche.
- **Eine Größe für alle Knopf-Varianten** (`min-height: 40px`, `0.82rem`) und
  **ein Radius für alles** (`--radius`, 2px). Beides ist schon zweimal
  auseinandergelaufen: einmal, als nur der Primärknopf verkleinert wurde, und
  einmal über die Pillen-Radien der Mastery-Knöpfe aus dem Fork.
- **Hover an Containern** ist **gestrichelte Tinte**, nicht Lila: Lila ist die
  Aktionsfarbe und nutzt sich als Rahmen um jede Kachel ab. Die Strichelung wirkt
  nicht-farblich und in beiden Themen; nur der Stil wechselt, die Breite bleibt.
- **Schreibmaschinen-Display-Schrift** (**Special Elite**, lokal als
  `assets/fonts/special-elite-latin-400-normal.woff2`) für H1/H2/H3 und
  `.abschnitt-titel` — gesetzt in `css/app.css` (`font-weight: 900`, Versalien).
  **Fließtext Roboto** (`assets/fonts/roboto-latin-*.woff2`, 400/500/700). Hart-kantige
  Container, versetzte Schatten, Grain-Overlay. **Lizenzen der Schriften:** Special Elite
  Apache 2.0, Roboto und New Rocker SIL OFL 1.1 — je eine `assets/fonts/LICENSE-*.txt`
  neben den Dateien. Die Dateien sind die unveränderten Subsets aus `@fontsource/*` 5.3.0
  (Byte-Vergleich); wer eine Schrift aktualisiert oder ersetzt, tauscht die Lizenzdatei
  mit aus. Roboto stand hier lange als „Apache 2.0“ im CSS-Kommentar — die neuere Roboto
  (Version 3) ist OFL, und die Lizenzdatei war immer die richtige.
- **Marken-Grafik (Logo):** Vier Marken — Bildmarke (quadratisch), Wortmarke und
  je eine WortBildmarke für „Mosh Skool“ und „Kollektiv“. Sie sind **zweifarbig**:
  lila Zerre-Zeichen (`--marke-farbe: #9146ff`, BEWUSST nicht `--primaer` — der
  Akzent kippt mit dem Thema, ein Logo-Lila darf das nicht; 4,6:1 auf Weiß, 4,2:1 auf dem
  Schwarz der Kopfzeile, für ein Logo genügen 3:1) plus eine Fläche, die
  mit dem Thema kippen muss. Deshalb **keine `<img>`, sondern CSS-Masken**: Ein
  `<img>` trägt seine Farben in sich, und ein Wechsel per `prefers-color-scheme`
  hinge am Betriebssystem statt am Themen-Umschalter (der drei Stellungen hat).
  `scripts/build_marken.py` zerlegt die Quellen in `scripts/marken_quelle/` in je
  eine Farb- und eine Tinten-Ebene nach `assets/images/marke/`; `.marke-zeichen`
  legt sie als `::before`/`::after` übereinander (`--check` meldet Drift). **Die Dateien
  `*-rot.svg` heißen nach der Farbe der QUELLE** (`scripts/marken_quelle/*.svg` tragen das
  ursprüngliche `#fa100d` und sind der Selektor der Zerlegung), nicht nach der gerenderten
  Farbe: Es sind reine Masken, gefärbt wird allein über `--marke-farbe`. Umbenennen würde
  `build_marken.py`, CSS, `SHELL` und `validate.py` anfassen und nichts verbessern.
  **Fallstrick:** Einfarbige Marken brauchen `.marke-einfarbig` — ohne das
  `content: none` legte `::after` eine volle Fläche darüber, denn
  `mask-image: none` maskiert nichts weg, es zeigt alles. Die `url()` stehen
  relativ zu `css/app.css` und greifen deshalb unverändert auf den statischen
  Seiten aus wechselnder Verzeichnistiefe. Eingesetzt: Kopfzeile (Bildmarke),
  Menükopf und Fußzeile (Wortmarke), Lernen-Hub
  (Vollmarke „Mosh Skool“) und
  Kollektiv-Seite (Vollmarke „Kollektiv“, größere Variante
  `.marken-lockup-gross`). **Der Startseiten-Hero trägt KEINE Bildmarke mehr** —
  dort steht der Schriftzug allein und linksbündig, in derselben Kante wie die
  Marken-Zeilen und CTAs darunter.
  **Fallstrick dabei:** `passeMarkeGroesseAn()` in `js/hero-glitch.js` maß Logo +
  Wort + Spalt, um den Schriftzug die Textspalte exakt füllen zu lassen — und
  stieg mit `if (!logo || !wort) return;` aus, sobald das Logo fehlte. Die
  Anpassung lief damit gar nicht mehr und der Schriftzug fiel still auf den
  `clamp()`-Erstanstrich zurück. Sie misst jetzt nur noch das Wort.
  **„Weiß“ ist keine Farbe, die man hier setzen kann:** Menü und Fußzeile liegen
  im hellen Thema auf Weiß. Die Marken laufen deshalb über `currentColor` — im
  dunklen Thema sind sie weiß, im hellen werden sie zu Tinte.
  **Die Fußzeile trägt keine Trennlinien mehr** — weder nach oben noch vor der
  Haltungszeile. Sie hat eine eigene Fläche, die sie ohnehin absetzt; die Linien
  standen über einem ohnehin gedrängten Block. Getrennt wird jetzt über Abstand,
  und der Block hat insgesamt mehr Luft bekommen. **Beide Fußzeilen-Reihen liegen
  auf der Breite von `main` (44rem)** — vorher stand der Footer auf einem eigenen,
  breiteren Band und sprang gegenüber dem Inhalt darüber aus der Flucht. Der
  Markenblock (Wortmarke + versale, zentrierte Zeile aus `marke_footer_claim`)
  sitzt in einer eigenen, schmalen Spalte ganz rechts.
  **Fallstrick dabei:** Die Marke braucht dort eine feste Breite. Seit der Block
  zentriert in einer `auto`-breiten Grid-Spalte sitzt, hat sein Container keine
  eigene Breite mehr — ein `min(100%, …)` löste gegen 0 auf und die Marke war
  schlicht weg, ohne Fehlermeldung.
- **Der Schriftzug spiegelt die letzten drei Buchstaben** („ZER“ + verkehrtes
  „RER“, `wortmarkeSchriftzug()` in `js/genre-inszenierung.js`) — so steht es auch
  in der gezeichneten Wortmarke. Er gilt an **beiden** Textstellen: Startseiten-Hero
  und Kopfzeile (`beschrifteRahmen()` setzt `.marke-text` deshalb per `innerHTML`).
  Die statischen Seiten haben kein JS und bauen ihn in `wortmarke_schriftzug()`
  (`scripts/build_seiten.py`) nach — vier Zeilen, die mit der JS-Fassung
  mitgeändert werden müssen; beide Kommentare sagen es. „RER“ ist ein Palindrom, eine Spiegelung dreht
  deshalb nur die Glyphen, nicht ihre Reihenfolge. **`js/hero-glitch.js` klont
  `innerHTML`, nicht `textContent`:** Sonst trüge die Basis das gespiegelte Wort,
  jede Glitch-Ebene darüber aber das ungespiegelte. **Der Glitch läuft nur 4,5 s
  sichtbarer Zeit** (`LAUFZEIT_MS`), danach steht der Schriftzug ruhig (`beruhige()`):
  WCAG 2.2.2 verlangt für Bewegung, die von selbst beginnt und länger als fünf Sekunden
  dauert, eine Möglichkeit zum Anhalten — ein Ende braucht kein Bedienelement mitten im
  Hero. Gezählt wird die Zeit, in der Frames laufen, nicht die Wanduhr: Scrollt der Hero
  weg oder ruht der Tab, steht der Schriftzug sonst still, ohne dass jemand je etwas
  gesehen hätte. `prefers-reduced-motion` schaltet den Effekt ganz ab. Das Lila der
  Farbauszüge liest der Effekt aus `--marke-farbe`, es steht nicht im Skript.
- **Favicons/App-Icons** liegen in `assets/images/favicon/` (plus `favicon.ico`
  im Wurzelverzeichnis). Die gelieferten Apple-Touch- und PWA-Grössen hatten
  einen transparenten Hintergrund mit weisser unterer Marken-Hälfte — auf hellem
  Grund blieb davon nur die Spitze übrig. Sie werden deshalb von
  `node scripts/build_appicons.mjs` aus `favicon.svg` gerastert (braucht Chromium,
  läuft nicht in der CI) — **alle**, auch `favicon-96.png` und `favicon.ico` (drei
  Größen als PNG im ICO-Rahmen). Beim Wechsel von Rot auf Lila blieb sonst genau das ICO
  stehen, weil es früher kein Skript erzeugte. Die Farbe des Zeichens steht als
  `#9146ff` in `favicon.svg` — eine der wenigen Stellen, an der sie fest verdrahtet sein
  muss (eine SVG-Datei kennt `--marke-farbe` nicht). Im Manifest stehen sie **ohne** `purpose: maskable`:
  Das Motiv ist ein abgerundetes Quadrat, kein randlos gefülltes Bild. Die App läuft
  auch quer (`orientation: any`), sonst sperrte die installierte Fassung Tablets auf
  Hochformat.
- **Vorschaubild (`og:image`)**: `assets/images/marke/share.png`, 1200 × 630, erzeugt von
  `node scripts/build_share.mjs` (Chromium, nicht in der CI). Alles darin kommt aus
  bestehenden Quellen — Schriftzug und Subline aus den Labels (`app_titel`,
  `hero_untertitel`), das Lila aus `--marke-farbe`, Tinte und Grund aus `--tinte` und
  `--hintergrund` des (letzten) dunklen Themenblocks, Schrift und Zeichen aus denselben
  Dateien wie die App. Das Skript wartet auf Schrift und Masken statt auf einen festen
  Timeout — sonst käme auf einer langsamen Maschine ein Bild ohne Zeichen heraus. Es kippt nicht mit dem Thema (wie ein Flyer). Es steht
  **bewusst nicht in der SW-`SHELL`** — nur fremde Server holen es —, und `validate.py`
  meldet es als Fehler, wenn es doch dort steht, wenn die Datei fehlt oder nicht
  1200 × 630 misst. `index.html` und `build_seiten.py` tragen `og:image` und
  `twitter:card=summary_large_image`.
- **Marken-Schrift New Rocker** (lokal als `assets/fonts/new-rocker-latin-400-normal.woff2`,
  nur Gewicht 400 — SIL OFL, `assets/fonts/LICENSE-new-rocker.txt`): trägt
  **ausschließlich das Wort „ZERRER“ als Logo**, ursprünglich an drei Stellen — Kopfzeile
  (`.marke-text`), Startseiten-Hero (`.startseite-hero-marke`, inkl. Glitch-Effekt) und
  Footer). **Der Footer ist inzwischen raus** — dort steht die gezeichnete
  Vollmarke; es bleiben Kopfzeile und Hero. Jede Stelle setzt `font-family`/`font-weight`
  explizit selbst (eigene Regeln in `css/app.css`, je mit `'New Rocker', 'Special Elite',
  cursive` und `font-weight: 400` — sonst würde der Browser aus einem geerbten
  900-Gewicht einen unsauberen synthetischen Fettdruck fälschen, da New Rocker nur 400
  vorliegt). **Fallstrick behoben:** Vorher lasen `.footer-marke-name`/`.genre-abschnitt-titel`
  u. a. das nirgends definierte Token `--schrift-display` und fielen still auf `inherit`
  zurück; `.genre-abschnitt-titel` bleibt
  bewusst beim Fallback (kein Marken-Schriftzug).
- **Icons:** **Tabler Icons** (MIT), lokal eingebettet als **Inline-SVG-Masken** in
  `css/schriften.css` — keine Icon-Schrift, kein CDN. Jede `.fa-*`-Klasse trägt ein Tabler-
  Outline-SVG als CSS-`mask` (`--ti`), die Fläche kommt aus `background-color: currentColor`
  (erbt also die Textfarbe). Die alte `<i class="fa-solid fa-xxx">`-Markup bleibt bewusst
  erhalten (Klassennamen = FA-Konvention), nur die Darstellung ist Tabler-Outline statt
  gefüllt. **Neues Icon einbinden:** in `css/schriften.css` eine `.fa-<name> { --ti: url("data:…") }`-
  Zeile mit dem Tabler-SVG als Data-URI ergänzen (Quelle: `@tabler/icons` via npm, `icons/outline/`).
  Instrument-Symbole bleiben eigenständige **Inline-SVG** (`INSTRUMENT_SVG` + `domaeneIcon()` in
  `js/oberflaeche.js`); Baustein-Icons über `bausteinIcon()` aus `data/grafiken.json`.
- **Baustein-Grafiken:** Jeder Baustein hat eine abstrakte, monochrome SVG-Grafik
  (`data/grafiken.json`, `{id: "<svg…>"}`). Quelle der Wahrheit sind die deterministischen
  Generatoren `scripts/build_svg.py`/`build_svg2.py`/`build_svg3.py`/`build_svg4.py` sowie
  die eingecheckten Einzelmotive in `scripts/svg_static/`;
  `python3 scripts/build_grafiken.py` führt sie in dieser Reihenfolge aus und bündelt das
  JSON — **Motive dort korrigieren und neu generieren, nie SVGs/Bundle von Hand editieren**.
  **Jedes Motiv braucht eine Quelle**: entweder einen Generator ODER eine Datei in
  `svg_static/` — nie beides. `build_grafiken.py` prüft das über die ID-Mengen (`S` je
  Generator), nicht über den Inhalt: Bis v225 lagen alle 151 Tranche-3-Motive zusätzlich als
  inhaltsgleiche Kopie in `svg_static/`, und das Strichraster brachte die beiden Fassungen
  sofort auseinander. `python3 scripts/build_grafiken.py --check` baut nur in den
  Speicher und bricht ab, wenn das eingecheckte Bundle davon abweicht; damit fällt ein
  quellenloser Bundle-Eintrag sofort auf (genau so entstand einmal eine Drift von 183
  Motiven ohne Quelle, die den Vollbau unbrauchbar machte).
  Auch **Fehlerbilder** tragen Grafiken (Trainer-Layer): Tranche 3 komponiert sie
  deterministisch aus dem abgeblendeten Basis-Motiv plus gezacktem Riss (Seed =
  `crc32(fehlerbild_id)`) — sie werden nie einzeln gezeichnet, sondern folgen dem
  Basisbaustein automatisch. Die Grafiken nutzen ausschließlich `currentColor` und
  wirken deshalb **nur inline** (Registry `setzeGrafiken()` → `bausteinIcon()` in
  `js/oberflaeche.js`) — nie als `<img src>` einbinden. Formvokabular: Punkte = Puls ·
  Striche = gedämpft · Wellen = klingend · Bögen = Resonanz/Atem/Rebound · Ticks = Zeit ·
  Strichstärke = Gewicht · Rauigkeit (seeded Jitter) = Verzerrung/Harsh · Hohlkreise =
  Ghost Notes · Grid-Dichtewechsel = Tempo-/Metrik-Wechsel. **Strichraster:** Die Motive
  waren mit rund 40 Strichstärken zwischen 1 und 14 gezeichnet, die Hauptlinie lag je nach
  Motiv bei 1,5 oder bei 6 — nebeneinander sah das aus wie zwei Icon-Sätze.
  `scripts/strichraster.py` legt deshalb beim Bündeln jedes Motiv auf eine feste Skala:
  **Linien** auf 2 / 3 / 4,5 / 6,5 (fein/normal/kräftig/schwer), wobei die Hauptlinie
  eines Motivs (gewichteter Median nach Strichlänge) immer auf 3 landet und die übrigen
  ihr Verhältnis dazu behalten — „Strichstärke = Gewicht“ gilt also **innerhalb** eines
  Motivs, nicht mehr zwischen Motiven. **Marken** (breite, kurze Striche: Punkte,
  Schläge, Balken — dort IST die Breite die Form) rasten nur ein, auf 4,5 / 6,5 / 9 / 13,
  ohne Skalierung. **Doom und Sludge sind die Ausnahme mit Absicht:** Dort ist das
  Gewicht der Inhalt, auf der normalen Hauptlinie sah „Doom-Bass“ aus wie jede Welle.
  Motive, deren Baustein nur zu dieser Familie gehört (`stil` ⊆ doom/sludge/stoner_post,
  mit doom oder sludge darunter — derzeit 20), tragen doppeltes Gewicht: Hauptlinie 6,
  Stufen 4 / 6 / 9 (bei 9 gedeckelt — eine Akzentlinie von 13 war ein Klotz). Die Klasse
  kommt aus den Inhaltsdaten (`schwere_ids()`), ein neuer Doom-Baustein wird von selbst
  schwer; gemischte wie Powerchords bleiben normal. **Hohlkreise bleiben hohl:** Ein
  gestrichener Kreis ist eine Ghost Note, sein Strich bleibt höchstens 0,8 × Radius —
  ohne diese Regel liefen nach dem ersten Raster die Kreise in `drums_ghostnotes` &
  Co. zu. Die Umformung ist idempotent. Die Dateien in `svg_static/` liegen selbst auf
  dem Raster: Der Normallauf von `build_grafiken.py` rastert sie in place, `--check`
  meldet Abweichungen. **Fallstrick:** Das Raster ist idempotent, aber nicht
  wegunabhängig — aus dem schon gerasterten Stand gerechnet, kommt an der Grenze
  Linie/Marke nicht immer dasselbe heraus wie aus der Rohfassung. Ein Motiv mit zwei
  Quellen läuft deshalb auseinander (so geschehen, s. o.). Fehlerbilder
  rastern ihr Basis-Motiv in dessen Klasse mit, der Riss hat die Stufe „kräftig“. Wer ein
  neues Motiv zeichnet, muss die Stufen also nicht treffen — nur die Verhältnisse. **Gleiche Technik, eigenes Bild:** Bass-
  Gegenstücke von Gitarren-Bausteinen (Grundhaltung, Greifhand, Galopp, Palm Muting …) waren
  lange Kopien mit etwas dickerem Strich. Sie zeigen jetzt, was am Bass anders ist (Hals
  quer vor dem Körper, ein Finger pro Bund, Lock mit der Bassdrum). Ein Rasterabgleich aller
  Motive (48 px, Überdeckung > 0,6) fand 22 Fast-Dubletten; übrig sind vier, die es nur im
  Raster sind. Neue Bausteine ohne Grafik
  meldet `scripts/validate.py` als Warnung; vorproduzierte IDs (künftige Sets) sind okay.
- **Hintergrundbilder + Kachel-Muster:** Heros und die Startseiten-Kacheln tragen
  hinter dem Motiv-SVG eine Foto-Ebene (`js/hintergrundbilder.js` → `bildEbene()`,
  CSS `.genre-landing-bg`). Stärke über **Tokens an einer Stelle** im
  `:root`-Block direkt über der Regel: `--bild-weich` (0px = scharf),
  `--bild-deckkraft` (.8), `--bild-saettigung` (1), `--bild-zoom` (1.02),
  `--bild-farbdrehung` (-80deg). Die **Farbdrehung** ist der Grund, warum die Fotos zum
  Lila passen: Sie tragen ihr Rot und Orange selbst (Bühnenlicht) und stünden sonst bunt
  neben dem Akzent; `hue-rotate(-80deg)` macht daraus Violett und Magenta, ohne die Helligkeit
  anzufassen. Im hellen Thema sind die Fotos Graustufen — dort wirkt die Drehung nicht.
  Sie gilt nur für diese Bildebene: **Flyer laufen nie darüber** und behalten ihre Farbe
  (s. Shows). Der
  Überzoom existiert nur wegen der Weichzeichnung — wer `--bild-weich` hochdreht,
  muss `--bild-zoom` auf ~1.18 mitziehen, sonst zieht der Blur helle Bildränder in
  die Kante. **Wo ein Foto liegt, tritt das Motiv-SVG zurück**
  (`.genre-landing-bg ~ .genre-landing-bild { opacity: .1 }`) — über einem scharfen
  Bild kreuzen sich sonst zwei Zeichnungen; ohne Foto bleibt das Motiv der Träger
  der Fläche. Live vergleichen lassen sich die Werte über die Regler in
  `mockups/startseite-muster.html` — dessen Vorgaben spiegeln die ausgelieferten
  Werte, beim Ändern also mitziehen. **Schriften gegeneinander halten** lässt sich in
  `mockups/schriften-container.html`: dort ist je Container-Ebene (Hero-h1,
  Abschnitt-h2, Karten-h3, Wortmarke) zwischen Special Elite, New Rocker und Roboto
  umschaltbar, dazu Fotoebene an/aus, Thema hell/dunkel und ein Druck-Layout. Die Seite
  liest die echten Stylesheets und ändert nichts an der App — sie setzt nur
  `--probe-*`-Properties auf ihre eigene Bühne. Wer New Rocker dort für eine
  Überschrift wählt, bekommt automatisch Gewicht 400: Die Schrift liegt nur in 400 vor,
  aus einem geerbten 900 fälschte der Browser einen synthetischen Fettdruck.
  Reihenfolge im DOM = Schichtung: **Bild → Motiv → Scrim → Text**. Bildwahl ist
  deterministisch (FNV-1a über den Bereichs-Schlüssel) und bewusst ohne inhaltliche
  Zuordnung. Zwei Dinge gelten nur im Container-Maßstab: der Blur skaliert mit
  (`--blur-faktor`, `.bildkachel` = .68 — greift erst wieder ab `--bild-weich > 0`),
  und die Lesbarkeit hängt nicht am flächigen Scrim, sondern an einem **Rückhalt
  direkt hinter dem Text** (`.bildkachel-inhalt::before`) — er wächst mit der
  Textlänge mit und lässt das Bild darüber frei. Ein flächiger Scrim, der für die
  kleine Hue-Augenbraue stark genug wäre, deckt sonst das halbe Foto zu. Der
  Rückhalt reicht oben bewusst weit über den Inhalt hinaus (`inset: -1.5rem …`),
  weil die Augenbraue sonst im Ausblendbereich säße. **Fallstrick:** Das Bild wird
  inline als `background-image` gesetzt, **nicht** über eine Custom Property — ein
  relatives `url()` in einer Custom Property wird gegen das *Stylesheet* aufgelöst
  (also gegen `css/`) statt gegen das Dokument und läuft ins Leere.
  Die Startseite folgt dem Muster „Rhythmus C“ (verglichen in
  `mockups/startseite-muster.html`): Marke/Instrumente/Lernwege mit Bild,
  Werkzeuge flach mit Icon, Entdecken als Zeilen. Bilder sind reine Zutat — ohne
  `images/bg/bilder.json` rendert alles wie zuvor. Sie sind **nicht** in der
  SW-`SHELL` (Gewicht), nur das Verzeichnis ist es.
- **Lehrgrafiken** (Tranche 4, `scripts/build_svg4.py` → `data/lehrgrafiken.json`):
  breite Erklär-Schemata (viewBox 240×120 — Beat-Raster, Griffbilder, Anschlagsmuster),
  die die Baustein-Ansicht als `<figure>` nach dem Erklärteil rendert (Registry
  `setzeLehrgrafiken()` → `lehrgrafik()`), optional je Baustein-ID. Textfrei/i18n-neutral —
  die Legende liefert `label('lehrgrafik', id)` aus `data/labels/de.json` (Abschnitt
  `lehrgrafiken`, von Hand gepflegt wie Einheiten-Titel). Beat-Raster-Konvention:
  oben Hi-Hat (x), Mitte Snare (Hohlkreis), unten Kick (Punkt); Viertel = hohe,
  Achtel = kurze Rasterstriche.
  **Beat-Schemata müssen zum Hörbeispiel passen.** Bis v222 zeigten drei (D-Beat, Blast,
  Skank) ein anderes Muster, als ihr Baustein abspielt — Bild und Ton stehen auf derselben
  Seite, verglichen hat sie niemand. Wer ein Schema über `beat(bid, …)` baut, trägt seine
  Snare-/Kick-Spalten ein; `build_svg4.py` gleicht sie beim Bauen gegen die `demonstration`
  des Bausteins ab und bricht bei Abweichung ab (auch in `build_grafiken.py --check`).
  Tonfolgen anderer Lehrgrafiken (Galopp, Legato, Sweep …) folgen ebenfalls dem
  Hörbeispiel, sind aber nicht automatisch geprüft — mit zwei Ausnahmen: die
  Bass-Rhythmen `lock_zur_bassdrum` und `bass_synkopen` gleicht
  `_pruefe_tab_rhythmen()` gegen die Schritte ihres Tab-Hörbeispiels ab.
  **Bass und Gesang** (seit v234, je 15 Schemata; vorher drei bzw. eine): Bass mit
  eigener Saitenstärke (`bass_saiten()`, G oben, E unten wie in `demonstration`),
  Gesang als Luftstrom, Tonhöhe oder Klangfarbe über der Zeit plus zwei
  Querschnitte (Rachenweite, Taschenfalten). Verzerrte Stimme ist eine Welle mit
  deterministischer Rauheit (`hz()`, sin-Hash statt Zufall — `--check` muss
  reproduzierbar bleiben).
- **Werkzeuge:** Das Stimmungs-Werkzeug (`#/stimmungen`, `js/ansichten/stimmungen.js`)
  ist eine interaktive Referenz mit WebAudio-Tönen; seine Daten (kuratierte Tunings mit
  Genre-Zuordnung aus dem `stil`-Vokabular) liegen in `data/tunings.json`, die sichtbaren
  Namen unter `vokabeln.stimmung` in `data/labels/de.json`. Referenzbereich wie Regeln —
  NICHT im Baustein-Pool, kein Fortschritt. **`data/tunings.json` ist die einzige
  Tuning-Quelle** — das Stimmgerät (`#/werkzeug/stimmgeraet`) liest denselben Pool
  und beschriftet über `label('stimmung', id)`. Es hielt bis v179 eine zweite,
  handgepflegte Preset-Liste mit eigenen IDs und eigenen `wz_tuning_*`-Labels; die
  blieb beim Ausbau der Referenz stehen und wich in der Schreibweise ab (`A#2`
  statt `Bb2`). Eine neue Stimmung gehört deshalb **nur** in die JSON plus ein
  Label — beide Ansichten ziehen automatisch nach. Jeder Eintrag trägt
  `art` (`standard`/`drop`/`offen`); danach gruppieren beide Ansichten ihre Chips
  (`nachArt()` in `stimmungen.js`). Alt-IDs der früheren Preset-Liste stehen als
  `ALT_IDS` im Stimmgerät, damit `?tuning=…`-Lesezeichen weiter treffen.
  **Die Erkennung muss den ganzen Pool abdecken — das tat sie nicht.** Die
  Untergrenze von `erkennePitch()` lag bei 40 Hz und damit **über neun Saiten, die
  `data/tunings.json` selbst anbietet**: das tiefe A eines Drop-A-Fünfsaiters
  (27,5 Hz), das tiefe H von Fünf-/Sechssaitern, das C eines C-Basses, das tiefe D
  eines Achtsaiters. Das Stimmgerät zeigte diese Stimmungen als Chips an und
  erkannte ihre tiefste Saite nicht — **ohne Fehlermeldung**, die Anzeige blieb auf
  „—“. Untergrenze jetzt 25 Hz, `fftSize` 8192 statt 4096 (eine Periode bei 27,5 Hz
  sind gut 1700 Samples; mit 4096 lag A0 bis zu 17 Cent daneben, mit 8192 unter 3).
  Damit das bezahlbar bleibt, sucht `erkennePitch()` **zweistufig**: grob auf einem
  um Faktor 4 dezimierten Signal über den ganzen Bereich, dann fein bei voller
  Abtastrate nur im Fenster um den gefundenen Versatz. Das ist mit dem doppelt so
  langen Fenster **schneller als die alte Fassung** (1,6 ms statt 6,7 ms; die naive
  Vollsuche über 8192 hätte 22 ms gekostet, bei 33 ms Analysetakt untragbar).
  `node scripts/pruefe_tonhoehe.mjs` (auch in `verify.yml`) misst das über **vier
  Oberwellenprofile** — zwei davon mit schwächerem Grundton als erster Oberwelle,
  weil genau dort Autokorrelation eine Oktave danebengreift. Ein Test mit Sinus
  wäre ein Freibrief. Der geprüfte Bereich wird **aus `tunings.json` gelesen**: Eine
  neue, tiefere Stimmung lässt die Prüfung von selbst umfallen.
  **Tonnamen in Stimmungsnamen sind englisch** (B, Eb, C♯ — „B-Standard“, „Eb-Standard“),
  wie im Stimmgerät und in der Szene; die deutsche Form (H, Es, Cis) verwirrt dort mehr,
  als sie hilft. Der Hinweistext in `tunings.json` schreibt dieselbe Form („wie beim
  Eb-Standard“).
  Saitenstärken (`staerke`) sind **Praxis-Empfehlungen in handelsüblichen Sätzen**,
  keine gerechneten Werte: Sie müssen die Stimmungs-Leiter hinab monoton schwerer
  werden, aber Drop-Stimmungen stimmen nur die tiefste Saite um und der 6-Saiter-Bass
  ergänzt eine Saite nach **oben** — eine reine `d ∝ 2^(n/12)`-Formel geht dort fehl.
- **Zerrtypen** (`#/zerrtypen`, `js/ansichten/zerrtypen.js`, `data/zerrtypen.json`):
  Referenz der Verzerrer- und Verstärkerzerre-Bauarten, gruppiert von der geringsten
  zur stärksten Eingriffstiefe (Booster → … → Verstärker). Ebenfalls Referenzbereich,
  kein Fortschritt. **Alle Typen sind funktional benannt** (Mittenbuckel-Booster,
  Gegenkopplungs-Overdrive …) — konkrete Modelle gehören ausschließlich in die
  Ausnahmeliste `data/brand-alert.json` und sind von dort über die Typbezeichnung
  auffindbar. Neue Typen dieser Regel unterwerfen, sonst wird aus der Typologie ein
  Marken-Katalog.
- **Tabulatur-Werkzeug** (`#/werkzeug/tab`, `js/ansichten/werkzeug-tab.js`,
  Parser DOM-frei in `js/tabulatur.js`): ASCII-Tab einfügen, im Raster sehen, mit
  einer Stimmung aus **`data/tunings.json`** (derselbe Pool) über den gemeinsamen
  Audio-Kern hören. **Eine Spalte = ein Schritt** — die Leseweise, die ein
  ASCII-Tab selbst nahelegt; Notenwerte stehen dort nicht drin. Eigene Tabs
  liegen im Werkzeug-Speicher, nicht im Fortschritts-Schema. Das Werkzeug
  liefert **kein Notenmaterial aus** (nur ein generisches eigenes Beispiel) —
  was eingefügt wird, verantwortet die Person davor.
  **Drei Fallstricke im Parser, alle schon eingetreten:** (1) Leere Saitenzeilen
  (`e|-----|`) dürfen NICHT einzeln verworfen werden, sonst wird aus einem
  Sechssaiter ein Zweisaiter und jeder Ton landet eine Saite zu tief. Verworfen
  wird nur ein ganzer Block ohne jeden Ton. (2) Mehrstellige Bünde (`12`) sind
  EIN Ton und EINE Spalte — zeichenweise gelesen verschiebt sich alles dahinter,
  und zwar nur in den Zeilen mit hohen Bünden. (3) Zeilen mit abweichender Länge
  im selben Block sind keine Saiten (Trennlinie über dem Tab); die häufigste
  Zeilenlänge gewinnt.
  **Klassennamen geteilt mit der Pattern-Seite:** `.tab-raster`/`.tab-zelle`/`.tab-saite`
  gibt es dort als `<table>`, hier als `div`-Grid. Ungescoped machte das Flex-Layout des
  Werkzeugs aus jeder Pattern-Tabelle eine senkrechte Spalte — in allen Genres, ohne
  Fehlermeldung. Die Regeln in `css/app.css` sind deshalb auf `div.tab-raster`/
  `.tab-zellen .tab-zelle` bzw. `table.tab-raster`/`td.tab-zelle` eingegrenzt.
  **Patterns** (`data/patterns.json`, 96 Einträge, je Genre 2 Riffs, 2 Beats, 2 Basslinien):
  `pruefe_patterns()` in `validate.py` prüft Struktur und warnt, wenn ein Genre aus
  `vokabulare.stil` keine Patterns hat — die Ansicht baut ihre Genre-Chips aus den
  vorhandenen Einträgen, ein fehlendes Genre fiel dort nie auf.
- **Schlagzeugnoten:** Unter jedem Schlagraster (Patterns, Loops, Hörbeispiele vom Typ
  `pattern`) steht derselbe Beat in Noten. `js/schlagzeug-notation.js` macht aus dem Raster
  Notenwerte und Pausen (DOM-frei), `js/ansichten/schlagzeugnoten.js` zeichnet je Takt ein
  SVG. Es gibt **keine eigenen Notendaten**: Wer einen Beat ändert, ändert beides. Das
  Raster bleibt immer stehen, es ist die Textfassung für Screenreader. Ein neues
  Instrument braucht dort eine Zeile in `LAGE`, eine neue Rasterdichte eine in
  `SCHRITTBREITE`. Eine Note gilt bis zum nächsten Einsatz derselben Stimme, höchstens bis
  zum Ende der Zählzeit — so braucht es keine Haltebögen. alphaTab wäre dafür 1,2 MB.
- **Töne & Akkorde** (`#/werkzeug/toene`, `js/ansichten/werkzeug-toene.js`, Rechnen DOM-frei in
  `js/tonlehre.js`): Musiktheorie zum Hören, sechs Schritte (Ton, Abstand, Tonleiter, Akkord,
  Tonart, Hörtest) an EINER Saite mit zwölf Bünden. Intervalle, Skalen und Akkorde kommen aus
  `data/tunings.json`, die Notennamen aus `js/griffbrett.js`; römische Zahlen und Akkorde einer
  Tonart werden gerechnet, nicht gepflegt (`node scripts/pruefe_tonlehre.mjs`). Clean und
  verzerrt spielen dieselben Töne: Verzerrt laufen sie zusammen durch EINE Zerrstufe, sonst
  gäbe es keine Intermodulation, und genau die erklärt den Powerchord. `ZERR_PEGEL` ist
  gemessen, damit der Wechsel nicht lauter wird. Vorbelegung: `?schritt=`, dazu `grundton`,
  `intervall`, `skala`, `akkord`, `test`. Bausteine zeigen es als große Karte („Hör es dir an“),
  Regeln in `js/werkzeug-links.js` **und** in der Kopie in `scripts/build_seiten.py`.
- **Griffbrett** (`#/werkzeug/griffbrett`, `js/ansichten/werkzeug-griffbrett.js`):
  Skalen, Akkorde und Intervalle auf dem Hals, in jeder Stimmung. **Alle Daten kommen
  aus `data/tunings.json`** (dort auch das optionale Feld `stufen`, wo die Stufe von der
  üblichen abweicht: Ganzton #4 statt b5; `validate.py` prüft es). Welche Töne wo liegen
  und wie sie heißen, rechnet `js/griffbrett.js` DOM-frei — jede Stufe bekommt ihren
  eigenen Buchstaben (die große Terz über E ist G♯, nicht A♭). Gezeichnet wird mit
  **fretzee** (MIT), unverändert eingecheckt unter `vendor/fretzee/` (Herkunft, Prüfsumme
  und Update-Weg in `HERKUNFT.md` dort). Geladen wird sie per `import()` erst beim Öffnen,
  steht aber in `SHELL`; `validate.py` prüft das für jedes `import()` aus `vendor/`.
  Die Bibliothek setzt feste Farben als SVG-Attribute — das Thema legt sich in
  `css/app.css` über die Klassen `.fretzee-*` darüber. Leere Saiten zeichnet sie ohne
  Kreis, die Ansicht ergänzt ihn. Der Grundton ist gefüllt, die übrigen Töne sind offen
  (nicht-farbliches Signal). Der Hals ist EIN Tabstopp mit Pfeiltasten. Schluss ist bei
  Bund 17, weil die Gitarrenproben dort enden. Vorbelegung: `?stimmung=`,
  `?instrument=`, `?grundton=`, `?skala=`/`?akkord=`/`?intervall=`, `?lage=` —
  Baustein-Regeln in `js/werkzeug-links.js` **und** in der Kopie in
  `scripts/build_seiten.py` (`ID_REGELN`).
- **Noten & Guitar Pro** (`#/werkzeug/noten`, `js/ansichten/werkzeug-noten.js`,
  Zeitplan DOM-frei in `js/partitur.js`): eigene Guitar-Pro- oder MusicXML-Datei öffnen,
  als Noten und Tab sehen, langsamer und in Schleife mitspielen. Gelesen und gezeichnet
  wird mit **alphaTab** (MPL 2.0), unverändert unter `vendor/alphatab/` (Herkunft,
  Prüfsummen, Update-Weg in `HERKUNFT.md` dort). Die App liefert **keine fremden Stücke**
  aus, nur ein eigenes kurzes Übungsstück; die geöffnete Datei bleibt auf dem Gerät und
  wird nicht gespeichert.
  - **Der Hinweis „♪ alphaTab.net“** steht in Stücken ab elf Takten über der ersten
    Notenzeile. Entfernen, verdecken oder beschneiden braucht die Erlaubnis des Projekts
    (https://alphatab.net/docs/attribution) — auch dann, wenn jemand darum bittet. Er hat
    die Farbe der Notenlinien, die muss also in beiden Themen lesbar bleiben.
  - **alphaTabs eigener Synthesizer wird nicht benutzt.** Sein MIDI-Generator schreibt nur
    die Zeiten aus (Wiederholungen, Vorschläge, Tremolo, Tempowechsel); gespielt wird über
    Scheduler und Stimmen des gemeinsamen Audio-Kerns. Was der nicht kann (Bending, Slide,
    Vibrato …), klingt als einfacher Anschlag, und die Seite sagt es.
  - **Zwei benannte Ausnahmen in `validate.py`:** `DATEI_AUSNAHMEN` (die Datei hat 1,15 MB,
    die Grenze liegt sonst bei 1 MB) und `VENDOR_OHNE_SHELL` (1,5 MB bei jedem Release wären
    zu viel — sie kommt beim ersten Öffnen in den Cache, der Offline-Fall davor hat eine
    eigene Meldung).
  - **Fallstrick „Saiten“:** `isStringed` ist in echten Guitar-Pro-Dateien auch bei Gesang
    und Schlagzeug wahr. Ob es ein Tab gibt, sagt nur `showTablature` (`saitenZeile()`);
    mit „Nur Tab“ und ohne Tab-Zeile bricht alphaTab ab. Titel und Urheber stehen als Text
    auf der Seite, weil sie im Blatt nicht umbrechen.
- **Zeitlupe** (`#/werkzeug/zeitlupe`, `js/ansichten/werkzeug-zeitlupe.js`, Kern DOM-frei
  in `js/audio/zeitlupe.js`): eigene Aufnahme langsamer hören, ohne dass sie tiefer
  klingt, dazu Abschnitt in Schleife und Transponieren. Quelle ist eine Datei, ein Clip
  aus dem Riff-Recorder (`?clip=<id>`) oder ein Übungsriff aus den eigenen Stimmen.
  Gerechnet wird im AudioWorklet von **signalsmith-stretch** (MIT), unverändert unter
  `vendor/signalsmith-stretch/` und in `SHELL`.
  - **Die Vorgaben der Bibliothek klingen zu hoch** — an echten Bass-Proben bis zu
    11 Cent, bei reinen Tönen mehr. `EINSTELLUNG` (Block 200 ms, Abstand 25 ms) bringt das
    unter 2 Cent (beim Transponieren bis 6); der Abstand muss ein Achtel des Blocks sein,
    nicht ein Viertel.
    `node scripts/pruefe_zeitlupe.mjs` misst es mit dem echten WASM in Node nach. Vier
    weitere Eigenheiten stehen am Kopf des Moduls.
  - **Ein Worklet-Knoten für die ganze Sitzung:** Er rechnet auch unbenutzt weiter, ein
    neuer je Datei summierte sich. Die Tondaten werden übergeben statt kopiert, und bei
    15 Minuten ist Schluss — dekodiert sind das schon gut 300 MB.
  - **Der Begrenzer ist Pflicht:** Strecken verschiebt die Phasen, laut Gemastertes ragt
    danach bis zum Vierfachen über seine alte Spitze hinaus.
  - Das AudioWorklet gibt es nur in sicheren Kontexten (https, localhost).
- **Verstärker** (`#/werkzeug/verstaerker`, `js/ansichten/werkzeug-verstaerker.js`, Kern
  DOM-frei in `js/audio/verstaerker.js`): neuronale Aufnahmen von fünf echten Verstärkern
  (drei High Gain, Crunch, Clean), als Klangbeispiel oder mit der eigenen Gitarre am
  Interface. Kette: Quelle → Verstärker → Box (`box.js`) → Begrenzer. Gerechnet wird im
  AudioWorklet von **neural-amp-modeler-wasm** (MIT), unverändert unter
  `vendor/neural-amp-modeler-wasm/`.
  - **Neuer Verstärker:** Modell über `scripts/build_verstaerker.py` nach
    `assets/verstaerker/`, Eintrag in `data/verstaerker.json`, Zeile in `HERKUNFT.md` dort
    (`validate.py` verlangt alle drei). Namen beschreiben den Klang, Marken stehen nur in
    der Herkunft. **Nur Aufnahmen mit Lizenz zum Weitergeben:** Downloads von tone3000.com
    erlauben das nicht. Einen Bassverstärker mit klarer Lizenz gab es bisher nicht.
  - **`ausgleich` ist gemessen**, damit beim Umschalten der Klang verglichen wird und nicht
    die Lautstärke.
  - Engine und Modelle (0,5 + 0,7 MB) stehen **nicht** in `SHELL` (`VENDOR_OHNE_SHELL`).
    Sie kommen beim ersten Start in den Cache; ohne Netz davor meldet die Seite das.
  - Die Modelle sind für 48 kHz. Bei 44,1 kHz liegt ihre Klangformung 8 % tiefer, das ist
    hingenommen. Geräte mit grobem Zeiger rechnen die kleine Fassung derselben Datei.
- **Zerr-Labor** (`#/werkzeug/zerrlabor`, `js/ansichten/werkzeug-zerrlabor.js`):
  Werkzeug auf dem gemeinsamen Audio-Kern. Die Kennlinien liegen DOM-frei in
  `js/audio/zerre.js` (Kette Hochpass → WaveShaper → Tiefpass), die Daten in
  `data/zerrlabor-kennlinien.json`. **Zwei Fallstricke, beide schon eingetreten:**
  (1) Die harten Diodenkurven werden **nicht** auf die Schwelle normiert — sonst
  kehrt sich die Pegelreihenfolge um und Germanium wäre lauter als LED, also genau
  umgekehrt zur Kapitelaussage. (2) Die Kurventabelle wird **nicht** auf ±1
  begrenzt; beim WaveShaper spannt nur die Eingangsachse [-1, 1] auf, Ausgangswerte
  dürfen darüber. Ein Deckel kappte die LED-Kennlinie auf RMS 0,90 statt 1,35.
  `python3 scripts/pruefe_zerrlabor.py` (auch in `verify.yml`) rechnet beides gegen
  die Sollwerte nach und prüft die Schwellen-Reihenfolge eigens.
  **Zwei Kennlinien sind keine einzelne Kurve** — `kl_highgain_kaskade` (Hochpass
  zwischen den Stufen) und `kl_multiband` (zwei parallel geklippte Zweige). Sie
  fielen deshalb lange ganz aus der Prüfung heraus und trugen statt Kennwerten
  einen Platzhalter. Sie werden jetzt **end-zu-ende** gemessen (`messung:
  "ende_zu_ende"`, Kette samt Filtern, 48 kHz) — ihre Werte sind mit den acht
  Einzelkurven **nicht vergleichbar**, die stehen ohne Filter. Weil diese Werte aus
  der Umsetzung selbst stammen, **belegen sie nichts**, sie frieren nur den Ist-Zustand
  ein. Deshalb zwei Ergänzungen: (a) zwei Kapitelaussagen als eigene Tests — der
  Zwischen-Hochpass muss den Bass straffen, ohne 1 kHz anzufassen, und beim Multiband
  muss ein tiefer Ton sauberer bleiben als ein hoher; (b)
  `python3 scripts/pruefe_zerrlabor_mutation.py` (auch in `verify.yml`) setzt zehn
  Parameter absichtlich falsch und verlangt, dass die Prüfung anschlägt **und richtig
  begründet**. Genau das fand zwei Löcher: Bei Pegel 0,7 sättigen zwei und drei
  Kaskadenstufen zur selben Rechteckwelle (deshalb zusätzlich
  `ausgangspegel_rms_leise` bei Amplitude 0,02), und `gain_tief` verschob den
  1-kHz-Wert nur um 0,015 (deshalb `thd_80hz`). Der hohe Prüfton des Multibands liegt
  bei **800 Hz, nicht 2 kHz**: Dort verlöre er seine Oberwellen an den Nach-Tiefpass,
  und eine Tiefpass-Änderung hätte die Meldung „gain vertauscht?“ ausgelöst — richtig
  angeschlagen, falsch begründet.
  **Pegelbegrenzung ist Pflicht** — ein fester, nicht abschaltbarer Begrenzer sitzt
  vor dem Ausgang, dazu Lautstärke- und (bei Mikrofoneingang) Kopfhörer-Hinweis.
  **Die Standard-Quelle ist eine echte Gitarre, nicht der Synthese-Kern.** Ein
  Sägezahn hat keine Saitenresonanz und kein Plektrum-Geräusch — darauf klingt
  jede Kennlinie gleich plausibel, und der Vergleich, für den es das Werkzeug
  gibt, sagt nichts. Ausgeliefert werden **fünf Einzeltöne**
  (`assets/sounds/gitarre-{e2-hart,e2-weich,a2-hart,e3-hart,g3-hart}.wav`,
  je 129–155 KB, 16 bit/44,1 kHz/mono), erzeugt von
  `node scripts/build_gitarrenprobe.mjs` aus einem eigenen, unter CC0
  freigegebenen Rohbestand (122 FLACs,
  124 MB), der **bewusst nicht eingecheckt** ist — er wäre Ballast in jedem Klon
  und jedem Deploy für einen Generator, der selten läuft. Fehlt er, bricht das
  Skript mit Meldung ab; Details und Neubau-Anleitung in
  `assets/sounds/HERKUNFT.txt`.
  **Aus den fünf Tönen baut die Ansicht mehrere `CLIPS`** (Chugs, Anschlags-
  dynamik, Powerchord, stehender Ton, hohe Lage) — ein einzelnes Signal reicht
  nicht: Intermodulation zeigt sich erst am Powerchord, Kompression erst am
  stehenden Ton, Ansprache erst im Wechsel von weichem und hartem Anschlag.
  Geladen wird **je Clip nur, was er braucht** (Standard: zwei Dateien, nicht
  fünf). Ein neuer Clip ist ein Eintrag in `CLIPS` plus zwei Labels
  (`zerrlabor_clip_<id>` und `…_text`) — braucht er einen neuen Ton, kommt der
  in `PROBEN` **im Generator** dazu, nie von Hand ins `assets/`-Verzeichnis.
  Fünf Punkte hängen daran:
  - **Direktsignal, kein Verstärkerton.** Das Werkzeug hängt seine eigene Zerre
    und Box dahinter; ein bereits verzerrtes Sample wäre doppelt verzerrt und die
    Kennlinien nicht mehr auseinanderzuhalten.
  - **Verlustfrei, kein MP3/Opus.** Codec-Artefakte sitzen genau in dem Bereich,
    den die Kennlinie danach um zig dB anhebt.
  - **Ein Kanal, nicht summiert.** Die beiden Spuren des Rohbestands sind
    dieselbe Aufnahme um 3–13 Samples versetzt — summiert ergäben sie einen
    Kammfilter, der in der Aufnahme nicht drin ist.
  - **Echte Saiten statt Transposition.** Die Powerchord-Töne stammen aus
    Aufnahmen der Saiten, auf denen man sie auch greift; nur die Quinte entsteht
    aus A2 zwei Halbtöne höher.
  - **Alle Quellen und Clips sind pegelgleich eingemessen** (Ausgangs-RMS
    0,062–0,070 gegen 0,063 beim synthetischen Riff). Bei ungleichem Pegel
    klippt die Kennlinie beim Wechsel unterschiedlich stark, und die Chips
    verglichen Lautstärke statt Signal — der Powerchord lag zunächst 2,4 dB
    daneben.
  Der Generator braucht Chromium (FLAC lässt sich weder mit Node- noch mit
  Python-Bordmitteln dekodieren) und läuft deshalb **nicht** in `verify.yml`;
  dort prüft `validate.py` nur, dass alle in `js/audio/gitarren-clips.js` genannten WAVs (derzeit fünf) existieren und Mono/16 bit/
  44,1 kHz sind. Fällt der Ladeversuch aus (offline — die WAVs stehen bewusst
  nicht in der SW-`SHELL`), schaltet das Werkzeug selbst auf das synthetische
  Riff zurück und sagt es in der Statuszeile. Ein neues Sample gehört in
  `PROBEN` im Generator, nicht von Hand ins `assets/`-Verzeichnis.
- **Boxensimulation** (`js/audio/box.js`, `data/boxen.json`): Hinter der Kennlinie
  sitzt wahlweise ein `ConvolverNode` mit einer **synthetisierten** Impulsantwort.
  **`ausgleich` senkt den Pegel, er hebt ihn nicht:** Die Impulsantwort ist auf ihre Spitze
  normiert, die Faltung macht eine Gitarre deshalb lauter. Bis v253 standen dort Werte um
  2,4, jede Box war 22 bis 32 dB zu laut und lief in den Begrenzer. `pruefe_boxen.py`
  verlangt jetzt, dass es mit Box so laut ist wie ohne (±5 dB).
  Bewusst keine gemessenen Cabinet-IRs: Die wären Binärdateien fremder Herkunft
  (Lizenz je Datei zu belegen) und bildeten konkrete Produkte ab — genau das, was
  die Zerrtypen-Regel vermeidet. Eine Box ist hier eine **Bauart**, kein Modell.
  Die Impulsantwort entsteht aus vier Teilen: Direktschall, ein zweiter
  Schallweg (Mikrofonabstand → Kammfilter), abklingende Gehäuse-Reflexionen
  (seeded Rauschen) und die Bandbegrenzung (Hochpass + **zwei kaskadierte**
  Tiefpässe, 24 dB/Okt. — mit nur einem klingt es gefiltert statt nach Box).
  **Warum überhaupt Faltung:** Wäre die IR nur die Antwort einer Filterkette,
  könnte man die Filter direkt einhängen. Den Unterschied machen Kammfilter und
  Reflexionsschwanz — beides liegt in der Zeitachse, nicht im Frequenzgang.
  `python3 scripts/pruefe_boxen.py` (auch in `verify.yml`) rechnet die Formeln in
  Python nach. **Alle Bauteile werden DIFFERENZIELL gemessen** — dieselbe Box mit
  und ohne das Bauteil, an derselben Frequenz. Ein Vergleich gegen
  Nachbarfrequenzen misst die Flanken der anderen Bauteile mit und meldete beim
  ersten Anlauf drei Fehler, wo keine waren; unterhalb von 40 Hz kommt bei 70–110 ms
  Fensterlänge zusätzlich der Leckeffekt dazu. Zwei Fallstricke stecken in den
  Zahlen: Die Kammfilter-Kerbe liegt bei `sr/(2·versatz)` und **nicht** bei
  `c/(2·abstand)`, weil die Laufzeit auf ganze Samples gerundet wird (bei 4 cm
  verschiebt das die Kerbe um 300 Hz), und der Reflexionspegel muss deutlich unter
  dem Direktschall liegen (0,06–0,12) — bei 0,3 überragt der Rauschschwanz nach der
  Bandbegrenzung den Direktschall.
  **Die relative Messung sieht die Zahlen selbst nicht.** „Eine Oktave über der
  Eckfrequenz mindestens 12 dB Abfall" stimmt für *jede* Eckfrequenz — geprüft wurde
  damit, ob sich die Umsetzung wie ein Filter verhält, nicht ob der Wert plausibel
  ist. `python3 scripts/pruefe_boxen_mutation.py` (auch in `verify.yml`) hat das
  aufgedeckt: **9 von 10 absichtlich falschen Werten kamen durch**, darunter ein
  Tiefpass bei 15 kHz und ein Hochpass bei 8 Hz. Dagegen stehen jetzt
  **Plausibilitätsgrenzen** (`GRENZEN` in `pruefe_boxen.py`) plus die Kopplung
  „Tiefpass mindestens Faktor 8 über dem Hochpass“ und „Präsenzbuckel im
  Durchlassbereich". Zwei weitere Prüfungen waren **tot**: Der Reflexionsschwanz
  wurde als lauteste Probe ab Sample 64 gemessen — das ist überwiegend das
  Ausschwingen des *gefilterten Direktimpulses*, mit `reflexion_pegel: 0` stand dort
  immer noch 0,06–0,15, „kein Reflexionsschwanz“ konnte also nie auslösen. Er wird
  jetzt differenziell und über **Energie statt Spitze** gemessen (der Schwanz ist
  Rauschen, sein höchster Einzelwert hängt an der Saat), und geprüft wird der
  **Mechanismus** — wirksam und proportional zum Pegel — statt eines globalen
  Pegel-Grenzwerts, den eine offene Box legitim reißen würde. Und `praesenz_guete`
  war unbeschränkt: Ein Peaking-Filter hebt an seiner Mitte exakt um `praesenz_db`,
  egal wie schmal er ist; eine Güte von 12 wäre als Nadel durchgegangen. Geprüft
  wird jetzt die **Breite**. **Was bewusst nicht geprüft wird:** ein Wert, der
  *innerhalb* der plausiblen Spanne verschoben wird (Präsenz von 2400 auf 1000 Hz).
  Das ergibt eine andere, aber legitime Box — es gibt keine externe Referenz dafür,
  wo der Buckel eines 4×12 „richtig“ sitzt.
  **Cone-Resonanzen** (`resonanzen`, Pflichtfeld je Box): drei bis vier schmale
  Anhebungen/Senken im Durchlassbereich. Sie sind der EINE Punkt, an dem eine
  gemessene Impulsantwort mehr kann als diese Synthese — der Frequenzgang einer
  echten Box besteht nicht aus glatten Filterflanken, sondern trägt viele schmale
  Zacken aus Cone-Aufbrüchen und Mehrweg-Interferenz. Ohne sie klingt eine
  gefaltete Box wie das, was sie dann auch ist: eine Filterkette. Die Werte sind
  **bauart-typisch, nicht gemessen** (ein großer Konus bricht tiefer auf als ein
  kleiner) und bilden kein bestimmtes Produkt ab; ihr Zweck ist, dass das Spektrum
  überhaupt eine Feinstruktur HAT. Geprüft wird beides: jede Resonanz einzeln
  (differenziell an ihrer Mitte, und im Durchlassbereich liegend) **und** die
  resultierende Welligkeit über den ganzen Durchlassbereich — ohne den zweiten
  Teil könnte jemand alle auf 0 dB setzen und die Einzelprüfungen blieben still.
  Das Feld ist **Pflicht**: Beim ersten Mutationslauf hing die Prüfung an einem
  `if resonanzen:` und übersprang sich bei einer Box ohne das Feld selbst — genau
  die Fehlerklasse, gegen die diese Datei sonst überall anschreibt.

## Sprache & Sicherheit

- **Deutsch, du-Form, sachlich-klar** (nicht werblich). **Echte Umlaute** ä/ö/ü/ß — nie
  ae/oe/ue/ss-Ersatzschreibung (`validate.py` warnt bei Verdacht).
- **Gesundheitsrahmen** bei allen körper-/stimmbezogenen Inhalten (Technik, Athletik/`koerper`,
  Gesang): Prinzip statt riskanter Dosierung, immer Aufwärmen, „bei Schmerz/Kratzen sofort
  stoppen", Hinweis auf Coach bzw. Arzt. Vorlage: `data/bausteine.einsteiger-gesang.json`
  (Extreme Vocals — Verzerrung aus Luft/Resonanz statt Pressen, HNO-Arzt bei Beschwerden).

## Fallstricke

- **`file://` funktioniert nicht** — `fetch()` der JSON braucht HTTP. Immer über einen
  lokalen Server testen.
- **UI-Texte gehören unter `ui`** in `data/labels/de.json`: `t('schluessel')` schlägt unter
  `['ui', schluessel]` nach (nicht am Root). Ein am Root eingefügter Schlüssel wird nie
  gefunden und rendert als roher Key. Beim Verifizieren auch auf **sichtbaren** Text prüfen
  (nicht nur „keine Konsolenfehler“) — ein fehlgeleitetes Label wirft keinen Fehler.
  `python3 scripts/pruefe_labels.py` (auch in `verify.yml`) fängt genau das ab: Es liest
  alle `t()`- und `uitext()`-Aufrufe und meldet fehlende Schlüssel, leere Werte,
  Platzhalter, die nicht zusammenpassen, und dynamische Muster (`t(`box_${id}`)`), die
  keinen Schlüssel mehr treffen. **Tote Schlüssel sind nur eine Warnung** — ein Label kann
  absichtlich vorgehalten sein; vor dem Löschen mit `grep` prüfen. Bewusst **nicht**
  geprüft: welche Werte `${id}` annimmt. Das ginge nur mit einem Resolver je Aufrufstelle,
  der bei jeder Umbenennung bricht, und eine Prüfung, die im Normalbetrieb rot ist, wird
  weggeklickt.
- **Glossar-Verlinkung** (`js/glossar-links.js`): Begriffe im Fließtext der Bausteine
  verlinken auf das Glossar, je Eintrag nur die erste Fundstelle. Begriffe mit
  Alternativen („Load-in / Get-in“) werden in Einzelformen zerlegt; `ZUSATZFORMEN`
  ergänzt je Glossar-ID Schreibweisen, die sich nicht ableiten lassen (Plural,
  Bindestrich). **Doppelbedeutungen** gehören in `AUSNAHMEN` — je Baustein-ID die
  Begriffe, die dort NICHT verlinken sollen („Feedback“ als Rückmeldung statt
  Rückkopplung, „Tape“ als Klebeband statt Kassette, „Tremolo“ als Hebel am Steg statt
  Tremolo-Picking). So bleibt der Bausteintext, wie er
  ist; ihn zu ändern, nur damit ein Verlinker ihn nicht falsch liest, wäre der falsche
  Weg. `baueGlossarVerlinker(glossar, bausteinId)` bekommt die ID von `baustein.js`.
  Das Glossar (`data/glossar.json`, 122 Einträge in sieben Kategorien) trägt neben der
  Szene-Sprache auch das Spiel-, Stimm- und Sound-Vokabular (Powerchord, Growl, Gain …) —
  sonst bliebe genau der Wortschatz unverlinkt, der im Fließtext am häufigsten steht.
  `bezug` ist eine Baustein-ID (Vertiefen-Link) und deshalb vom Umlaut-Scan ausgenommen.
- **SW-Wartung:** wird eine Kern-Datei neu hinzugefügt/umbenannt (neues `js/`-Modul, neue
  `data/…json` in `INHALTSDATEIEN`, CSS, Schrift), muss sie in `SHELL` **und** der `CACHE`-Name
  erhöht werden. Baustein-Grafiken (`images/*.png`, falls später ergänzt) werden bewusst NICHT
  vorgeladen. **Für `js/**/*.js` prüft `validate.py` die SHELL-Liste inzwischen selbst**
  (inklusive neuer, noch nicht gestagter Dateien — sonst wachte die Prüfung erst nach dem
  `git add` auf, also genau dann nicht, wenn man sie braucht). Der `CACHE`-Name und alles
  andere in `SHELL` bleiben Handarbeit. Die vier **Kollektiv-Porträts**
  (`assets/images/kollektiv/*.svg`) stehen in `SHELL` — klein und fester Bestand, anders als
  die Flyer oder Hero-Fotos; eine neue Person gehört dort mit dazu. Die Installation lädt
  `SHELL` mit `cache: 'reload'` (sonst kann der HTTP-Cache des Browsers eine alte Fassung in
  den neuen Cache legen). **Aufgeräumt werden nur eigene Caches** (`/^(zerrer|mosh)-v\d+$/`):
  Die Cache-API ist origin-weit, und unter `daimpad.github.io` teilen sich alle
  Pages-Projekte die Origin — ein pauschales Löschen träfe fremde Caches. Aus demselben
  Grund liest `zeigeVersion()` nur Namen der Form `zerrer-v<Zahl>`. Offline leitet der
  Worker eine Tier-2-Adresse (`/baustein/<id>/`, `/pfad/…`, `/instrument/…`, `/kollektiv/`)
  auf die entsprechende Hash-Route der App um, statt auf die Startseite. **`hashRouteFuer()`
  in `sw.js` ist eine zweite, handgepflegte Kopie der Pfadstruktur aus `build_seiten.py`** —
  kommt eine neue statische Seitenart dazu, muss sie dort stehen. Ohne Prüfung fiele das nie
  auf (so blieb `/kollektiv/` offline lange auf der Startseite hängen);
  `node scripts/pruefe_sw_routen.mjs` (auch in `verify.yml`) rechnet die Abbildung gegen jede
  Adresse der `sitemap.xml` nach.
- **Der `CACHE`-Name ist zugleich die sichtbare Versionsnummer — und die ist die
  PR-Nummer.** Die Fußzeile zeigt „Version 219“ für `zerrer-v219` (`zeigeVersion()` in
  `js/app.js`, Label `footer_version`); PR #219 hat diesen Stand ausgeliefert. So liest
  man an der Seite ab, ob ein bestimmter Merge schon angekommen ist. **Regel:** Ändert
  ein PR etwas Ausgeliefertes (eine Datei aus `SHELL`), steht `CACHE` auf
  `zerrer-v<PR-Nummer>`. Die PR-Nummer kennt man erst nach dem Öffnen — also PR
  öffnen, dann `CACHE` im selben Zweig nachziehen. `scripts/pruefe_version.py` prüft
  das in `verify.yml` bei jedem PR und fällt sonst rot aus. Einzige Ausnahme:
  `data/shows.json` (der Shows-Editor kann seine PR-Nummer nicht kennen). Gelesen wird die Nummer aus `caches.keys()`,
  **nicht** per `fetch('sw.js')`: Der Worker bedient stale-while-revalidate, ein Abruf
  bekäme die Fassung vom vorigen Besuch und zeigte die alte Nummer genau dann, wenn
  man die neue sucht. Nur ohne Cache (erster Besuch, kein SW) wird `sw.js` gelesen.
  **Lücke:** Der Shows-Editor erhöht `CACHE` nicht — eine neue Show ändert die Nummer
  nicht (s. Ausnahme oben). Die statischen Tier-2-Seiten zeigen keine Nummer (sonst müssten bei jedem
  Release alle ~550 Seiten neu gebaut werden).
- **Genau eines von `uebungsteil`/`reflexionsaufgabe`** je Baustein. Bewegungs-Bausteine tragen
  den Übungsteil; Wissens-/Reflexions-Bausteine (Mentales, Gesundheit, Ausrüstung) die
  Reflexionsaufgabe. `validate.py` prüft das.
- **Die App ist einsprachig, und das steht jetzt auch so da.** `labels/{en,fr,pl}.json`
  waren strukturgleiche Gerüste von `de.json` — 1934 Blätter je Datei, **davon 1934 leer**.
  Drei Dateien zu je 57 KB ohne ein übersetztes Wort, die in der SW-`SHELL` standen (also
  jede Installation mitlud) und bei **jeder** Inhaltsänderung mit-geschrieben wurden. Sie
  sind entfernt; `scripts/lift.py --skelette` erzeugt sie wieder, falls eine Übersetzung
  ansteht. Zur Laufzeit ändert sich nichts: `initI18n()` fängt eine fehlende Sprachdatei ab
  und bleibt bei `de` — auch bei Nutzern, die noch ein altes `einstellungen.sprache` im
  `localStorage` haben. Damit dieser Altbestand nicht bei **jedem** Start einen 404 ins Log
  schreibt (der Rückfall griff, der Fehler blieb trotzdem stehen), listet `js/i18n.js` die
  tatsächlich ausgelieferten Sprachen in `SPRACHEN`; alles andere wird gar nicht erst
  geholt. **Eine neue Sprache gehört an drei Stellen:** Datei erzeugen
  (`lift.py --skelette`), `SPRACHEN` in `js/i18n.js`, `SHELL` in `sw.js`.
