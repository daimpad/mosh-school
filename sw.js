// Service Worker — macht das Handbuch offline-fähig. Buildfrei und rein statisch:
// ein klassisches SW-Skript (kein Modul, kein Bundler), das den App-Kern beim
// ersten Besuch vorlädt und danach aus dem Cache bedient.
//
// Zwei Strategien:
//   • Navigationen (das HTML-Dokument): erst Netz, bei Ausfall die gecachte
//     index.html — so bekommt man online stets die frische Hülle, offline die
//     zuletzt gesehene. Deep-Links (…/#/baustein/x) laden dasselbe Dokument.
//   • Alles andere (JS, CSS, JSON, Schriften, Grafiken): stale-while-revalidate —
//     sofort aus dem Cache, parallel im Hintergrund aktualisiert. Nicht
//     vorgeladene Dateien (Baustein-Grafiken) landen dabei beim ersten Abruf
//     im Cache und sind danach offline verfügbar.
//
// Alle Pfade sind RELATIV zum SW-Standort (Wurzel des Deployments), damit das
// Skript sowohl unter „/" (lokaler Server) als auch unter „/mosh-school/"
// (GitHub Pages) ohne <base>-Tag funktioniert. Bei inhaltlicher Änderung an
// Kern-Dateien den CACHE-Namen erhöhen — dann lädt der neue SW die Hülle frisch
// und räumt die alten Caches weg.

const CACHE = 'zerrer-v254';

// App-Hülle: alles, was für den ersten Start ohne Netz nötig ist. Die
// Baustein-Grafiken (images/G-XXX.png) sind bewusst NICHT dabei — sie sind viele
// und werden beim Ansehen lazy nachgecacht.
const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'favicon.ico',
  'assets/images/favicon/favicon.svg',
  'assets/images/favicon/favicon-96.png',
  'assets/images/favicon/apple-touch-icon.png',
  'assets/images/favicon/app-192.png',
  'assets/images/favicon/app-512.png',
  // Marken-Masken: Sie kommen aus css/app.css, sind also Unterressource des
  // Stylesheets und nicht der Seite — ohne sie stuenden Kopfzeile, Hero und
  // Fusszeile offline ohne Marke da.
  'assets/images/marke/bild-tinte.svg',
  'assets/images/marke/bild-rot.svg',
  'assets/images/marke/wort.svg',
  'assets/images/marke/wortbild-moshskool-tinte.svg',
  'assets/images/marke/wortbild-moshskool-rot.svg',
  'assets/images/marke/wortbild-kollektiv-tinte.svg',
  'assets/images/marke/wortbild-kollektiv-rot.svg',
  // Kollektiv-Portraets: vier kleine SVGs, fester Bestand (je Person eine Datei,
  // von scripts/build_portraets.py erzeugt) — anders als die Flyer waechst hier
  // nichts still mit. Ohne sie stuende die Kollektiv-Seite offline mit leeren
  // Kacheln da.
  'assets/images/kollektiv/damian.svg',
  'assets/images/kollektiv/patrick.svg',
  'assets/images/kollektiv/christian.svg',
  'assets/images/kollektiv/bjoern.svg',
  'css/app.css',
  'css/feedback.css',
  'css/schriften.css',
  'js/aktionen.js',
  'js/app.js',
  'js/daten.js',
  'js/feedback.js',
  'js/fortschritt.js',
  'js/graph.js',
  'js/hero-glitch.js',
  'js/hintergrundbilder.js',
  'js/i18n.js',
  'js/oberflaeche.js',
  'js/markdown.js',
  'js/github.js',
  'js/pfade.js',
  'js/plan.js',
  'js/suche.js',
  'js/zustand.js',
  'js/genre-inszenierung.js',
  'js/genre-mix.js',
  'js/genre-namen.js',
  'js/mastery.js',
  'js/werkzeug-links.js',
  'js/glossar-links.js',
  'js/werkzeug-speicher.js',
  'js/geraete-grafik.js',
  'js/audio/kontext.js',
  'js/audio/scheduler.js',
  'js/audio/stimmen.js',
  'js/audio/wav.js',
  'js/audio/zeitlupe.js',
  'js/audio/zerre.js',
  'js/audio/box.js',
  'js/audio/gitarren-clips.js',
  'js/audio/verstaerker.js',
  'js/audio/klangprobe.js',
  'js/audio/samples.js',
  'js/audio/klangbeispiele.js',
  // Die Sample-Bank selbst (assets/sounds/samples/*.wav, gut 4 MB) steht bewusst
  // NICHT hier: Die Installation lädt die Hülle mit cache: 'reload', also bei
  // JEDER neuen Version komplett neu. Die Bank wird beim ersten Werkzeug mit Ton
  // geladen und landet über bedieneRest() im Cache; bis dahin (und offline ohne
  // Cache) spielen die Stimmen ihre Synthese.
  'js/tabulatur.js',
  'js/audio/tonhoehe.js',
  'js/audio/mikro.js',
  'js/audio/riff-db.js',
  'js/audio/spuren-db.js',
  'js/ansichten/baustein.js',
  'js/ansichten/demonstration.js',
  'js/ansichten/klangbeispiele.js',
  'js/ansichten/heim.js',
  'js/ansichten/info.js',
  'js/ansichten/onboarding.js',
  'js/ansichten/pfad.js',
  'js/ansichten/plan.js',
  'js/ansichten/profil.js',
  'js/ansichten/stimmungen.js',
  'js/ansichten/patterns.js',
  'js/ansichten/schlagzeugnoten.js',
  'js/ansichten/griffe.js',
  'js/ansichten/zerrtypen.js',
  'js/ansichten/werkzeug-zerrlabor.js',
  'js/ansichten/werkzeug-verstaerker.js',
  'js/ansichten/werkzeug-toene.js',
  'js/ansichten/werkzeug-tab.js',
  'js/ansichten/werkzeug-griffbrett.js',
  // vendor/alphatab (1,5 MB mit Notenschrift) steht bewusst NICHT hier: Die Hülle
  // wird bei jedem Release neu geladen. Es kommt beim ersten Öffnen des
  // Noten-Werkzeugs und liegt danach über bedieneRest() im Cache.
  'js/ansichten/werkzeug-noten.js',
  'js/ansichten/werkzeug-zeitlupe.js',
  'js/griffbrett.js',
  'js/tonlehre.js',
  'js/partitur.js',
  'js/schlagzeug-notation.js',
  // Zeichnet das Griffbrett; wird per import() erst im Werkzeug geholt, muss
  // aber offline da sein (vendor/fretzee/HERKUNFT.md).
  'vendor/fretzee/fretzee.js',
  'vendor/signalsmith-stretch/signalsmith-stretch.js',
  'js/ansichten/songs.js',
  'js/ansichten/shows.js',
  'js/ansichten/shows-editor.js',
  'js/ansichten/intern.js',
  'js/tresor.js',
  'js/intern-schluessel.js',
  'js/ansichten/brand-alert.js',
  'js/ansichten/glossar.js',
  'js/ansichten/werkzeuge.js',
  'js/ansichten/werkzeug-metronom.js',
  'js/ansichten/werkzeug-loops.js',
  'js/ansichten/werkzeug-stimmgeraet.js',
  'js/ansichten/werkzeug-pedalboard.js',
  'js/ansichten/werkzeug-ampbox.js',
  'js/ansichten/werkzeug-struktur.js',
  'js/ansichten/werkzeug-recorder.js',
  'js/ansichten/werkzeug-mehrspur.js',
  'js/ansichten/werkzeug-explorer.js',
  'js/ansichten/werkzeug-landkarte.js',
  'js/ansichten/werkzeug-genremix.js',
  'js/ansichten/koennenscheck.js',
  'js/ansichten/experimentieren.js',
  'js/ansichten/hub.js',
  'js/ansichten/geraete.js',
  'js/ansichten/suche.js',
  'js/ansichten/training.js',
  'js/ansichten/zielwahl.js',
  'data/app-info.json',
  'data/bausteine.einsteiger-gitarre.json',
  'data/bausteine.fortgeschritten-gitarre.json',
  'data/bausteine.experte-gitarre.json',
  'data/bausteine.einsteiger-bass.json',
  'data/bausteine.fortgeschritten-bass.json',
  'data/bausteine.experte-bass.json',
  'data/bausteine.einsteiger-schlagzeug.json',
  'data/bausteine.fortgeschritten-schlagzeug.json',
  'data/bausteine.experte-schlagzeug.json',
  'data/bausteine.einsteiger-gesang.json',
  'data/bausteine.fortgeschritten-gesang.json',
  'data/bausteine.experte-gesang.json',
  'data/bausteine.einsteiger-theorie.json',
  'data/bausteine.fortgeschritten-theorie.json',
  'data/bausteine.experte-theorie.json',
  'data/bausteine.stil-doom.json',
  'data/bausteine.stil-hardcore.json',
  'data/bausteine.stil-punk-extrem.json',
  'data/bausteine.stil-sludge.json',
  'data/bausteine.stil-einsteiger.json',
  'data/bausteine.sound-gear.json',
  'data/bausteine.drums-gear.json',
  'data/bausteine.stil-deathcore.json',
  'data/bausteine.stil-thrash.json',
  'data/bausteine.stil-death-metal.json',
  'data/bausteine.stil-black-metal.json',
  'data/bausteine.stil-metalcore.json',
  'data/bausteine.stil-djent.json',
  'data/bausteine.stil-stoner-post.json',
  'data/bausteine.core-noise.json',
  'data/bausteine.genreuebergreifend.json',
  'data/bausteine.experte-vertiefung.json',
  'data/bausteine.koerper-mentales.json',
  'data/bausteine.kontext.json',
  'data/bausteine.ensemble-paare.json',
  'data/bausteine.band-proberaum.json',
  'data/bausteine.band-intro.json',
  'data/bausteine.ensemble-gross.json',
  'data/bausteine.demo-recording.json',
  'data/bausteine.auftritt-live.json',
  'data/bausteine.songwriting.json',
  'data/bausteine.uebe-methodik.json',
  'data/bausteine.unterricht.json',
  'data/bausteine.gesang-clean.json',
  'data/bausteine.stil-vertiefung-1.json',
  'data/bausteine.stil-vertiefung-2.json',
  'data/bausteine.koerper-athletik.json',
  'data/bausteine.koerper-aufwaermen.json',
  'data/bausteine.pedalboard-gear.json',
  'data/bausteine.amp-box-gear.json',
  'data/bausteine.zerre-detail.json',
  'data/bausteine.instrument-technik.json',
  'data/bausteine.gitarre-detail.json',
  'data/bausteine.gitarre-bauform.json',
  'data/bausteine.brand-alert.json',
  'data/bausteine.kontext-szene.json',
  'data/bausteine.kontext-praxis.json',
  'data/bausteine.bass-drums-detail.json',
  'data/bausteine.gear-schlagzeug-gesang.json',
  'data/bausteine.grenzgaenger.json',
  'data/bausteine.experimentieren.json',
  'data/bausteine.theorie-wirkung.json',
  'data/bausteine.theorie-riffbau.json',
  'data/bausteine.theorie-harmonik.json',
  'data/bausteine.theorie-rhythmus.json',
  'data/bausteine.theorie-songform.json',
  'data/fehlerbilder.json',
  'data/grafiken.json',
  'data/lehrgrafiken.json',
  'data/index.json',
  'data/genres.json',
  'data/gefuehlslandkarte.json',
  'data/experimente.json',
  'data/brand-alert.json',
  'data/glossar.json',
  // Texte der Shows-Seite. Die FLYER-BILDER (images/shows/) stehen bewusst
  // NICHT in der Huelle — ein wachsender Bestand zoege sonst jede Installation
  // beim ersten Start mit. Sie landen ueber stale-while-revalidate beim Ansehen
  // im Cache; offline zeigt das Gitter stattdessen seine Textkacheln.
  'data/shows.json',
  // Verzeichnis der Hero-/Kachel-Hintergrundbilder. Winzig und beim ersten
  // Anstrich gebraucht — deshalb in der Huelle. Die BILDER selbst sind bewusst
  // NICHT vorgeladen (rund 1,9 MB): Sie sind reine Zutat, ohne sie rendern
  // Heros und Kacheln unveraendert mit Motiv und Scrim. Beim ersten Ansehen
  // landen sie ueber stale-while-revalidate von selbst im Cache.
  'images/bg/bilder.json',
  'data/patterns.json',
  'data/griffe.json',
  'data/tunings.json',
  'data/zerrtypen.json',
  'data/zerrlabor-kennlinien.json',
  'data/boxen.json',
  'data/verstaerker.json',
  'data/themen-kapitel.json',
  'data/pedale.json',
  'data/ampbox.json',
  'data/songs.hardcore.json',
  'data/songs.metalcore.json',
  'data/songs.thrash.json',
  'data/songs.death-metal.json',
  'data/songs.black-metal.json',
  'data/songs.doom.json',
  'data/songs.crust.json',
  'data/songs.grindcore.json',
  'data/songs.powerviolence.json',
  'data/songs.stoner.json',
  'data/songs.post-metal.json',
  'data/songs.deathcore.json',
  'data/songs.sludge.json',
  'data/songs.screamo.json',
  'data/songs.mathcore.json',
  'data/songs.noise-rock.json',
  'data/songs.post-hardcore.json',
  'data/songs.dark-post-punk.json',
  'data/songs.industrial.json',
  'data/songs.grenzgaenger.json',
  'data/trainingseinheiten.json',
  'data/koennenscheck.json',
  // Nur de: Die Skelette en/fr/pl waren zu 100 % leer (1934 Blaetter, 0 uebersetzt)
  // und luden trotzdem bei jeder Installation 170 KB mit. Kommt eine Uebersetzung,
  // wird sie hier wieder aufgenommen (erzeugen mit scripts/lift.py --skelette).
  'data/labels/de.json',
  'assets/fonts/special-elite-latin-400-normal.woff2',
  'assets/fonts/special-elite-latin-ext-400-normal.woff2',
  'assets/fonts/new-rocker-latin-400-normal.woff2',
  'assets/fonts/new-rocker-latin-ext-400-normal.woff2',
  'assets/fonts/roboto-latin-400-normal.woff2',
  'assets/fonts/roboto-latin-500-normal.woff2',
  'assets/fonts/roboto-latin-700-normal.woff2',
  'assets/fonts/roboto-latin-ext-400-normal.woff2',
  'assets/fonts/roboto-latin-ext-500-normal.woff2',
  'assets/fonts/roboto-latin-ext-700-normal.woff2',
];

// Installation: Hülle vorladen. addAll ist atomar — fehlt EINE Datei, schlägt
// die Installation fehl und der alte SW bleibt aktiv (die App bleibt nutzbar).
self.addEventListener('install', (ereignis) => {
  ereignis.waitUntil(
    // cache: 'reload' umgeht den HTTP-Cache des Browsers: Sonst kann addAll eine
    // dort noch liegende ALTE Fassung einer Datei in den NEUEN Cache legen — und
    // die bliebe dann bis zur naechsten Version stehen.
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((p) => new Request(p, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

// Aktivierung: alte Cache-Versionen wegräumen, dann sofort die Kontrolle über
// offene Seiten übernehmen (clients.claim), damit der neue SW ohne Reload greift.
self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil(
    caches
      .keys()
      // Nur EIGENE Caches loeschen: Die Cache-API ist origin-weit, und unter
      // daimpad.github.io teilen sich alle Pages-Projekte dieselbe Origin — ein
      // pauschales Aufraeumen loeschte deren Caches mit. „mosh-v…" sind die
      // Namen aus der Zeit vor der Umbenennung.
      .then((namen) =>
        Promise.all(
          namen.filter((n) => /^(zerrer|mosh)-v\d+$/.test(n) && n !== CACHE).map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Navigationsanfragen: erst Netz (frische Hülle), bei Ausfall gecachte index.html.
//
// Wichtig: die gecachte index.html verweist auf ihre Bausteine RELATIV
// (`css/app.css`, `js/app.js`). Wird sie unter einer tieferen URL ausgeliefert —
// offline etwa unter `/baustein/<id>/`, einer der generierten Tier-2-Seiten —,
// löst der Browser diese Pfade gegen das tiefe Verzeichnis auf und findet nichts:
// eine ungestylte, tote Seite. Für solche Tiefen offline lieber an die Wurzel
// verweisen, wo die App vollständig funktioniert — und zwar auf die Hash-Route,
// die die Tier-2-Seite spiegelt (/baustein/<id>/ → ./#/baustein/<id>), damit man
// dort landet, wo man hinwollte, statt auf der Startseite.
function hashRouteFuer(relativ) {
  const teile = relativ.split('/').filter((t) => t && t !== 'index.html');
  if ((teile[0] === 'baustein' && teile.length === 2) || (teile[0] === 'instrument' && teile.length <= 2)) {
    return `#/${teile.join('/')}`;
  }
  if (teile[0] === 'pfad' && ['stil', 'kompetenz', 'themen'].includes(teile[1]) && teile.length <= 3) {
    return `#/${teile.join('/')}`;
  }
  if (teile[0] === 'kollektiv' && teile.length === 1) return '#/kollektiv';
  return '';
}
// ACHTUNG: Diese Abbildung ist eine zweite, handgepflegte Kopie der Pfadstruktur
// aus scripts/build_seiten.py. Kommt eine neue statische Seitenart dazu, muss sie
// hier stehen — sonst landen Offline-Nutzer auf der Startseite statt am Ziel, und
// niemand merkt es. `node scripts/pruefe_sw_routen.mjs` (auch in verify.yml) rechnet
// sie gegen jede Adresse der sitemap.xml nach.

function bedieneNavigation(anfrage) {
  return fetch(anfrage).catch(() => {
    const wurzel = new URL('./', self.registration.scope);
    const pfad = new URL(anfrage.url).pathname;
    if (pfad !== wurzel.pathname) {
      const relativ = pfad.startsWith(wurzel.pathname) ? pfad.slice(wurzel.pathname.length) : '';
      return Response.redirect(wurzel.href + hashRouteFuer(relativ), 302);
    }
    return caches.match('index.html').then((treffer) => treffer || caches.match('./'));
  });
}

// Übrige Anfragen: stale-while-revalidate. Cache-Treffer sofort ausliefern,
// parallel frisch holen und den Cache aktualisieren; ohne Treffer aufs Netz warten.
function bedieneRest(anfrage, ereignis) {
  return caches.open(CACHE).then((cache) =>
    cache.match(anfrage).then((gecacht) => {
      const ausNetz = fetch(anfrage)
        .then((antwort) => {
          // Nur vollständige, gleiche-Herkunft-Antworten cachen (keine Fehler/opaque).
          if (antwort && antwort.status === 200 && antwort.type === 'basic') {
            cache.put(anfrage, antwort.clone());
          }
          return antwort;
        })
        // Ohne Cache-Treffer UND ohne Netz ergaebe `gecacht` hier `undefined`.
        // respondWith(undefined) ist ein harter TypeError — genau der Fall, der
        // offline bei jeder nicht vorgeladenen Datei eintritt (die Hero-Bilder
        // liegen bewusst nicht in SHELL). Eine echte Antwort halten.
        .catch(() => gecacht || new Response('', { status: 504, statusText: 'offline' }));
      // Bei einem Cache-Treffer geht die Antwort sofort raus — der Nachlade-Zweig
      // liefe dann ohne Halt weiter und durfte vom Browser jederzeit mit dem
      // Worker abgeräumt werden, bevor er den Cache aktualisiert hat. Genau die
      // Auffrischung ist aber der Sinn von stale-while-revalidate.
      if (gecacht && ereignis) ereignis.waitUntil(ausNetz);
      return gecacht || ausNetz;
    }),
  );
}

self.addEventListener('fetch', (ereignis) => {
  const anfrage = ereignis.request;
  // Nur GET und nur gleiche Herkunft — POST/andere Domains laufen unangetastet
  // durchs Netz (z. B. der optionale Feedback-Export).
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== self.location.origin) return;

  if (anfrage.mode === 'navigate') {
    ereignis.respondWith(bedieneNavigation(anfrage));
    return;
  }
  ereignis.respondWith(bedieneRest(anfrage, ereignis));
});
