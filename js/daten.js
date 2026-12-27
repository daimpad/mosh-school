// Datenschicht: lädt die statischen Inhaltsdateien, baut Indizes und prüft die
// Daten leicht auf Konsistenz (Warnungen, keine Abbrüche — hilft beim Inhaltsausbau).
// Die Inhaltsdatei bleibt unangetastet; alles Abgeleitete lebt hier.

import { topoSortiere } from './graph.js';

async function holeJson(pfad) {
  const antwort = await fetch(pfad);
  if (!antwort.ok) throw new Error(`${pfad}: HTTP ${antwort.status}`);
  return antwort.json();
}

// Inhaltsdateien werden zu EINEM gemeinsamen Pool gemischt (Spez. 3.1).
// Reihenfolge = Reihenfolge hier; die erste Datei mit vokabulare ist die
// kanonische Vokabular-Quelle (weitere Blöcke tragen keins).
const INHALTSDATEIEN = [
  // Die erste Datei trägt das kanonische `vokabulare`; weitere Dateien mischen
  // sich in denselben Pool (der Pool mischt sich selbst). Reihenfolge = Erzähl-
  // reihenfolge (poolVergleicher), darum Gitarre zuerst, dann Bass/Drums/Gesang.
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
  // Theorie-Zweig, fünf aufeinander aufbauende Stränge (Wirkung → Riff-Bau →
  // Harmonik → Rhythmus → Songform): Wirkung verstehen und daraus schreiben.
  'data/bausteine.theorie-wirkung.json',
  'data/bausteine.theorie-riffbau.json',
  'data/bausteine.theorie-harmonik.json',
  'data/bausteine.theorie-rhythmus.json',
  'data/bausteine.theorie-songform.json',
];

// Beispielsongs-Referenz (Genre → 30 kuratierte Songs als externe Links). Eigener
// Referenzbereich wie Stimmungen/Patterns — NICHT im Baustein-Pool, kein
// Fortschritt. Getrennte Datei je Genre hält Updates lokal und risikoarm;
// Reihenfolge = Anzeigereihenfolge der Genre-Auswahl.
const SONGDATEIEN = [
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
];

// Aus dem Dateipfad (data/songs.<slug>.json) den Genre-Slug für Deep-Links ziehen.
function songSlug(pfad) {
  return pfad.replace(/^data\/songs\./, '').replace(/\.json$/, '');
}

// Lädt den Such-/Metadaten-Index (index.json) nach und hängt ihn an `daten`.
// Bewusst getrennt vom Boot-Promise.all: die Datei ist groß und nur für die Suche
// nötig, deshalb erst nach dem ersten Render (siehe app.js boot()).
export async function ladeSuchindex(daten) {
  const idx = await holeJson('data/index.json').catch(() => null);
  daten.suchindex = idx?.eintraege || [];
  // Fehlschlag festhalten, statt ihn zu verschlucken: ein leerer Index sieht in
  // der Suche exakt aus wie „nichts gefunden" — der Nutzer sucht dann weiter und
  // bekommt zu JEDEM Begriff null Treffer, ohne zu erfahren, dass der Index gar
  // nicht geladen wurde. Die Such-Ansicht liest das Flag und sagt es.
  daten.suchindexFehler = idx === null;
  return daten.suchindex;
}

export async function ladeDaten() {
  const [einheiten, fehlerbilder, appInfo, koennenscheck, tunings, patterns, griffe, zerrtypen, zerrlabor, boxenDatei, verstaerker, themenKapitel, pedale, ampbox, genres, gefuehlslandkarte, experimente, brandAlert, glossar, shows, bgBilder, songDateien, ...inhaltDateien] = await Promise.all([
    holeJson('data/trainingseinheiten.json'),
    holeJson('data/fehlerbilder.json'),
    holeJson('data/app-info.json'),
    holeJson('data/koennenscheck.json'),
    holeJson('data/tunings.json'),
    holeJson('data/patterns.json'),
    holeJson('data/griffe.json').catch(() => null),
    holeJson('data/zerrtypen.json').catch(() => null),
    holeJson('data/zerrlabor-kennlinien.json').catch(() => null),
    holeJson('data/boxen.json').catch(() => null),
    holeJson('data/verstaerker.json').catch(() => null),
    holeJson('data/themen-kapitel.json').catch(() => null),
    holeJson('data/pedale.json'),
    holeJson('data/ampbox.json'),
    holeJson('data/genres.json').catch(() => null),
    holeJson('data/gefuehlslandkarte.json').catch(() => null),
    holeJson('data/experimente.json').catch(() => null),
    holeJson('data/brand-alert.json').catch(() => null),
    holeJson('data/glossar.json').catch(() => null),
    holeJson('data/shows.json').catch(() => null),
    holeJson('images/bg/bilder.json').catch(() => null),
    Promise.all(SONGDATEIEN.map(holeJson)),
    ...INHALTSDATEIEN.map(holeJson),
  ]);
  const daten = baueIndizes(inhaltDateien, einheiten, fehlerbilder, appInfo, koennenscheck);
  // Werkzeug-Daten (Stimmungs-Referenz): eigener Referenzbereich, NICHT im
  // Baustein-Pool — kein Fortschritt, keine Voraussetzungen.
  daten.tunings = {
    meta: tunings?._meta || {},
    stimmungen: tunings?.stimmungen || [],
    intervalle: tunings?.intervalle || [],
    akkorde: tunings?.akkorde || [],
    skalen: tunings?.skalen || [],
  };
  // Pattern-Werkzeug (Riffs & Drumpattern pro Genre): ebenfalls Referenzbereich.
  daten.patterns = {
    meta: patterns?._meta || {},
    patterns: patterns?.patterns || [],
  };
  // Powerchord-Griffe (grafische Griffbild-Referenz): Referenzbereich, kein
  // Fortschritt — die Formen werden aus den Daten gezeichnet.
  daten.griffe = griffe || { titel: '', hinweis: '', griffe: [] };
  // Zerrtypen (Verzerrer-/Verstärkerzerre-Bauarten): Referenzbereich, kein
  // Fortschritt. Funktional benannt — Modelle stehen nur in brand-alert.json.
  daten.zerrtypen = zerrtypen || { titel: '', hinweis: '', gruppen: [], typen: [] };
  // Zerr-Labor: Kennlinien für die WaveShaper-Kette (js/audio/zerre.js).
  // Werkzeug-Daten, kein Fortschritt.
  daten.zerrlabor = zerrlabor || { titel: '', hinweis: '', kennlinien: [] };
  // Kapitel langer Themenseiten (#/pfad/themen/<domaene>). Fehlt die Datei,
  // bleibt es bei der schlichten Liste.
  daten.themenKapitel = themenKapitel || {};
  // Boxensimulation: Beschreibungen, aus denen js/audio/box.js die
  // Impulsantwort baut. Werkzeug-Daten, kein Fortschritt.
  daten.verstaerker = { verstaerker: verstaerker?.verstaerker || [] };
  daten.boxen = { meta: boxenDatei?._meta || {}, boxen: boxenDatei?.boxen || [] };
  // Pedalboard-Baukasten (Pedal-Katalog): Referenzbereich, kein Fortschritt.
  daten.pedale = {
    meta: pedale?._meta || {},
    pedale: pedale?.pedale || [],
  };
  // Amp-/Box-Baukasten (Fakten-Daten): ebenfalls Referenzbereich.
  daten.ampbox = ampbox || {};
  // Genre-Inszenierung (Kurzbeschreibung, musikwissenschaftliche Einordnung,
  // Verwandtschaft) für die Genre-Achse. Referenzbereich, kein Fortschritt.
  daten.genres = genres?.genres || {};
  // Gefühlslandkarte (Grenzgänger-Zweig): kuratierte Genre-Koordinaten
  // (x=Energie/Tempo, y=Grundton) + Gefühls-Tags. Datenbasis für die zwei
  // Kreativ-Werkzeuge (Landkarte + Genre-Mix-Generator). Referenzbereich, kein
  // Fortschritt — „Tendenzen, keine Gesetze" (Feld `hinweis`).
  daten.gefuehlslandkarte = gefuehlslandkarte || { genres: [], achsen: {}, hinweis: '' };
  // Experimentieren-Deck (Impuls-Karten): Referenzbereich, kein Fortschritt.
  // „ausprobiert" ist rein informativ (kein Zähler) im Werkzeug-Speicher.
  daten.experimente = experimente || { titel: '', hinweis: '', kategorien: [], experimente: [] };
  // Brand Alert: der einzige markierte Ausnahmebereich mit Modellnamen — Klang aus
  // Bauteilen/Physik, hier historische Einordnung statt Kaufempfehlung. Jeder Eintrag
  // trägt ein gleichwertiges `alternative`-Feld. Referenzbereich, kein Fortschritt.
  daten.brandAlert = brandAlert || { titel: '', hinweis: '', kategorien: [], eintraege: [] };
  // Glossar (Kontext-Praxis): Kurzsprache aus der Praxis, nach Kategorie
  // sortierbar/durchsuchbar. Jeder Begriff verweist optional auf einen vertiefenden
  // Baustein. Referenzbereich, kein Fortschritt.
  daten.glossar = glossar || { titel: '', hinweis: '', kategorien: [], begriffe: [] };
  // Shows (#/shows): vergangene Abende des Kollektivs, dokumentiert über ihre
  // Flyer. Referenzbereich, kein Fortschritt. Die Datei ist Handarbeit über die
  // GitHub-Weboberfläche — deshalb `.catch(() => null)` und ein voller
  // Ersatzwert: Ein Tippfehler in der JSON darf die Seite leer zeigen,
  // aber nie den Boot der ganzen App verhindern.
  daten.shows = { titel: '', hinweis: '', ...(shows || {}), shows: shows?.shows || [] };
  // Hintergrundbilder für Heros und Kacheln (images/bg/bilder.json, erzeugt von
  // scripts/build_bg_index.py). Winzige Datei, deshalb im Boot-Bündel: Die
  // Startseite braucht sie beim ersten Anstrich. Fehlt sie, bleibt die Liste
  // leer und alles rendert wie ohne Bilder — reine Zutat, nie Voraussetzung.
  daten.hintergrundbilder = bgBilder?.bilder || [];
  // Such-/Metadaten-Index (generiert via scripts/build_index.py): kompakte
  // Einträge für die clientseitige Volltextsuche + Facetten (Trainings-Loop §0a/§3c).
  // Bewusst NICHT im Boot-Promise.all — index.json ist die größte Einzeldatei
  // (~200 KB gzip) und nur die Suche braucht sie. `ladeSuchindex()` holt sie nach
  // dem ersten Anstrich nach; bis dahin bleibt der Index leer (Suche zeigt nichts).
  daten.suchindex = [];
  // Beispielsongs (Genre → Songliste): Referenzbereich, kein Fortschritt. Jeder
  // Eintrag trägt seinen Slug für Deep-Links (#/songs/<slug>).
  daten.songs = SONGDATEIEN.map((pfad, i) => ({
    slug: songSlug(pfad),
    genre: songDateien[i]?.genre || songSlug(pfad),
    songs: songDateien[i]?.songs || [],
  }));
  return daten;
}

export function hatUebungsteil(baustein) {
  return baustein.uebungsteil != null;
}

// Reflexionsaufgabe (Taktik-Domäne): eigenständiger Aufgabenteil, Geschwister
// des Übungsteils — ersetzt ihn, wo keine Bewegung automatisiert wird.
export function hatReflexionsaufgabe(baustein) {
  return baustein.reflexionsaufgabe != null;
}

// Alle quittierbaren Aufgabenteile eines Bausteins (Übung und/oder Reflexion).
export function aufgabenTeile(baustein) {
  const teile = [];
  if (hatUebungsteil(baustein)) teile.push('uebungsteil');
  if (hatReflexionsaufgabe(baustein)) teile.push('reflexionsaufgabe');
  return teile;
}

export function domaenenVon(baustein) {
  return Array.isArray(baustein.domaene) ? baustein.domaene : [baustein.domaene];
}

// Witterung (Kontext-Facette, sonst leere Liste) — Navigationsachse.
export function witterungVon(baustein) {
  return Array.isArray(baustein.witterung) ? baustein.witterung : [];
}

// Trainingseinheit (Spez. 3.4): geordnete Referenzliste auf Übungsteile, gegliedert
// in drei Phasen. `einheitReferenzen` flacht die Phasen in EINE geordnete Liste
// {baustein, hinweis, phase} ab — die Reihenfolge, in der die Sitzung sie durchläuft.
// Jede Referenz zeigt auf einen Baustein mit Übungsteil (die ID identifiziert ihn
// eindeutig, da ein Baustein höchstens einen Übungsteil trägt).
export const EINHEIT_PHASEN = ['erwaermung', 'hauptteil', 'ausklang'];
export function einheitReferenzen(einheit) {
  const phasen = einheit.phasen || {};
  return EINHEIT_PHASEN.flatMap((phase) =>
    (phasen[phase] || []).map((ref) => ({ baustein: ref.baustein, hinweis: ref.hinweis || null, phase })),
  );
}

// Ein mehrfach zugeordneter Baustein gehört in den Kompetenzpfad seiner
// niedrigsten Könnensstufe; rein trainer-getaggte in die Trainer-Sicht (Spez. 6.1).
export function niedrigsteStufe(daten, baustein) {
  const stufen = baustein.kompetenzstufe || [];
  for (const stufe of daten.koennensOrdnung) {
    if (stufen.includes(stufe)) return stufe;
  }
  return stufen.includes('trainer') ? 'trainer' : null;
}

export function deltaFuer(daten, basisId, herkunft) {
  if (!herkunft) return null;
  return daten.deltaVonSchluessel.get(`${basisId}::${herkunft}`) || null;
}

// Fehlerbilder eines Basisbausteins (Trainer-Layer, Spez. 5). Eigene Entitäten,
// aber nie eigene Station — sie werden in-situ in der Baustein-Ansicht gezeigt,
// nur in der Trainer-Perspektive. Liefert immer ein Array (leer = kein Fehlerfall).
export function fehlerbilderFuer(daten, basisId) {
  return daten.fehlerbildVonBasis.get(basisId) || [];
}

export function baueIndizes(inhaltRoh, einheitenRoh, fehlerbilderRoh, appInfoRoh, koennenscheckRoh) {
  const warnungen = [];
  // Ein Objekt oder eine Liste von Inhaltsdateien; letztere werden gemischt.
  const dateien = Array.isArray(inhaltRoh) ? inhaltRoh : [inhaltRoh];
  const vokabulare = dateien.find((d) => d.vokabulare)?.vokabulare || {};
  const bausteine = dateien.flatMap((d) => d.bausteine || []);
  const deltas = dateien.flatMap((d) => d.delta_bausteine || []);
  const einheiten = einheitenRoh?.trainingseinheiten || [];
  const fehlerbilder = fehlerbilderRoh?.fehlerbild_bausteine || [];
  // App-Info: statischer Referenzbereich (Reiter „Über"/„Mitmachen"),
  // ebenfalls NICHT im Baustein-Pool — kein Fortschritt, keine Gamification.
  const appInfo = {
    meta: appInfoRoh?._meta || {},
    ueber: appInfoRoh?.ueber || null,
    mitmachen: appInfoRoh?.mitmachen || null,
    rechtliches: appInfoRoh?.rechtliches || null,
    // ZERRA-Kollektiv: eigene Info-Seite (Konzerte/Kontakt), gleiche Bauform wie
    // die Rechtstexte — Titel + Absätze + betitelte Abschnitte.
    kollektiv: appInfoRoh?.kollektiv || null,
  };
  // Turnier-Regularium: eigener Referenzbereich (wie Regeln), NICHT im Baustein-Pool.
  // Je Turnierstufe explizite Werte (nicht rein kumulativ); Varianten (Doppel/Junior)
  // hängen als Modifikator an bestimmten Stufen. Kein Fortschritt, keine Gamification.
  const koennenscheck = {
    meta: koennenscheckRoh?._meta || {},
    stufen: koennenscheckRoh?.stufen || [],
    kategorien: koennenscheckRoh?.kategorien || [],
    anforderungen: koennenscheckRoh?.anforderungen || [],
    varianten: koennenscheckRoh?.varianten || [],
  };

  const daten = {
    meta: dateien[0]?._meta || {},
    einheitenMeta: einheitenRoh?._meta || {},
    vokabulare,
    bausteine,
    deltas,
    einheiten,
    fehlerbilder,
    appInfo,
    koennenscheck,
    bausteinVonId: new Map(bausteine.map((b) => [b.id, b])),
    einheitVonId: new Map(einheiten.map((e) => [e.id, e])),
    deltaVonSchluessel: new Map(),
    fehlerbildVonBasis: new Map(),
    poolIndex: new Map(bausteine.map((b, i) => [b.id, i])),
    koennensOrdnung: (vokabulare.kompetenzstufe || []).filter((s) => s !== 'trainer'),
    herkuenfte: [],
    spielzielBereichVonFaktor: new Map(),
    vermittlungszielBereichVonFaktor: new Map(),
    warnungen,
  };

  // Fehlerbilder je Basisbaustein bündeln (mehrere pro Baustein erlaubt).
  for (const fb of fehlerbilder) {
    if (!daten.fehlerbildVonBasis.has(fb.basis_baustein)) daten.fehlerbildVonBasis.set(fb.basis_baustein, []);
    daten.fehlerbildVonBasis.get(fb.basis_baustein).push(fb);
  }

  for (const [bereich, faktoren] of Object.entries(vokabulare.spielziele || {})) {
    if (bereich.startsWith('_')) continue;
    for (const f of faktoren) daten.spielzielBereichVonFaktor.set(f, bereich);
  }
  for (const [bereich, faktoren] of Object.entries(vokabulare.vermittlungsziele || {})) {
    if (bereich.startsWith('_')) continue;
    for (const f of faktoren) daten.vermittlungszielBereichVonFaktor.set(f, bereich);
  }

  // Ersetzungsrelation indizieren; Herkunftsliste für das Onboarding aus dem
  // Delta-Bestand ableiten (Spez. 7.3 — bleibt automatisch synchron zum Ausbaustand).
  for (const delta of deltas) {
    const schluessel = `${delta.basis_baustein}::${delta.ersetzt_bei_herkunft}`;
    if (daten.deltaVonSchluessel.has(schluessel)) {
      warnungen.push(`Delta ${delta.id}: doppelte Ersetzung für ${schluessel}`);
    }
    daten.deltaVonSchluessel.set(schluessel, delta);
    if (delta.ersetzt_bei_herkunft && !daten.herkuenfte.includes(delta.ersetzt_bei_herkunft)) {
      daten.herkuenfte.push(delta.ersetzt_bei_herkunft);
    }
  }

  pruefeDaten(daten);
  return daten;
}

function pruefeDaten(daten) {
  const w = daten.warnungen;
  const voka = daten.vokabulare;
  const deltaIds = new Set(daten.deltas.map((d) => d.id));
  const inVokabular = (liste, wert) => !Array.isArray(liste) || liste.includes(wert);

  // Kollisionen über gemischte Inhaltsdateien hinweg früh melden.
  const gesehen = new Set();
  for (const b of daten.bausteine) {
    if (gesehen.has(b.id)) w.push(`${b.id}: doppelte Baustein-id über Inhaltsdateien`);
    gesehen.add(b.id);
  }

  for (const b of daten.bausteine) {
    for (const d of domaenenVon(b)) {
      if (!inVokabular(voka.domaene, d)) w.push(`${b.id}: unbekannte Domäne "${d}"`);
    }
    if (!b.kompetenzstufe?.length) w.push(`${b.id}: keine Kompetenzstufe`);
    for (const s of b.kompetenzstufe || []) {
      if (!inVokabular(voka.kompetenzstufe, s)) w.push(`${b.id}: unbekannte Stufe "${s}"`);
    }
    if (!inVokabular(voka.baustein_typ, b.typ)) w.push(`${b.id}: unbekannter Typ "${b.typ}"`);
    for (const v of b.voraussetzungen || []) {
      if (!daten.bausteinVonId.has(v)) w.push(`${b.id}: Voraussetzung "${v}" existiert nicht`);
    }
    for (const z of b.spielziele || []) {
      if (!daten.spielzielBereichVonFaktor.has(z)) w.push(`${b.id}: unbekanntes Spielziel "${z}"`);
    }
    for (const z of b.vermittlungsziele || []) {
      if (!daten.vermittlungszielBereichVonFaktor.has(z)) w.push(`${b.id}: unbekanntes Vermittlungsziel "${z}"`);
    }
    const kuerzel = b.transfer_herkunft || [];
    if (new Set(kuerzel).size !== kuerzel.length) w.push(`${b.id}: Transfer-Kürzel doppelt`);
    for (const k of kuerzel) {
      if (!inVokabular(voka.transfer_herkunft, k)) w.push(`${b.id}: unbekanntes Transfer-Kürzel "${k}"`);
    }
    for (const wetter of b.witterung || []) {
      if (!inVokabular(voka.witterung, wetter)) w.push(`${b.id}: unbekannte Witterung "${wetter}"`);
    }
    if (b.typ === 'micro' && !hatUebungsteil(b) && !hatReflexionsaufgabe(b)) {
      w.push(`${b.id}: weder Übungs- noch Reflexionsteil`);
    }
    if (hatReflexionsaufgabe(b) && typeof b.reflexionsaufgabe.de !== 'string') {
      w.push(`${b.id}: reflexionsaufgabe.de fehlt oder ist kein Text`);
    }
    if (hatUebungsteil(b) && hatReflexionsaufgabe(b)) {
      w.push(`${b.id}: trägt Übungsteil UND Reflexionsaufgabe (höchstens eines erlaubt, Spez. 3.5)`);
    }
  }

  for (const d of daten.deltas) {
    if (!daten.bausteinVonId.has(d.basis_baustein)) w.push(`${d.id}: Basisbaustein "${d.basis_baustein}" existiert nicht`);
    if (!inVokabular(voka.transfer_herkunft, d.ersetzt_bei_herkunft)) w.push(`${d.id}: unbekannte Herkunft "${d.ersetzt_bei_herkunft}"`);
    if (d.eigener_uebungsteil) w.push(`${d.id}: Delta mit eigenem Übungsteil verletzt die Delta-Übungsregel (Spez. 5)`);
    for (const verweis of d.delta_buendelung || []) {
      if (!deltaIds.has(verweis)) w.push(`${d.id}: Bündelungs-Verweis "${verweis}" existiert nicht`);
    }
  }

  for (const e of daten.einheiten) {
    for (const ref of einheitReferenzen(e)) {
      const b = daten.bausteinVonId.get(ref.baustein);
      if (!b) w.push(`${e.id}: referenzierter Baustein "${ref.baustein}" existiert nicht`);
      else if (!hatUebungsteil(b)) w.push(`${e.id}: Baustein "${ref.baustein}" hat keinen Übungsteil`);
    }
  }

  // Fehlerbilder (Trainer-Layer): eigene Entität mit Relation zum Basisbaustein,
  // drei benannte Erklärfelder, kein eigener Übungsteil (Spez. 5).
  const bausteinIds = new Set(daten.bausteine.map((b) => b.id));
  for (const fb of daten.fehlerbilder) {
    if (bausteinIds.has(fb.id)) w.push(`${fb.id}: Fehlerbild-id kollidiert mit einem Basisbaustein`);
    if (fb.typ !== 'fehlerbild') w.push(`${fb.id}: Typ "${fb.typ}" statt "fehlerbild"`);
    if (!daten.bausteinVonId.has(fb.basis_baustein)) w.push(`${fb.id}: Basisbaustein "${fb.basis_baustein}" existiert nicht`);
    if (!(fb.kompetenzstufe || []).includes('trainer')) w.push(`${fb.id}: Fehlerbild ohne Trainer-Stufe`);
    if (hatUebungsteil(fb)) w.push(`${fb.id}: Fehlerbild mit eigenem Übungsteil verletzt die Trainer-Layer-Regel (Spez. 5)`);
    const inhalt = fb.erklaerteil?.de;
    for (const feld of ['symptom', 'ursache', 'korrektur']) {
      if (!inhalt || typeof inhalt[feld] !== 'string' || inhalt[feld].trim() === '') {
        w.push(`${fb.id}: Erklärfeld "${feld}" fehlt oder ist leer`);
      }
    }
    for (const z of fb.vermittlungsziele || []) {
      if (!daten.vermittlungszielBereichVonFaktor.has(z)) w.push(`${fb.id}: unbekanntes Vermittlungsziel "${z}"`);
    }
    for (const k of fb.transfer_herkunft || []) {
      if (!inVokabular(voka.transfer_herkunft, k)) w.push(`${fb.id}: unbekanntes Transfer-Kürzel "${k}"`);
    }
  }

  // Turnier-Regularium (Referenz-Reiter): eigener statischer Bereich, NICHT im
  // Baustein-Pool. Werte sind je Turnierstufe explizit; Varianten hängen als
  // Modifikator an Stufen. Nur leichte Struktur-/Konsistenz-Warnungen.
  const tr = daten.koennenscheck;
  const stufenIds = new Set(tr.stufen.map((s) => s.id));
  const katIds = new Set(tr.kategorien.map((k) => k.id));
  for (const a of tr.anforderungen) {
    if (!katIds.has(a.kategorie)) w.push(`Turnier-Anforderung "${a.id}": unbekannte Kategorie "${a.kategorie}"`);
    const werte = a.werte || {};
    if (Object.keys(werte).length === 0) w.push(`Turnier-Anforderung "${a.id}": keine Stufen-Werte`);
    for (const [stufe, wert] of Object.entries(werte)) {
      if (!stufenIds.has(stufe)) w.push(`Turnier-Anforderung "${a.id}": unbekannte Stufe "${stufe}"`);
      if (!['pflicht', 'empfehlung'].includes(wert.stufe)) w.push(`Turnier-Anforderung "${a.id}" (${stufe}): ungültige Pflichtstufe "${wert.stufe}"`);
      if (!wert.text?.de) w.push(`Turnier-Anforderung "${a.id}" (${stufe}): text.de fehlt`);
    }
  }
  // Varianten: beide Richtungen konsistent (Stufe listet Variante, Variante trägt Abweichungen).
  for (const v of tr.varianten) {
    for (const s of v.stufen || []) {
      if (!stufenIds.has(s)) w.push(`Turnier-Variante "${v.id}": unbekannte Stufe "${s}"`);
      if (!(v.abweichungen?.[s] || []).length) w.push(`Turnier-Variante "${v.id}": keine Abweichungen für "${s}"`);
      const stufe = tr.stufen.find((x) => x.id === s);
      if (stufe && !(stufe.varianten || []).includes(v.id)) w.push(`Turnier-Variante "${v.id}": Stufe "${s}" listet sie nicht`);
    }
  }
  // Rückrichtung: jede in einer Stufe gelistete Variante existiert auch.
  const variantenIds = new Set(tr.varianten.map((v) => v.id));
  for (const s of tr.stufen) {
    for (const vid of s.varianten || []) {
      if (!variantenIds.has(vid)) w.push(`Turnier-Stufe "${s.id}": unbekannte Variante "${vid}"`);
    }
  }

  // App-Info (Reiter Über/Mitmachen + Sprachanzeige): reine Darstellung, kein
  // Lerninhalt. Nur leichte Struktur-Warnungen — die [eckigen] Platzhalter sind
  // bewusst gewollt (der Betreiber füllt sie) und lösen keine Warnung aus.
  const ai = daten.appInfo;
  if (!ai.ueber) w.push('app-info: Abschnitt "ueber" fehlt');
  if (!ai.mitmachen) w.push('app-info: Abschnitt "mitmachen" fehlt');
  else if (!(ai.mitmachen.moeglichkeiten || []).every((m) => m.cta_label && m.cta_ziel)) {
    w.push('app-info: eine Mitmach-Möglichkeit ohne cta_label/cta_ziel');
  }

  const { zyklisch } = topoSortiere(daten.bausteine, (a, b) => daten.poolIndex.get(a.id) - daten.poolIndex.get(b.id));
  if (zyklisch.length > 0) w.push(`Voraussetzungszyklus: ${zyklisch.join(', ')}`);
}
