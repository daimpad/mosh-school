// Stationslisten der drei Baustein-Pfade. Überall gilt die Zwei-Ebenen-Logik:
// die Liste ordnet, sperrt aber nichts — Hinweise statt Zugangssperren.

import { markiereAbsolviert } from '../aktionen.js';
import { projektion } from '../fortschritt.js';
import { bildEbene } from '../hintergrundbilder.js';
import { label, t } from '../i18n.js';
import { balkenHtml, bausteinIcon, domaeneHue, domaeneIcon, entdeckenAktion, esc, leerHtml, neuRendern, nichtGefundenHtml, sage, statusPunktHtml, zeigeMeilenstein } from '../oberflaeche.js';
import { INSTRUMENTE, bandpfad, individualpfad, instrumentUebersicht, instrumentpfad, kompetenzpfad, stile, stilpfad, themenDomaenen, themenpfad, umgebungspfad, witterungen } from '../pfade.js';
import { diagnose, einstellungen, setzeDiagnose } from '../zustand.js';
import { gewaehlteZiele, zielLabels, zielwahlHtml } from './zielwahl.js';
import { bildKachelHtml, genreInszenierungHtml, genreKurz, genreMotivSvg, landingHeroHtml } from '../genre-inszenierung.js';
import { zeichneKoennenscheck } from './koennenscheck.js';

// In der Liste ordnet bereits die Reihenfolge; der „Empfohlen vorher"-Hinweis
// gehört zum Zugriffsmoment und lebt in der Baustein-Ansicht (Spez. 4.4).
// Hier erscheint nur, was die Liste selbst nicht zeigen kann: Voraussetzungen
// außerhalb der gefilterten Menge (Individualpfad, 6.2).
function hinweisZeilen() {
  // Der „Außerhalb deiner Zielauswahl: …"-Hinweis wurde entfernt (zu viel Text in
  // der Liste); die Reihenfolge ordnet ohnehin, Voraussetzungen zeigt die Baustein-
  // Ansicht beim Zugriff.
  return '';
}

function stationslisteHtml(stationen, kontext, { mitSkip = false, mitStufe = false } = {}) {
  const kuerzelSichtbar = einstellungen().transferKuerzelSichtbar;
  const eintraege = stationen
    .map((station, i) => {
      // Kennzeichnung (6.5.3): die Herkunft steuert die dezenten Kürzel.
      const deltaChip =
        station.delta && kuerzelSichtbar
          ? `<span class="chip chip-akzent" title="${esc(t('delta_hinweis', { herkunft: label('transfer_herkunft', station.delta.ersetzt_bei_herkunft) }))}">${esc(station.delta.ersetzt_bei_herkunft)}</span>`
          : '';
      const skipKnopf =
        mitSkip && station.skipKandidat
          ? `<button class="knopf knopf-leise station-skip" data-skip="${esc(station.baustein.id)}">${esc(t('kann_ich_schon'))}</button>`
          : '';
      return `
        <li class="station ${station.status.absolviert ? 'station-absolviert' : ''}">
          <a class="station-link" href="#/baustein/${esc(station.baustein.id)}?kontext=${encodeURIComponent(kontext)}">
            <span class="station-nummer" aria-hidden="true">${i + 1}</span>
            <span class="station-mitte">
              <span class="station-titel">${esc(label('baustein', station.baustein.id))} ${deltaChip}</span>
              ${mitStufe ? `<span class="station-stufe leise">${esc(label('kompetenzstufe', station.baustein.kompetenzstufe[0]))}</span>` : ''}
              ${hinweisZeilen(station)}
            </span>
            ${statusPunktHtml(station)}
          </a>
          ${skipKnopf}
        </li>`;
    })
    .join('');
  return `<ol class="stationsliste">${eintraege}</ol>`;
}

function bindeSkip(el, daten, kontext, stationen) {
  for (const knopf of el.querySelectorAll('[data-skip]')) {
    knopf.addEventListener('click', () => {
      const station = stationen.find((s) => s.baustein.id === knopf.dataset.skip);
      if (!station) return;
      const { meilenstein } = markiereAbsolviert(daten, kontext, station.baustein);
      if (meilenstein) zeigeMeilenstein(meilenstein);
      else neuRendern();
    });
  }
}

export function renderKompetenzpfad(el, daten, stufe) {
  // Unbekannte Stufe aus der Adresse: Die View fängt sie selbst ab (es gibt keine
  // Not-Found-Route) — sonst stünde der rohe Slug als Stufen-Chip im Hero.
  if (stufe && !(daten.vokabulare.kompetenzstufe || []).includes(stufe)) {
    el.innerHTML = nichtGefundenHtml('#/pfad/kompetenz', t('pfad_kompetenz'));
    return;
  }
  const pfad = kompetenzpfad(daten, stufe || undefined);
  const kontext = stufe ? `kompetenz:${stufe}` : 'kompetenz';
  if (!pfad.stufe) {
    // Ohne Stufe keine Sequenz (Spez. 7.1) — der Zugriff auf die Inhalte
    // bleibt über Themen-/Individualpfad trotzdem frei.
    el.innerHTML = `
      ${landingHeroHtml('fa-chart-line', t('pfad_kompetenz'), '', 'pf-blau')}
      <div class="karte">
        <p class="leise">${esc(t('stufe_fehlt'))}</p>
        <div class="knopf-zeile" style="justify-content:flex-start">
          <a class="knopf knopf-primaer" href="#/onboarding">${esc(t('stufe_waehlen'))}</a>
          <a class="knopf knopf-leise" href="#/pfad/themen">${esc(t('kapitel_entdecken'))} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
        </div>
      </div>`;
    return;
  }
  const inhalt =
    pfad.stationen.length === 0
      ? leerHtml(t('leer_stufe'), 'fa-compass', entdeckenAktion())
      : `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${pfadListeHtml(pfad, kontext, { mitSkip: Boolean(pfad.herkunft) })}`;
  el.innerHTML = `
    ${landingHeroHtml('fa-chart-line', t('pfad_kompetenz'), t('pfad_kompetenz_text'), 'pf-blau', `kompetenz-${pfad.stufe}`, label('kompetenzstufe', pfad.stufe))}
    ${inhalt}`;
  bindeSkip(el, daten, kontext, pfad.stationen);
}

// Welche Kapitel auf- oder zugeklappt wurden: Wer aus einem Baustein zurückkommt,
// findet die Seite so vor, wie er sie verlassen hat. Gemerkt wird nur, was jemand
// selbst geklickt hat, sonst bliebe ein fertiges Kapitel für immer das offene.
const offeneKapitel = new Map();

document.addEventListener('click', (e) => {
  const kapitel = e.target.closest?.('details[data-kapitel] > summary')?.parentElement;
  if (kapitel) offeneKapitel.set(kapitel.dataset.kapitel, !kapitel.open);
  const alle = e.target.closest?.('[data-kapitel-alle]');
  if (!alle) return;
  const liste = [...alle.closest('.kapitel-liste').querySelectorAll('details[data-kapitel]')];
  const auf = liste.some((d) => !d.open);
  for (const d of liste) {
    d.open = auf;
    offeneKapitel.set(d.dataset.kapitel, auf);
  }
  alle.textContent = t(auf ? 'kapitel_alle_zu' : 'kapitel_alle_auf');
});

function kapitelTitel(k) {
  if (k.titel) return k.titel;
  if (k.domaene === 'zusammenspiel') return t('kapitel_zusammenspiel');
  if (k.domaene) return label('domaene', k.domaene);
  if (k.besetzung) return k.besetzung.map((d) => label('domaene', d)).join(' & ') || t('kapitel_ab_drei');
  return t('kapitel_weitere');
}

// Ein Pfad als aufklappbare Kapitel oder, wenn er kurz ist, als schlichte Liste.
// Offen ist am Anfang nur das erste Kapitel, in dem noch etwas zu tun ist.
// `merke` trennt Listen mit demselben Kontext (die Reiter eines Instruments).
function pfadListeHtml({ stationen, kapitel }, kontext, { mitSkip = false, merke = kontext } = {}) {
  if (!kapitel) return stationslisteHtml(stationen, kontext, { mitSkip });
  const aktuell = Math.max(0, kapitel.findIndex((k) => k.stationen.some((s) => !s.status.absolviert)));
  const h = kapitel[0].stufe ? 'h3' : 'h2';
  const offenIn = (i) => offeneKapitel.get(`${merke}:${i}`) ?? i === aktuell;
  const eintraege = kapitel
    .map((k, i) => {
      const fertig = k.stationen.filter((s) => s.status.absolviert).length;
      const stufenKopf = k.stufe && k.stufe !== kapitel[i - 1]?.stufe
        ? `<h2 class="kapitel-stufe"><span class="chip chip-stufe chip-stufe-${esc(k.stufe)}">${esc(label('kompetenzstufe', k.stufe))}</span></h2>`
        : '';
      const optionen = { mitSkip, mitStufe: !k.stufe };
      const inhalt = k.teile
        ? k.teile.map((teil) => `<h4 class="kapitel-teil">${esc(kapitelTitel(teil))}</h4>${stationslisteHtml(teil.stationen, kontext, optionen)}`).join('')
        : stationslisteHtml(k.stationen, kontext, optionen);
      return `${stufenKopf}
      <details class="karte klapp-abschnitt kapitel" data-kapitel="${esc(`${merke}:${i}`)}" ${offenIn(i) ? 'open' : ''}>
        <summary>
          <span class="kapitel-kopf">
            <${h}>${esc(kapitelTitel(k))}</${h}>
            <span class="leise">${esc(t('kapitel_stand', { fertig, gesamt: k.stationen.length }))}</span>
            ${k.text ? `<span class="kapitel-text">${esc(k.text)}</span>` : ''}
          </span>
        </summary>
        ${inhalt}
      </details>`;
    })
    .join('');
  const alleOffen = kapitel.every((_, i) => offenIn(i));
  return `<div class="kapitel-liste">
      <p class="kapitel-alle"><button type="button" class="knopf knopf-leise" data-kapitel-alle>${esc(t(alleOffen ? 'kapitel_alle_zu' : 'kapitel_alle_auf'))}</button></p>
      ${eintraege}
    </div>`;
}

// Einstieg über das Ohr: das Werkzeug steht vor der Lektüre.
function toeneKarteHtml() {
  return `
    <a class="wz-prominent-karte kapitel-einstieg" href="#/werkzeug/toene">
      <span class="wz-prominent-icon" aria-hidden="true"><i class="fa-solid fa-music"></i></span>
      <span class="wz-prominent-text">
        <span class="wz-prominent-titel">${esc(t('theorie_einstieg_titel'))}</span>
        <span class="wz-prominent-kurz leise">${esc(t('theorie_einstieg_text'))}</span>
      </span>
      <span class="wz-prominent-pfeil" aria-hidden="true"><i class="fa-solid fa-arrow-right"></i></span>
    </a>`;
}

export function renderThemen(el, daten, domaene) {
  if (!domaene) {
    // Nur belegte Domänen zeigen (wie die Startseiten-Chips). Eine reine
    // Trainer-Domäne (Trainingsgestaltung) hat für Nicht-Trainer 0 Bausteine und
    // erschiene sonst als leere „0-Bausteine"-Karte — die wird ausgeblendet.
    const zeilen = themenDomaenen(daten)
      .filter((eintrag) => eintrag.anzahl > 0)
      .map((eintrag) => {
        const beschriftung = `<h3>${esc(label('domaene', eintrag.domaene))}</h3><p class="leise">${esc(t('n_bausteine', { n: eintrag.anzahl }))}</p>`;
        return `<a class="karte karte-link" href="#/pfad/themen/${esc(eintrag.domaene)}">${beschriftung}</a>`;
      })
      .join('');
    el.innerHTML = `${landingHeroHtml('fa-layer-group', t('pfad_themen'), t('pfad_themen_text'), 'pf-teal')}${zeilen}`;
    return;
  }
  // Unbekannte Domäne: Nicht-gefunden statt einer erfundenen Seite mit dem rohen
  // Slug als Überschrift. Geprüft wird gegen das Vokabular, nicht gegen die
  // Trefferzahl — eine gültige, aber (für Nicht-Trainer) leere Domäne bleibt eine
  // echte Seite mit Leer-Zustand.
  if (!(daten.vokabulare.domaene || []).includes(domaene)) {
    el.innerHTML = nichtGefundenHtml('#/pfad/themen', t('pfad_themen'));
    return;
  }
  const pfad = themenpfad(daten, domaene);
  const inhalt =
    pfad.stationen.length === 0
      ? leerHtml(t('leer_domaene'), 'fa-compass', entdeckenAktion())
      : `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${pfadListeHtml(pfad, `themen:${domaene}`)}`;
  el.innerHTML = `
    ${landingHeroHtml('fa-layer-group', label('domaene', domaene), t('vorgeschlagene_reihenfolge'), 'pf-teal', `themen-${domaene}`)}
    ${domaene === 'theorie' ? toeneKarteHtml() : ''}
    ${inhalt}`;
}

// Genre-Achse (Stil): Hub über alle belegten Genres, dann je Genre eine
// inszenierte Seite — cooler Einstieg, musikwissenschaftliche Einordnung,
// Verwandtschaft (aus data/genres.json) plus alle Bausteine quer über
// Instrumente und Stufen. Reine Perspektive über den Pool.

// Erster Satz der Kurzbeschreibung — kompakter Anreißer für die Hub-Karten.
function ersterSatz(text) {
  const m = /^(.*?[.!?])(\s|$)/.exec(text || '');
  return m ? m[1] : (text || '');
}

export function renderStil(el, daten, stil) {
  if (!stil) {
    const zeilen = stile(daten)
      .map((e) => {
        const anreiss = ersterSatz(genreKurz(daten, e.stil));
        return `<a class="karte karte-link genre-karte" href="#/pfad/stil/${esc(e.stil)}">
            <h3>${esc(label('stil', e.stil))} <span class="chip">${esc(t('n_bausteine', { n: e.anzahl }))}</span></h3>
            ${anreiss ? `<p class="leise genre-karte-kurz">${esc(anreiss)}</p>` : ''}
          </a>`;
      })
      .join('');
    // Inszenierter Hero wie die übrigen Landing-Hubs (Motiv-Backdrop + Reinbox),
    // statt des früheren flachen Kastens — konsistent zu Lernen/Üben/Songwriting.
    const hero = landingHeroHtml('fa-fire', t('pfad_stil'), t('pfad_stil_text'), 'pf-magenta', 'genres');
    // Unten featured: Beispielsongs + Gefühlslandkarte — bewusst in einem anderen
    // Stil als die Genre-Karten (breite Feature-Kacheln mit Icon).
    const featured = `
      <h2 class="abschnitt-titel genre-featured-titel">${esc(t('genre_featured_titel'))}</h2>
      <div class="genre-featured">
        <a class="genre-featured-karte" href="#/songs">
          <span class="genre-featured-icon"><i class="fa-solid fa-play" aria-hidden="true"></i></span>
          <span class="genre-featured-text">
            <strong>${esc(t('nav_songs'))}</strong>
            <span class="leise">${esc(t('genre_featured_songs'))}</span>
          </span>
          <i class="fa-solid fa-arrow-right genre-featured-pfeil" aria-hidden="true"></i>
        </a>
        <a class="genre-featured-karte" href="#/werkzeug/landkarte">
          <span class="genre-featured-icon"><i class="fa-solid fa-compass" aria-hidden="true"></i></span>
          <span class="genre-featured-text">
            <strong>${esc(t('wz_landkarte_titel'))}</strong>
            <span class="leise">${esc(t('genre_featured_landkarte'))}</span>
          </span>
          <i class="fa-solid fa-arrow-right genre-featured-pfeil" aria-hidden="true"></i>
        </a>
      </div>`;
    el.innerHTML = `${hero}${zeilen ? `<div class="genre-gitter">${zeilen}</div>${featured}` : leerHtml(t('leer_domaene'), 'fa-compass', entdeckenAktion())}`;
    return;
  }
  // Unbekanntes Genre: dasselbe wie oben — kein Fantasie-Genre aus dem Slug bauen.
  if (!(daten.vokabulare.stil || []).includes(stil)) {
    el.innerHTML = nichtGefundenHtml('#/pfad/stil', t('pfad_stil'));
    return;
  }
  const pfad = stilpfad(daten, stil);
  const liste =
    pfad.stationen.length === 0
      ? leerHtml(t('leer_domaene'), 'fa-compass', entdeckenAktion())
      : `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${pfadListeHtml(pfad, `stil:${stil}`)}`;
  const inszenierung = genreInszenierungHtml(daten, stil);
  const kurz = genreKurz(daten, stil);
  // Großer Landing-Hero mit genre-eigenem Motiv-Backdrop (+ „Reinbox"-Effekt via
  // CSS). Der Inhalt darunter wird in Abschnitten gerendert, die beim Hereinscrollen
  // ein-/ausblenden (.reveal — der Beobachter in app.js schaltet .sichtbar/.raus).
  // Alles in einer .genre-landing-Hülle: so bekommt nur die Hülle den globalen
  // Einstiegs-Stagger, die inneren .reveal-Blöcke bleiben dem Scroll-Effekt überlassen.
  el.innerHTML = `
    <div class="genre-landing">
      <section class="marke-hero genre-landing-hero pf-magenta">
        ${bildEbene('genre:' + stil)}
        ${genreMotivSvg(stil)}
        <div class="genre-landing-scrim" aria-hidden="true"></div>
        <div class="genre-landing-inhalt">
          <p class="genre-landing-augenbraue"><span class="genre-landing-augenbraue-marke">${esc(t('genre_augenbraue'))} · ${esc(t('n_bausteine', { n: pfad.stationen.length }))}</span></p>
          <h1>${esc(label('stil', stil))}</h1>
          ${kurz ? `<p class="genre-landing-kurz">${esc(kurz)}</p>` : ''}
        </div>
      </section>
      ${inszenierung ? `<div class="reveal">${inszenierung}</div>` : ''}
      <h2 class="abschnitt-titel genre-bausteine-titel reveal">${esc(t('genre_bausteine_titel'))}</h2>
      <div class="reveal">${liste}</div>
    </div>`;
}

// Instrument-Landing: ein Zuhause je Instrument. Ohne Instrument der Picker (vier
// Kacheln), mit Instrument die gebündelte Seite: Technik nach Stufe, Ausrüstung,
// eingebetteter Könnens-Check und passende Werkzeuge. Ziel des mobilen „Lernen".
const INSTR_WERKZEUGE = {
  gitarre: ['stimmgeraet', 'griffbrett', 'toene', 'metronom', 'pedalboard', 'verstaerker', 'ampbox', 'loops', 'noten', 'zeitlupe', 'recorder'],
  bass: ['stimmgeraet', 'griffbrett', 'toene', 'metronom', 'pedalboard', 'ampbox', 'loops', 'noten', 'zeitlupe', 'recorder'],
  schlagzeug: ['metronom', 'loops', 'noten', 'zeitlupe', 'struktur', 'recorder', 'mehrspur'],
  gesang: ['stimmgeraet', 'toene', 'recorder', 'zeitlupe', 'metronom', 'loops', 'struktur'],
};
// Instrument -> Schema des Gear-Explorers (js/ansichten/werkzeug-explorer.js).
const EXPLORER_ANSICHT = {
  gitarre: 'gitarre_bass', bass: 'gitarre_bass', schlagzeug: 'schlagzeug', gesang: 'gesang',
};
const WZ_ICON = {
  explorer: 'fa-magnifying-glass', metronom: 'fa-stopwatch', loops: 'fa-drum',
  stimmgeraet: 'fa-wave-square', pedalboard: 'fa-layer-group', ampbox: 'fa-volume-high',
  struktur: 'fa-list-check', recorder: 'fa-microphone', mehrspur: 'fa-sliders',
  griffbrett: 'fa-guitar', noten: 'fa-music', zeitlupe: 'fa-hourglass-start',
  verstaerker: 'fa-volume-high', toene: 'fa-music',
};
// Instrumente mit gestimmten Saiten bekommen zusätzlich den Reiter „Stimmung".
const INSTR_STIMMUNG = ['gitarre', 'bass'];
// Aktiver In-Page-Reiter (überlebt ein Neu-Rendern; wird zurückgesetzt, wenn er
// im aktuellen Instrument nicht existiert).
let instrAktiverReiter = 'praxis';

// Reiter-Definition je Instrument (Reihenfolge = Anzeige).
function instrumentReiter(domaene) {
  const reiter = [
    { id: 'theorie', titel: t('instrument_theorie'), icon: 'fa-book-open' },
    { id: 'praxis', titel: t('instrument_praxis'), icon: 'fa-list-check' },
    { id: 'tools', titel: t('nav_werkzeuge'), icon: 'fa-toolbox' },
    { id: 'pruefung', titel: t('nav_koennenscheck'), icon: 'fa-flag-checkered' },
    { id: 'geraete', titel: t('wz_explorer_titel'), icon: 'fa-volume-high' },
  ];
  if (INSTR_STIMMUNG.includes(domaene)) reiter.push({ id: 'stimmung', titel: t('instrument_stimmung'), icon: 'fa-wave-square' });
  if (domaene === 'schlagzeug') reiter.push({ id: 'patterns', titel: t('nav_patterns'), icon: 'fa-repeat' });
  return reiter;
}

// Inhalt eines Reiters (reines HTML; der Könnens-Check wird nach dem Einsetzen
// separat verdrahtet).
function instrumentReiterInhalt(daten, domaene, pfad, id) {
  const kontext = `instrument:${domaene}`;
  const liste = (korb) => (korb.stationen.length
    ? pfadListeHtml(korb, kontext, { merke: `${kontext}:${id}` })
    : `<p class="leise">${esc(t('instrument_leer_abschnitt'))}</p>`);
  if (id === 'theorie') return `${toeneKarteHtml()}${balkenHtml(projektion(pfad.theorie.stationen.map((s) => s.baustein)))}${liste(pfad.theorie)}`;
  if (id === 'praxis') return `${balkenHtml(projektion(pfad.praxis.stationen.map((s) => s.baustein)))}${liste(pfad.praxis)}`;
  if (id === 'tools') {
    const chips = (INSTR_WERKZEUGE[domaene] || [])
      .map((wid) => `<a class="chip chip-akzent instr-wz-chip" href="#/werkzeug/${esc(wid)}"><i class="fa-solid ${WZ_ICON[wid] || 'fa-toolbox'}" aria-hidden="true"></i> ${esc(t('wz_' + wid + '_titel'))}</a>`)
      .join(' ');
    return `<p class="leise">${esc(t('instrument_tools_text'))}</p><p class="chip-zeile">${chips}</p>`;
  }
  if (id === 'pruefung') return `<p class="leise">${esc(t('instrument_kc_intro', { instrument: label('domaene', domaene) }))}</p><div class="instr-kc"></div>`;
  if (id === 'geraete') {
    // Der Explorer hat vier Schemata — der Reiter muss auf das des eigenen
    // Instruments zeigen. Vorher stand hier fest `gitarre_bass`, also landeten
    // auch Schlagzeug und Gesang beim Gitarren-Schema.
    const ansicht = EXPLORER_ANSICHT[domaene] || 'gitarre_bass';
    const explorer = `<a class="chip chip-akzent instr-wz-chip" href="#/werkzeug/explorer?ansicht=${esc(ansicht)}"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> ${esc(t('wz_explorer_titel'))}</a>`;
    const gear = pfad.ausruestung.stationen.length ? liste(pfad.ausruestung) : `<p class="leise">${esc(t('instrument_keine_ausruestung'))}</p>`;
    return `<p class="chip-zeile">${explorer}</p>${gear}`;
  }
  if (id === 'stimmung') {
    return `<p class="leise">${esc(t('instrument_stimmung_text'))}</p>
      <p class="chip-zeile">
        <a class="chip chip-akzent instr-wz-chip" href="#/stimmungen"><i class="fa-solid fa-wave-square" aria-hidden="true"></i> ${esc(t('nav_stimmungen'))}</a>
        <a class="chip chip-akzent instr-wz-chip" href="#/werkzeug/stimmgeraet"><i class="fa-solid fa-wave-square" aria-hidden="true"></i> ${esc(t('wz_stimmgeraet_titel'))}</a>
      </p>`;
  }
  if (id === 'patterns') {
    return `<p class="leise">${esc(t('instrument_patterns_text'))}</p>
      <p class="chip-zeile">
        <a class="chip chip-akzent instr-wz-chip" href="#/patterns"><i class="fa-solid fa-repeat" aria-hidden="true"></i> ${esc(t('nav_patterns'))}</a>
        <a class="chip chip-akzent instr-wz-chip" href="#/werkzeug/metronom"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> ${esc(t('wz_metronom_titel'))}</a>
      </p>`;
  }
  return '';
}

export function renderInstrument(el, daten, domaene) {
  if (!domaene || !INSTRUMENTE.includes(domaene)) {
    // Dieselben vier Instrumente stehen auf der Startseite als Bild-Kacheln —
    // hier flache Karten zu zeigen, waere ein Bruch. Gleiche Kachel, gleiche
    // Hues, gleicher Bild-/Motiv-Schluessel: Wer von der Startseite kommt,
    // erkennt seine Kachel wieder.
    const cta = `<span class="pfad-cta">${esc(t('instrument_oeffnen'))} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>`;
    const karten = instrumentUebersicht(daten)
      .map(({ domaene: d, anzahl }) => bildKachelHtml({
        href: `#/instrument/${esc(d)}`,
        hue: domaeneHue(d),
        schluessel: `instrument:${d}`,
        iconHtml: domaeneIcon(d),
        augenbraue: t('kicker_instrument'),
        titel: esc(label('domaene', d)),
        text: esc(t('n_bausteine', { n: anzahl })),
        cta,
      }))
      .join('');
    el.innerHTML = `
      ${landingHeroHtml('fa-bolt', t('instrument_picker_titel'), t('instrument_picker_text'), 'pf-blau')}
      <div class="bild-gitter instr-picker">${karten}</div>`;
    return;
  }

  const pfad = instrumentpfad(daten, domaene);
  const reiter = instrumentReiter(domaene);
  if (!reiter.some((r) => r.id === instrAktiverReiter)) instrAktiverReiter = reiter[0].id;

  // Vollstaendiges Reiter-Muster: role=tab allein reicht nicht. Ohne
  // aria-controls/aria-labelledby weiss die Hilfstechnik nicht, welcher Bereich
  // zum Reiter gehoert, und ohne wanderndes tabindex (nur der aktive Reiter ist
  // tabbar, die uebrigen erreicht man mit den Pfeiltasten) verhaelt sich die
  // Leiste anders, als ihre eigene Rolle ankuendigt.
  const reiterBar = `<div class="instr-reiter" role="tablist" aria-label="${esc(t('instrument_untertitel'))}">${reiter
    .map((r) => `<button type="button" class="chip chip-waehlbar instr-reiter-knopf ${r.id === instrAktiverReiter ? 'chip-akzent' : ''}" role="tab" id="tab-${esc(r.id)}" aria-controls="instr-panel" aria-selected="${r.id === instrAktiverReiter}" tabindex="${r.id === instrAktiverReiter ? '0' : '-1'}" data-reiter="${esc(r.id)}"><i class="fa-solid ${r.icon}" aria-hidden="true"></i> ${esc(r.titel)}</button>`)
    .join('')}</div>`;

  el.innerHTML = `
    ${landingHeroHtml(null, label('domaene', domaene), t('instrument_untertitel'), domaeneHue(domaene), `instrument-${domaene}`, '', domaeneIcon(domaene))}
    ${reiterBar}
    <div class="instr-tab-inhalt" role="tabpanel" id="instr-panel" tabindex="-1" aria-labelledby="tab-${esc(instrAktiverReiter)}">${instrumentReiterInhalt(daten, domaene, pfad, instrAktiverReiter)}</div>
    <p class="knopf-zeile instr-fuss">
      <a class="knopf knopf-sekundaer" href="#/instrument"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('instrument_alle'))}</a>
      <a class="knopf knopf-sekundaer" href="#/training"><i class="fa-solid fa-list-check" aria-hidden="true"></i> ${esc(t('nav_training'))}</a>
    </p>`;

  const inhalt = el.querySelector('.instr-tab-inhalt');
  const kcVerdrahten = () => {
    const kc = inhalt.querySelector('.instr-kc');
    if (kc) zeichneKoennenscheck(kc, daten, { mitHero: false });
  };
  kcVerdrahten();

  const knoepfe = [...el.querySelectorAll('[data-reiter]')];
  const waehle = (id) => {
    instrAktiverReiter = id;
    for (const k of knoepfe) {
      const an = k.dataset.reiter === instrAktiverReiter;
      k.classList.toggle('chip-akzent', an);
      k.setAttribute('aria-selected', String(an));
      k.tabIndex = an ? 0 : -1;
    }
    inhalt.setAttribute('aria-labelledby', 'tab-' + instrAktiverReiter);
    inhalt.innerHTML = instrumentReiterInhalt(daten, domaene, pfad, instrAktiverReiter);
    kcVerdrahten();
  };
  for (const knopf of knoepfe) {
    knopf.addEventListener('click', () => waehle(knopf.dataset.reiter));
  }
  // Pfeiltasten/Pos1/Ende innerhalb der Leiste — das erwartet jeder, der eine
  // role="tablist" vorgelesen bekommt.
  el.querySelector('.instr-reiter')?.addEventListener('keydown', (e) => {
    const i = knoepfe.findIndex((k) => k === document.activeElement);
    if (i === -1) return;
    let ziel = null;
    if (e.key === 'ArrowRight') ziel = knoepfe[(i + 1) % knoepfe.length];
    else if (e.key === 'ArrowLeft') ziel = knoepfe[(i - 1 + knoepfe.length) % knoepfe.length];
    else if (e.key === 'Home') ziel = knoepfe[0];
    else if (e.key === 'End') ziel = knoepfe[knoepfe.length - 1];
    if (!ziel) return;
    e.preventDefault();
    waehle(ziel.dataset.reiter);
    ziel.focus();
  });
}

// Band-Landing: Querschnittsthemen, die mehrere Instrumente zugleich betreffen
// (Ensemble, Proberaum, Songwriting, Auftritt). Ziel der Band-Kachel der Startseite.
export function renderBand(el, daten) {
  const pfad = bandpfad(daten);
  const liste = pfad.stationen.length
    ? `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${pfadListeHtml(pfad, 'band')}`
    : leerHtml(t('leer_domaene'), 'fa-users', entdeckenAktion());
  el.innerHTML = `
    ${landingHeroHtml('fa-users', t('band_titel'), t('band_untertitel'), 'pf-schiefer')}
    <p class="leise">${esc(t('band_intro'))}</p>
    ${liste}`;
}

// Kontext-Achse (Querschnitt): Hub über die Spielsituationen (Proberaum, Bühne,
// Aufnahme, Solo) plus die vollständige Reihe. Einzelne Situationswerte sind
// eigene Ansichten. Quer zu Stufe und Instrument.
export function renderUmgebung(el, daten, achse, wert) {
  // Unbekannter Wert: wie bei Themen und Stil kein Fantasie-Kontext aus dem
  // Slug. Vorher zeigte #/pfad/witterung/quatsch „quatsch" als Überschrift
  // (label() fällt auf den rohen Schlüssel zurück) plus Leer-Zustand — das sah
  // aus wie eine echte Rubrik, deren Inhalt nur noch fehlt.
  if (achse && wert && !(daten.vokabulare[achse] || []).includes(wert)) {
    el.innerHTML = nichtGefundenHtml('#/pfad/umgebung', t('pfad_umgebung'));
    return;
  }
  if (achse && wert) {
    const pfad = umgebungspfad(daten, achse, wert);
    const inhalt =
      pfad.stationen.length === 0
        ? leerHtml(t('leer_domaene'), 'fa-compass', entdeckenAktion())
        : `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${stationslisteHtml(pfad.stationen, `${achse}:${wert}`)}`;
    el.innerHTML = `
      <h1>${esc(t('pfad_umgebung'))} <span class="chip">${esc(label(achse, wert))}</span></h1>
      <p class="leise">${esc(t('vorgeschlagene_reihenfolge'))}</p>
      ${inhalt}`;
    return;
  }
  const achsenKarten = (eintraege, achsenName) =>
    eintraege
      .map((e) => {
        const w = e[achsenName];
        return `<a class="karte karte-link" href="#/pfad/${achsenName}/${esc(w)}"><h3>${esc(label(achsenName, w))}</h3><p class="leise">${esc(t('n_bausteine', { n: e.anzahl }))}</p></a>`;
      })
      .join('');
  const alle = umgebungspfad(daten);
  const liste =
    alle.stationen.length === 0
      ? leerHtml(t('leer_domaene'), 'fa-compass', entdeckenAktion())
      : `${balkenHtml(projektion(alle.stationen.map((s) => s.baustein)))}${stationslisteHtml(alle.stationen, 'umgebung')}`;
  // Facetten-Sektion nur zeigen, wenn tatsächlich Situationswerte belegt sind.
  const witt = witterungen(daten);
  const facettenSektion = (titel, eintraege, achsenName) =>
    eintraege.length ? `<h2>${esc(t(titel))}</h2>${achsenKarten(eintraege, achsenName)}` : '';
  el.innerHTML = `
    ${landingHeroHtml('fa-people-group', t('pfad_umgebung'), t('pfad_umgebung_text'), 'pf-sky', 'kontext')}
    ${facettenSektion('umgebung_wetter', witt, 'witterung')}
    <h2>${esc(t('umgebung_alle'))}</h2>
    ${liste}
    <h2 class="abschnitt-titel">${esc(t('kontext_mehr_titel'))}</h2>
    <a class="karte karte-link geraete-eintrag" href="#/pfad/themen/kontext">
      <span class="geraete-eintrag-icon"><i class="fa-solid fa-people-group" aria-hidden="true"></i></span>
      <span class="geraete-eintrag-text">${esc(t('nav_kontext'))}</span>
      <i class="fa-solid fa-arrow-right geraete-eintrag-pfeil" aria-hidden="true"></i>
    </a>
    <a class="karte karte-link geraete-eintrag" href="#/glossar">
      <span class="geraete-eintrag-text">${esc(t('glossar_titel'))}</span>
      <i class="fa-solid fa-arrow-right geraete-eintrag-pfeil" aria-hidden="true"></i>
    </a>`;
}

export function renderIndividual(el, daten) {
  const pfad = individualpfad(daten);
  if (!pfad.ziel) {
    el.innerHTML = `
      ${landingHeroHtml('fa-bullseye', t('pfad_individual'), t('ziel_hinweis'), 'pf-violett')}
      <form id="zielform">${zielwahlHtml(daten, null, { mitVermittlungszielen: diagnose().trainer })}</form>
      <div class="knopf-zeile"><button class="knopf knopf-primaer" id="ziel-uebernehmen">${esc(t('uebernehmen'))}</button></div>`;
    el.querySelector('#zielform').addEventListener('submit', (ereignis) => ereignis.preventDefault());
    el.querySelector('#ziel-uebernehmen').addEventListener('click', () => {
      const ziele = gewaehlteZiele(el);
      // Ohne Auswahl tat der Knopf bisher stumm gar nichts — nicht von einem
      // kaputten Knopf zu unterscheiden. Jetzt sagt er, was fehlt.
      if (!ziele) {
        sage(t('ziel_keins_gewaehlt'));
        window.alert(t('ziel_keins_gewaehlt'));
        return;
      }
      setzeDiagnose({ ziel: ziele });
      neuRendern();
    });
    return;
  }

  const zielChips = zielLabels(pfad.ziel)
    .map((beschriftung) => `<span class="chip chip-akzent">${esc(beschriftung)}</span>`)
    .join(' ');
  const inhalt =
    pfad.stationen.length === 0
      ? leerHtml(t('leer_ziel'), 'fa-bullseye', entdeckenAktion())
      : `${balkenHtml(projektion(pfad.stationen.map((s) => s.baustein)))}${pfadListeHtml(pfad, 'individual')}`;
  el.innerHTML = `
    ${landingHeroHtml('fa-bullseye', t('pfad_individual'), '', 'pf-violett')}
    <p class="chip-zeile">${esc(t('ziel_aktuell'))}: ${zielChips}</p>
    ${inhalt}
    <details class="karte">
      <summary>${esc(t('ziel_aendern'))}</summary>
      <form id="zielform">${zielwahlHtml(daten, pfad.ziel, { mitVermittlungszielen: diagnose().trainer })}</form>
      <div class="knopf-zeile">
        <button class="knopf knopf-leise" id="ziel-entfernen">${esc(t('ziel_entfernen'))}</button>
        <button class="knopf knopf-primaer" id="ziel-uebernehmen">${esc(t('uebernehmen'))}</button>
      </div>
    </details>`;
  el.querySelector('#zielform').addEventListener('submit', (ereignis) => ereignis.preventDefault());
  el.querySelector('#ziel-uebernehmen').addEventListener('click', () => {
    const ziele = gewaehlteZiele(el);
    if (!ziele) {
      sage(t('ziel_keins_gewaehlt'));
      window.alert(t('ziel_keins_gewaehlt'));
      return;
    }
    setzeDiagnose({ ziel: ziele });
    neuRendern();
  });
  el.querySelector('#ziel-entfernen').addEventListener('click', () => {
    setzeDiagnose({ ziel: null });
    neuRendern();
  });
}
