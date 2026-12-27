// Werkzeug: Töne & Akkorde. Ein kurzer Kurs zum Hören und Anfassen in sechs Schritten:
// Ton → Abstand → Tonleiter → Akkord → Tonart → Hörtest. Alle Schritte zeigen dieselbe
// Saite mit zwölf Bünden, damit „ein Bund = ein Halbton“ von vorn bis hinten trägt.
//
// Gerechnet wird in js/tonlehre.js und js/griffbrett.js (beide DOM-frei), die Skalen,
// Akkorde und Intervalle kommen aus data/tunings.json.
//
// Verzerrte Zusammenklänge laufen durch EINE Kennlinie (js/audio/zerre.js). Einzeln
// verzerrte Proben übereinanderzulegen klänge sauber, der Matsch entsteht erst, wenn
// alle Töne zusammen übersteuern, und genau den soll man hier hören.
//
// Vorbelegung: ?schritt=akkord&akkord=moll&grundton=E, ebenso intervall=, skala=, test=.
// Einstellungen und Punktestand sind flüchtiger Modul-State.

import { label, t, text } from '../i18n.js';
import { esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeAusgang, holeKontext, istBereit } from '../audio/kontext.js';
import { baueBegrenzer } from '../audio/gitarren-clips.js';
import { baueBox } from '../audio/box.js';
import { baueKette } from '../audio/zerre.js';
import { saite } from '../audio/stimmen.js';
import { landingHeroHtml } from '../genre-inszenierung.js';
import { benenne, frequenzVonMidi, GRUNDTOENE, stufenVon, tonklasse } from '../griffbrett.js';
import {
  VERHAELTNISSE, akkordeDerTonart, erkenneAkkord, naechsteAufgabe, schritte, stufenzahl, wellenPfad,
} from '../tonlehre.js';

const SCHRITTE = ['ton', 'abstand', 'tonleiter', 'akkord', 'tonart', 'hoertest'];
// Auswahl für den Kurs; alle Leitern zeigt das Griffbrett.
const LEITERN = ['dur', 'moll_natuerlich', 'phrygisch', 'dorisch', 'harmonisch_moll', 'moll_pentatonik'];
const TONARTEN = ['moll_natuerlich', 'phrygisch', 'dur'];
// Akkordfolgen als Stufen (0 = erste). Die Beschriftung rechnet sich aus der Tonart.
const FOLGEN = {
  moll_natuerlich: [[0, 6, 5, 6], [0, 5, 2, 6], [0, 3, 5, 4]],
  phrygisch: [[0, 1, 0, 1], [0, 1, 2, 1], [0, 5, 1, 0]],
  dur: [[0, 4, 5, 3], [0, 3, 4, 0], [5, 3, 0, 4]],
};
const FOLGE_MAX = 8;
const TESTS = {
  abstand_leicht: { art: 'intervall', ids: ['kleine_sekunde', 'quinte', 'oktave'] },
  abstand_mittel: { art: 'intervall', ids: ['kleine_sekunde', 'kleine_terz', 'grosse_terz', 'tritonus', 'quinte', 'oktave'] },
  abstand_alle: { art: 'intervall', ids: null },
  akkord_leicht: { art: 'akkord', ids: ['dur', 'moll'] },
  akkord_mittel: { art: 'akkord', ids: ['powerchord', 'dur', 'moll', 'vermindert', 'sus4'] },
};
const ZERRE = 'kl_highgain_kaskade';
const BOX = 'box_412_geschlossen';
// So laut wie der cleane Akkord daneben (gemessen).
const ZERR_PEGEL = 0.15;

const zustand = {
  schritt: 'ton',
  grundton: 4, // E
  bund: 0,
  intervall: 'quinte',
  skala: 'moll_natuerlich',
  akkord: [0, 3, 7],
  tonart: 'moll_natuerlich',
  folge: [0, 6, 5, 6],
  test: 'abstand_leicht',
  aufgabe: null, // { id, grundton, antwort }
  punkte: { richtig: 0, gesamt: 0 },
};

const liste = (daten, art) => daten.tunings?.[{ intervall: 'intervalle', skala: 'skalen', akkord: 'akkorde' }[art]] || [];
const finde = (daten, art, id) => liste(daten, art).find((e) => e.id === id);
const notenText = (name) => name.replace('#', '♯').replace(/b$/, '♭');
const stufenText = (stufe) => stufe.replace(/b/g, '♭').replace('#', '♯');
// Tiefe Lage (ab E2) für Einzeltöne, mittlere (ab C3) für Zusammenklänge: Enge Akkorde
// werden ganz unten auch clean undeutlich.
const tief = (klasse) => 40 + ((klasse + 8) % 12);
const mittel = (klasse) => 48 + klasse;

// --- Klang ------------------------------------------------------------------
let quellen = [];
let marken = [];
let zerrweg = null;
// Zählt Wiedergaben: Wer während des Audio-Starts weitertippt oder die Seite verlässt,
// soll den alten Klang nicht mehr hören.
let wiedergabe = 0;

function stoppe() {
  wiedergabe += 1;
  for (const q of quellen) {
    try { q.stop(); } catch { /* schon beendet */ }
  }
  quellen = [];
  marken.forEach(clearTimeout);
  marken = [];
  document.querySelectorAll('.ton-seite .jetzt').forEach((n) => n.classList.remove('jetzt'));
}

function raeumeAuf() {
  stoppe();
  zerrweg?.trenne();
  zerrweg = null;
}

function holeZerrweg(ctx, daten) {
  if (zerrweg) return zerrweg.eingang;
  const kennlinie = (daten.zerrlabor?.kennlinien || []).find((k) => k.id === ZERRE);
  const bauart = (daten.boxen?.boxen || []).find((b) => b.id === BOX);
  if (!kennlinie || !bauart) return holeAusgang(); // Daten fehlen: lieber clean als stumm
  const kette = baueKette(ctx, kennlinie);
  const box = baueBox(ctx, bauart);
  const begrenzer = baueBegrenzer(ctx);
  const pegel = ctx.createGain();
  pegel.gain.value = ZERR_PEGEL;
  kette.ausgang.connect(box.eingang);
  box.ausgang.connect(pegel);
  pegel.connect(begrenzer.eingang);
  zerrweg = {
    eingang: kette.eingang,
    trenne() {
      kette.eingang.disconnect();
      box.trenne();
      pegel.disconnect();
      begrenzer.trenne();
    },
  };
  return zerrweg.eingang;
}
// Ereignis: { midi, zeit, dauer, pegel?, klang?, gedaempft?, marke? }. `marke` ist ein
// Selektor, der leuchtet, solange der Ton klingt.
async function spiele(el, daten, ereignisse, { verzerrt = false } = {}) {
  stoppe();
  const meine = wiedergabe;
  if (!istBereit()) await aktiviere();
  if (meine !== wiedergabe || !el.isConnected || !istBereit()) return;
  const ctx = holeKontext();
  const ziel = verzerrt ? holeZerrweg(ctx, daten) : holeAusgang();
  const start = ctx.currentTime + 0.04;
  for (const { midi, zeit, dauer, pegel = 0.5, klang = 'clean', gedaempft = false, marke } of ereignisse) {
    quellen.push(...saite(ctx, ziel, start + zeit, { frequenz: frequenzVonMidi(midi), klang, dauer, pegel, gedaempft }));
    if (!marke) continue;
    const schalte = (an, wann) => marken.push(setTimeout(() => el.querySelector(marke)?.classList.toggle('jetzt', an), (0.04 + wann) * 1000));
    schalte(true, zeit);
    schalte(false, zeit + Math.min(dauer, 1.4));
  }
}

const bundMarke = (h) => `[data-bund="${h}"]`;
const zusammen = (grund, halbtoene, ab = 0, dauer = 2) => halbtoene.map((h) => ({
  midi: grund + h, zeit: ab, dauer, pegel: 0.6 / Math.sqrt(halbtoene.length), marke: bundMarke(h),
}));
const nacheinander = (grund, halbtoene, abstand = 0.55) => halbtoene.map((h, i) => ({
  midi: grund + h, zeit: i * abstand, dauer: abstand * 1.2, marke: bundMarke(h),
}));
const erstEinzeln = (grund, halbtoene) => [
  ...nacheinander(grund, halbtoene), ...zusammen(grund, halbtoene, halbtoene.length * 0.55 + 0.1),
];

// --- Bausteine der Oberfläche ---------------------------------------------------
const chip = (name, wert, aktiv, beschriftung) =>
  `<button type="button" class="chip chip-waehlbar${aktiv ? ' chip-akzent' : ''}" data-${name}="${esc(wert)}" aria-pressed="${aktiv}">${esc(beschriftung)}</button>`;
const gruppe = (titel, chips) => `
  <div class="wz-feld" role="group" aria-label="${esc(titel)}">
    <span class="wz-feld-titel" aria-hidden="true">${esc(titel)}</span>
    <p class="chip-zeile">${chips.join(' ')}</p>
  </div>`;
const knopf = (tat, beschriftung, { primaer = false, icon = 'fa-play' } = {}) =>
  `<button type="button" class="knopf${primaer ? ' knopf-primaer' : ''}" data-tat="${tat}"><i class="fa-solid ${icon}" aria-hidden="true"></i> ${esc(beschriftung)}</button>`;
const probier = (schluessel) => `<p class="ton-probier"><strong>${esc(t('toene_probier'))}</strong> ${esc(t(schluessel))}</p>`;
const griffbrettLink = (art, id) => `
  <p><a class="chip" href="#/werkzeug/griffbrett?${art}=${esc(id)}&grundton=${encodeURIComponent(GRUNDTOENE[zustand.grundton][0])}"><i class="fa-solid fa-guitar" aria-hidden="true"></i> ${esc(t('toene_griffbrett'))}</a></p>`;

const grundtonWahl = () => gruppe(t('wz_griffbrett_grundton'),
  GRUNDTOENE.map((namen, i) => chip('grundton', i, i === zustand.grundton, namen.map(notenText).join('/'))));

// Die Saite: leer plus zwölf Bünde. `toene` = Map Halbton → { name, stufe }, der Rest
// steht blass daneben. Ein Tabstopp, Pfeiltasten laufen über die Bünde.
function saiteHtml(toene, beschreibung) {
  const felder = Array.from({ length: 13 }, (_, h) => {
    const ton = toene.get(h);
    const name = notenText(ton?.name || GRUNDTOENE[(zustand.grundton + h) % 12][0]);
    const stufe = ton?.stufe ? stufenText(ton.stufe) : '';
    const aria = t(h === 0 ? 'toene_bund_leer_aria' : 'toene_bund_aria', { bund: h, ton: name });
    return `<button type="button" class="ton-bund${ton ? ' an' : ''}${h % 12 === 0 && ton ? ' grundton' : ''}" data-bund="${h}"
      tabindex="${h === 0 ? 0 : -1}" aria-pressed="${!!ton}" aria-label="${esc(aria)}">
      <span class="ton-bund-stufe">${esc(stufe)}</span><span class="ton-bund-name">${esc(name)}</span><span class="ton-bund-zahl">${h}</span>
    </button>`;
  });
  return `<div class="ton-saite" role="group" aria-label="${esc(beschreibung)}">${felder.join('')}</div>`;
}

// Töne eines Eintrags für die Saite. Die Oktave trägt denselben Namen wie der Grundton.
function toeneVon(eintrag) {
  const { namen } = benenne(zustand.grundton, eintrag);
  const stufen = stufenVon(eintrag);
  return new Map(eintrag.halbtoene.map((h) => [h, { name: namen.get(h % 12), stufe: h === 12 ? '8' : stufen.get(h % 12) }]));
}

const welle = (faktoren) => `
  <svg class="ton-welle" viewBox="0 0 320 72" preserveAspectRatio="none" aria-hidden="true"><path d="${wellenPfad(faktoren)}"/></svg>`;

// --- Die sechs Schritte -------------------------------------------------------------
// Jeder liefert `html` und `taten` (Knopf → Argumente für spiele()). `beiBund`,
// `beiStufe` ändern den Zustand und geben zurück, was danach erklingt.
const ANSICHTEN = {
  ton() {
    const grund = tief(zustand.grundton);
    const midi = grund + zustand.bund;
    const name = GRUNDTOENE[midi % 12][0];
    const hz = frequenzVonMidi(midi);
    return {
      html: `
        ${grundtonWahl()}
        ${saiteHtml(new Map([[zustand.bund, { name }]]), t('toene_saite_aria'))}
        ${welle([2 ** (zustand.bund / 12)])}
        <p class="ton-ergebnis" aria-live="polite"><strong>${esc(notenText(name))}</strong> ${esc(t('toene_hz', { hz: hz.toFixed(1).replace('.', ',') }))}</p>
        ${probier('toene_ton_probier')}
        <p class="leise">${esc(t('toene_ton_namen'))}</p>`,
      beiBund: (h) => {
        zustand.bund = h;
        return [{ midi: grund + h, zeit: 0, dauer: 1.8, marke: bundMarke(h) }];
      },
    };
  },

  abstand(daten) {
    const eintrag = finde(daten, 'intervall', zustand.intervall);
    const h = eintrag.halbtoene[1];
    const [a, b] = VERHAELTNISSE[h];
    const ruhe = a <= 3 ? 'ruhig' : a <= 6 ? 'weich' : a <= 9 ? 'gespannt' : 'reibt';
    const grund = mittel(zustand.grundton);
    return {
      html: `
        ${saiteHtml(toeneVon(eintrag), t('toene_abstand_saite_aria'))}
        <p class="ton-ergebnis" aria-live="polite"><strong>${esc(label('intervall', eintrag.id))}</strong> ${esc(t(h === 1 ? 'toene_ein_halbton' : 'toene_n_halbtoene', { n: h }))}</p>
        <p class="knopf-zeile">
          ${knopf('einzeln', t('toene_erst_einzeln'), { primaer: true })}
          ${knopf('verzerrt', t('toene_verzerrt'), { icon: 'fa-bolt' })}
        </p>
        ${welle([1, a / b])}
        <p>${esc(t('toene_verhaeltnis', { a, b }))} ${esc(t('toene_ruhe_' + ruhe))}</p>
        <p>${esc(text(eintrag.hinweis))}</p>
        ${probier('toene_abstand_probier')}
        ${grundtonWahl()}`,
      taten: {
        einzeln: [erstEinzeln(grund, eintrag.halbtoene)],
        verzerrt: [zusammen(grund, eintrag.halbtoene), { verzerrt: true }],
      },
      beiBund: (bund) => {
        const neu = liste(daten, 'intervall').find((i) => i.halbtoene[1] === bund);
        if (!neu) return [{ midi: grund, zeit: 0, dauer: 1.5, marke: bundMarke(0) }];
        zustand.intervall = neu.id;
        return erstEinzeln(grund, neu.halbtoene);
      },
    };
  },

  tonleiter(daten) {
    const eintrag = finde(daten, 'skala', zustand.skala);
    const grund = tief(zustand.grundton);
    const toene = toeneVon(eintrag);
    const muster = schritte(eintrag.halbtoene).map((n) => t('toene_schritt_' + n)).join(' · ');
    const hoch = nacheinander(grund, eintrag.halbtoene, 0.34);
    // Als Riff: zwischen den Tönen immer zurück auf den gedämpften Grundton.
    const riff = eintrag.halbtoene.slice(1, -1).flatMap((h, i) => [
      { midi: grund, zeit: i * 0.45, dauer: 0.13, klang: 'zerre', gedaempft: true, marke: bundMarke(0) },
      { midi: grund, zeit: i * 0.45 + 0.15, dauer: 0.13, klang: 'zerre', gedaempft: true, marke: bundMarke(0) },
      { midi: grund + h, zeit: i * 0.45 + 0.3, dauer: 0.16, klang: 'zerre', marke: bundMarke(h) },
    ]);
    riff.push({ midi: grund, zeit: (eintrag.halbtoene.length - 2) * 0.45, dauer: 1.2, klang: 'zerre', marke: bundMarke(0) });
    return {
      html: `
        ${gruppe(t('toene_leiter_wahl'), LEITERN.map((id) => chip('skala', id, id === zustand.skala, label('skala', id))))}
        ${saiteHtml(toene, t('toene_leiter_aria', { name: label('skala', eintrag.id) }))}
        <p class="ton-ergebnis">${esc(t('toene_muster'))} <strong>${esc(muster)}</strong></p>
        <p aria-live="polite">${esc(unterschied(daten, eintrag))}</p>
        <p class="knopf-zeile">
          ${knopf('hoch', t('toene_leiter_spielen'), { primaer: true })}
          ${knopf('riff', t('toene_leiter_riff'), { icon: 'fa-bolt' })}
        </p>
        <p>${esc(text(eintrag.hinweis))}</p>
        ${probier('toene_tonleiter_probier')}
        ${grundtonWahl()}
        ${griffbrettLink('skala', eintrag.id)}`,
      taten: {
        hoch: [hoch],
        riff: [riff],
      },
      beiBund: (h) => [{ midi: grund + h, zeit: 0, dauer: 1.5, marke: bundMarke(h) }],
    };
  },

  akkord(daten) {
    const halbtoene = [...zustand.akkord].sort((a, b) => a - b);
    const bekannt = erkenneAkkord(halbtoene, liste(daten, 'akkord'));
    const eintrag = { halbtoene, stufen: bekannt?.halbtoene.length === halbtoene.length ? bekannt.stufen : undefined };
    const toene = toeneVon(eintrag);
    const grund = mittel(zustand.grundton);
    const terz = halbtoene.includes(4) ? '4' : halbtoene.includes(3) ? '3' : '';
    const zeilen = halbtoene.map((h) => `
      <li><strong>${esc(notenText(toene.get(h).name))}</strong> <span class="ton-stufe">${esc(stufenText(toene.get(h).stufe))}</span> <span>${esc(t('toene_rolle_' + h))}</span></li>`).join('');
    const name = bekannt
      ? t('wz_griffbrett_von', { name: label('akkord', bekannt.id), grundton: notenText(toene.get(0).name) })
      : t(halbtoene.length < 2 ? 'toene_akkord_zu_wenig' : 'toene_akkord_unbekannt');
    return {
      html: `
        ${gruppe(t('toene_terz'), [chip('terz', '3', terz === '3', t('toene_terz_klein')), chip('terz', '4', terz === '4', t('toene_terz_gross')), chip('terz', '', terz === '', t('toene_terz_ohne'))])}
        ${saiteHtml(toene, t('toene_akkord_saite_aria'))}
        <p class="ton-ergebnis" aria-live="polite"><strong>${esc(name)}</strong></p>
        <p class="knopf-zeile">
          ${knopf('einzeln', t('toene_erst_einzeln'), { primaer: true })}
          ${knopf('verzerrt', t('toene_verzerrt'), { icon: 'fa-bolt' })}
        </p>
        <ul class="ton-rollen">${zeilen}</ul>
        ${bekannt ? `<p>${esc(text(bekannt.hinweis))}</p>` : ''}
        ${probier('toene_akkord_probier')}
        ${gruppe(t('toene_akkord_fertig'), liste(daten, 'akkord').map((a) => chip('akkord', a.id, a.id === bekannt?.id, label('akkord', a.id))))}
        ${grundtonWahl()}
        ${bekannt ? griffbrettLink('akkord', bekannt.id) : ''}`,
      taten: {
        einzeln: [erstEinzeln(grund, halbtoene)],
        verzerrt: [zusammen(grund, halbtoene), { verzerrt: true }],
      },
      // Bund 0 bleibt immer an: Ohne Grundton gäbe es keinen Namen.
      beiBund: (h) => {
        if (h !== 0) {
          zustand.akkord = halbtoene.includes(h) ? halbtoene.filter((x) => x !== h) : [...halbtoene, h];
        }
        return zusammen(grund, zustand.akkord, 0, 1.6);
      },
    };
  },

  tonart(daten) {
    const eintrag = finde(daten, 'skala', zustand.tonart);
    const { namen } = benenne(zustand.grundton, eintrag);
    const akkorde = akkordeDerTonart(eintrag.halbtoene);
    const grund = tief(zustand.grundton);
    const kuerzel = { dur: '', moll: 'm', vermindert: 'dim' };
    const zahl = (i) => stufenText(stufenzahl(akkorde[i]));
    // Powerchord der Stufe: Grundton, Quinte, Oktave. Beim verminderten Akkord bleibt die
    // Quinte vermindert, sonst verließe er die Tonart.
    const toeneDer = (i, power) => (power
      ? [akkorde[i].grund, akkorde[i].toene[2], akkorde[i].grund + 12]
      : akkorde[i].toene.map((h) => h + 12));
    const klang = (i, power, ab, dauer) => toeneDer(i, power).map((h, k) => ({
      midi: grund + h, zeit: ab, dauer, pegel: 0.35, marke: k ? null : `[data-stufe="${i}"]`,
    }));
    const folge = (power) => zustand.folge.flatMap((i, n) => klang(i, power, n * 1.1, power ? 1 : 1.25));
    return {
      html: `
        ${gruppe(t('toene_tonart_wahl'), TONARTEN.map((id) => chip('tonart', id, id === zustand.tonart, label('skala', id))))}
        <div class="ton-akkorde" role="group" aria-label="${esc(t('toene_tonart_aria'))}">
          ${akkorde.map((a, i) => `
            <button type="button" class="ton-akkord ton-${a.bauart}" data-stufe="${i}">
              <span class="ton-akkord-zahl">${esc(zahl(i))}</span>
              <span class="ton-akkord-name">${esc(notenText(namen.get(a.grund)) + kuerzel[a.bauart])}</span>
              <span class="ton-akkord-toene">${esc(a.toene.map((h) => notenText(namen.get(h % 12))).join(' '))}</span>
            </button>`).join('')}
        </div>
        <p class="ton-ergebnis" aria-live="polite">${esc(t('toene_folge'))} <strong>${esc(zustand.folge.map(zahl).join(' – ') || t('toene_folge_leer'))}</strong></p>
        <p class="knopf-zeile">
          ${knopf('power', t('toene_folge_power'), { primaer: true, icon: 'fa-bolt' })}
          ${knopf('voll', t('toene_folge_voll'))}
          ${knopf('leeren', t('toene_folge_leeren'), { icon: 'fa-xmark' })}
        </p>
        ${gruppe(t('toene_folge_fertig'), FOLGEN[zustand.tonart].map((f, n) => chip('folge', n, f.join() === zustand.folge.join(), f.map(zahl).join(' – '))))}
        ${probier('toene_tonart_probier')}
        ${grundtonWahl()}`,
      taten: {
        power: [folge(true), { verzerrt: true }],
        voll: [folge(false)],
      },
      beiStufe: (i) => {
        zustand.folge = zustand.folge.length >= FOLGE_MAX ? [i] : [...zustand.folge, i];
        return klang(i, false, 0, 1.6);
      },
    };
  },

  hoertest(daten) {
    const test = TESTS[zustand.test];
    const ids = test.ids || liste(daten, test.art).map((e) => e.id);
    if (!zustand.aufgabe) stelleAufgabe(daten);
    const { id, grundton, antwort } = zustand.aufgabe;
    const klang = (welche) => {
      const { halbtoene } = finde(daten, test.art, welche);
      return test.art === 'akkord' ? zusammen(grundton, halbtoene) : erstEinzeln(grundton, halbtoene);
    };
    const ohneMarken = (liste_) => liste_.map((e) => ({ ...e, marke: null }));
    const name = (welche) => label(test.art, welche);
    const { richtig, gesamt } = zustand.punkte;
    const urteil = !antwort ? '' : antwort === id
      ? t('toene_richtig', { name: name(id) })
      : t('toene_falsch', { name: name(id), antwort: name(antwort) });
    return {
      html: `
        ${gruppe(t('toene_test_wahl'), Object.keys(TESTS).map((k) => chip('test', k, k === zustand.test, t('toene_test_' + k))))}
        <p class="knopf-zeile">
          ${knopf('hoeren', t(antwort ? 'toene_nochmal' : 'toene_hoeren'), { primaer: !antwort })}
          ${antwort && antwort !== id ? knopf('vergleich', t('toene_deine_antwort')) : ''}
          ${antwort ? knopf('weiter', t('toene_naechste'), { primaer: true, icon: 'fa-arrow-right' }) : ''}
        </p>
        <div class="ton-antworten" role="group" aria-label="${esc(t('toene_antworten_aria'))}">
          ${ids.map((welche) => `
            <button type="button" class="knopf ton-antwort${antwort && welche === id ? ' richtig' : ''}${antwort === welche && welche !== id ? ' falsch' : ''}"
              data-antwort="${esc(welche)}" ${antwort ? 'disabled' : ''}>${antwort && welche === id ? '<i class="fa-solid fa-check" aria-hidden="true"></i> ' : ''}${antwort === welche && welche !== id ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i> ' : ''}${esc(name(welche))}</button>`).join('')}
        </div>
        <p class="ton-ergebnis" aria-live="polite">${esc(urteil)}</p>
        ${gesamt ? `<p class="leise">${esc(t('toene_punkte', { richtig, gesamt }))}</p>` : ''}`,
      taten: {
        hoeren: [ohneMarken(klang(id))],
        vergleich: [antwort ? ohneMarken(klang(antwort)) : []],
      },
      beiAntwort: (welche) => {
        zustand.aufgabe.antwort = welche;
        zustand.punkte = { richtig: richtig + (welche === id ? 1 : 0), gesamt: gesamt + 1 };
      },
    };
  },
};

function stelleAufgabe(daten) {
  const { art, ids } = TESTS[zustand.test];
  zustand.aufgabe = {
    id: naechsteAufgabe(ids || liste(daten, art).map((e) => e.id), zustand.aufgabe?.id),
    grundton: mittel(Math.floor(Math.random() * 12)),
    antwort: null,
  };
}

// „Gegenüber natürlichem Moll: ♭2 statt 2.“ Moll wird mit Dur verglichen, der Rest mit Moll.
function unterschied(daten, eintrag) {
  if (eintrag.id === 'dur') return t('toene_unterschied_dur');
  const basis = finde(daten, 'skala', eintrag.id === 'moll_natuerlich' ? 'dur' : 'moll_natuerlich');
  const hier = stufenVon(eintrag);
  const dort = stufenVon(basis);
  const neu = [...hier].filter(([h]) => !dort.has(h)).map(([, s]) => stufenText(s));
  const weg = [...dort].filter(([h]) => !hier.has(h)).map(([, s]) => stufenText(s));
  return t(neu.length ? 'toene_unterschied' : 'toene_unterschied_ohne', {
    basis: label('skala', basis.id), neu: neu.join(', '), weg: weg.join(', '),
  });
}

// --- Vorbelegung ----------------------------------------------------------------
function wendePresetAn(query, daten) {
  if (!query) return;
  if (SCHRITTE.includes(query.get('schritt'))) zustand.schritt = query.get('schritt');
  const grundton = tonklasse(query.get('grundton'));
  if (grundton != null) zustand.grundton = grundton;
  if (finde(daten, 'intervall', query.get('intervall'))) zustand.intervall = query.get('intervall');
  const skala = query.get('skala');
  if (LEITERN.includes(skala)) zustand.skala = skala;
  if (TONARTEN.includes(skala) && skala !== zustand.tonart) {
    zustand.tonart = skala;
    zustand.folge = [...FOLGEN[skala][0]];
  }
  const akkord = finde(daten, 'akkord', query.get('akkord'));
  if (akkord) zustand.akkord = [...akkord.halbtoene];
  if (TESTS[query.get('test')] && query.get('test') !== zustand.test) {
    zustand.test = query.get('test');
    zustand.aufgabe = null;
  }
}

// --- Ansicht ----------------------------------------------------------------------
export function renderWerkzeugToene(el, daten, query) {
  stoppe();
  wendePresetAn(query, daten);
  const kopf = `
      ${landingHeroHtml('fa-music', t('wz_toene_titel'), t('wz_toene_untertitel'), 'pf-teal', 'werkzeug:toene', t('kicker_werkzeug'))}
      <p><a class="chip" href="#/werkzeuge"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('wz_zurueck'))}</a></p>`;
  if (!liste(daten, 'akkord').length) {
    el.innerHTML = `<article class="wz-werkzeug">${kopf}<p class="leise">${esc(t('wz_griffbrett_leer'))}</p></article>`;
    return;
  }
  const i = SCHRITTE.indexOf(zustand.schritt);
  const schritt = ANSICHTEN[zustand.schritt](daten);
  const nachbar = (n, icon, vorn) => (SCHRITTE[n]
    ? `<button type="button" class="knopf${vorn ? ' knopf-primaer' : ''}" data-schritt="${SCHRITTE[n]}">${vorn ? '' : `<i class="fa-solid ${icon}" aria-hidden="true"></i> `}${esc(t('toene_schritt_' + SCHRITTE[n]))}${vorn ? ` <i class="fa-solid ${icon}" aria-hidden="true"></i>` : ''}</button>` : '');

  el.innerHTML = `
    <article class="wz-werkzeug ton-seite">
      ${kopf}
      <nav aria-label="${esc(t('toene_schritte_aria'))}">
        <ol class="ton-schritte">
          ${SCHRITTE.map((id, n) => `<li><button type="button" class="ton-schritt" data-schritt="${id}" ${n === i ? 'aria-current="step"' : ''}><span class="ton-schritt-zahl">${n + 1}</span> ${esc(t('toene_schritt_' + id))}</button></li>`).join('')}
        </ol>
      </nav>
      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="ton-titel" tabindex="-1">${esc(t(`toene_${zustand.schritt}_titel`))}</h2>
        <p>${esc(t(`toene_${zustand.schritt}_text`))}</p>
        ${schritt.html}
      </section>
      <p class="knopf-zeile ton-weiter">${nachbar(i - 1, 'fa-arrow-left', false)}${nachbar(i + 1, 'fa-arrow-right', true)}</p>
    </article>`;
  verdrahte(el, daten, schritt);
  registriereAufraeumen(raeumeAuf);
}

function verdrahte(el, daten, schritt) {
  // Neu zeichnen, den Fokus auf das bediente Element zurückholen, dann spielen: Die
  // Leuchtmarken müssen auf den neuen Knoten sitzen.
  const neu = (fokus, ereignisse) => {
    renderWerkzeugToene(el, daten);
    const ziel = el.querySelector(fokus);
    if (ziel?.classList.contains('ton-bund')) {
      el.querySelector('.ton-bund[tabindex="0"]').tabIndex = -1;
      ziel.tabIndex = 0;
    }
    ziel?.focus({ preventScroll: true });
    if (ereignisse) spiele(el, daten, ereignisse);
  };
  const beiKlick = (name, tu) => {
    for (const k of el.querySelectorAll(`button[data-${name}]`)) {
      k.addEventListener('click', () => {
        const wert = k.dataset[name];
        const ereignisse = tu(wert);
        neu(`button[data-${name}="${CSS.escape(wert)}"]`, ereignisse);
      });
    }
  };
  for (const k of el.querySelectorAll('button[data-schritt]')) {
    k.addEventListener('click', () => {
      zustand.schritt = k.dataset.schritt;
      renderWerkzeugToene(el, daten);
      const titel = el.querySelector('#ton-titel');
      titel.focus({ preventScroll: true });
      el.querySelector('.ton-schritte').scrollIntoView({ block: 'start' });
    });
  }
  beiKlick('grundton', (w) => { zustand.grundton = Number(w); });
  beiKlick('skala', (w) => { zustand.skala = w; });
  beiKlick('akkord', (w) => { zustand.akkord = [...finde(daten, 'akkord', w).halbtoene]; });
  beiKlick('terz', (w) => {
    const ohne = zustand.akkord.filter((h) => h !== 3 && h !== 4);
    zustand.akkord = w ? [...ohne, Number(w)] : ohne;
    return zusammen(mittel(zustand.grundton), zustand.akkord, 0, 1.6);
  });
  beiKlick('tonart', (w) => {
    zustand.tonart = w;
    zustand.folge = [...FOLGEN[w][0]];
  });
  beiKlick('folge', (w) => { zustand.folge = [...FOLGEN[zustand.tonart][w]]; });
  beiKlick('test', (w) => {
    zustand.test = w;
    zustand.aufgabe = null;
    zustand.punkte = { richtig: 0, gesamt: 0 };
  });
  if (schritt.beiBund) beiKlick('bund', (w) => schritt.beiBund(Number(w)));
  if (schritt.beiStufe) beiKlick('stufe', (w) => schritt.beiStufe(Number(w)));
  if (schritt.beiAntwort) {
    for (const k of el.querySelectorAll('[data-antwort]')) {
      k.addEventListener('click', () => {
        schritt.beiAntwort(k.dataset.antwort);
        neu('[data-tat="weiter"]');
      });
    }
  }
  const besondere = {
    leeren: () => {
      zustand.folge = [];
      neu('[data-tat="leeren"]');
    },
    weiter: () => {
      stelleAufgabe(daten);
      renderWerkzeugToene(el, daten);
      const hoeren = el.querySelector('[data-tat="hoeren"]');
      hoeren.focus({ preventScroll: true });
      hoeren.click();
    },
  };
  for (const k of el.querySelectorAll('[data-tat]')) {
    const tat = k.dataset.tat;
    k.addEventListener('click', () => (besondere[tat] ? besondere[tat]() : spiele(el, daten, ...schritt.taten[tat])));
  }

  el.querySelector('.ton-saite')?.addEventListener('keydown', (e) => {
    const weite = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const jetzt = e.target.closest('.ton-bund');
    if (!weite || !jetzt) return;
    const ziel = el.querySelector(bundMarke(Number(jetzt.dataset.bund) + weite));
    if (!ziel) return;
    e.preventDefault();
    jetzt.tabIndex = -1;
    ziel.tabIndex = 0;
    ziel.focus();
  });
}
