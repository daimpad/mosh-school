// Werkzeug: Zeitlupe. Spielt eine eigene Aufnahme langsamer, ohne dass sie tiefer
// klingt, wiederholt einen Abschnitt und verschiebt auf Wunsch die Tonhöhe — zum
// Heraushören von Riffs. Gerechnet wird in js/audio/zeitlupe.js, hier stehen
// Bedienung und Wellenform.
//
// Quellen: eine Datei vom Gerät, ein Clip aus dem Riff-Recorder (`?clip=<id>`) oder
// ein Übungsriff aus den Stimmen der App. Nichts davon verlässt das Gerät oder wird
// hier gespeichert.

import { t } from '../i18n.js';
import { esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeAusgang, holeKontext, istBereit } from '../audio/kontext.js';
import { alleClips } from '../audio/riff-db.js';
import { crash, hihat, kick, saite, snare } from '../audio/stimmen.js';
import { rendereWav } from '../audio/wav.js';
import { baueZeitlupe, huellkurve, startStelle } from '../audio/zeitlupe.js';
import { landingHeroHtml } from '../genre-inszenierung.js';

// Dekodiert braucht eine Minute Stereo gut 20 MB Arbeitsspeicher — eine Stunde
// Probenmitschnitt brächte ein Telefon zum Absturz. Lässt sich die Länge vorab nicht
// lesen (der Rekorder schreibt keine ins WebM), zählt die Dateigröße.
const MAX_MINUTEN = 15;
const MAX_BYTES_UNBEKANNT = 30 * 1024 * 1024;
const RASTER = 200; // Hüllkurvenwerte je Sekunde, fein genug auch für den Ausschnitt
const SPALTEN = 600;
const KLEINSTE_SCHLEIFE = 0.2;

const zustand = {
  name: '',
  dauer: 0, // 0 = nichts geladen
  huelle: null,
  stelle: 0,
  von: 0,
  bis: 0,
  schleife: true,
  prozent: 60,
  halbtoene: 0,
  gross: false, // Wellenform zeigt nur die Umgebung des Abschnitts
};
let zeitlupe = null; // ein Knoten für die ganze Sitzung, s. baueZeitlupe
let bild = 0; // requestAnimationFrame der Laufmarke
let ladung = 0; // Laufmarke gegen zwei Ladevorgänge zugleich
// Unterscheidet den Besuch der Seite vom bloßen Neuzeichnen (Themenwechsel): Dabei
// spielt die Musik weiter, und die Vorbelegung aus der Adresse greift nicht noch einmal.
let offen = false;

const klemme = (wert, min, max) => Math.min(max, Math.max(min, wert));

function zeitText(s) {
  const zehntel = Math.floor(s * 10 + 1e-6);
  return `${Math.floor(zehntel / 600)}:${String(Math.floor(zehntel / 10) % 60).padStart(2, '0')},${zehntel % 10}`;
}

function melde(el, text) {
  const feld = el.querySelector('.zl-status');
  if (feld) feld.textContent = text;
}

// --- Laden ------------------------------------------------------------------
// Strecken verschiebt die Phasen, und laut gemastertes Material ragt danach bis zum
// Vierfachen über seine alte Spitze hinaus. Deshalb Pegel herunter und ein Begrenzer
// dahinter; das letzte Gain fängt dessen eigene Anhebung (Make-up) auf.
function begrenzer(ctx) {
  const ein = ctx.createGain();
  ein.gain.value = 0.5;
  const komp = ctx.createDynamicsCompressor();
  komp.threshold.value = -8;
  komp.knee.value = 4;
  komp.ratio.value = 20;
  komp.attack.value = 0.001;
  komp.release.value = 0.12;
  const aus = ctx.createGain();
  aus.gain.value = 1;
  ein.connect(komp).connect(aus).connect(holeAusgang());
  return ein;
}

// Länge laut Browser, ohne die Datei zu dekodieren; NaN, wenn unbekannt.
function laengeVon(blob) {
  return new Promise((fertig) => {
    const audio = new Audio();
    const url = URL.createObjectURL(blob);
    const ende = (wert) => {
      clearTimeout(frist);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      fertig(Number.isFinite(wert) ? wert : NaN);
    };
    const frist = setTimeout(() => ende(NaN), 4000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => ende(audio.duration);
    audio.onerror = () => ende(NaN);
    audio.src = url;
  });
}

async function lade(el, blob, name) {
  if (!blob) return;
  const meine = ++ladung;
  const veraltet = () => meine !== ladung || !el.querySelector('.zl-werkzeug');
  stoppe(el);
  melde(el, t('wz_zeitlupe_laedt'));
  const laenge = await laengeVon(blob);
  if (veraltet()) return;
  if (laenge > MAX_MINUTEN * 60 || (Number.isNaN(laenge) && blob.size > MAX_BYTES_UNBEKANNT)) {
    melde(el, t('wz_zeitlupe_fehler_lang', { minuten: MAX_MINUTEN }));
    return;
  }
  const ctx = holeKontext();
  let puffer;
  try {
    puffer = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (puffer.duration < KLEINSTE_SCHLEIFE) throw new Error('zu kurz');
  } catch (fehler) {
    console.warn('Zeitlupe: Datei nicht lesbar —', fehler?.message || fehler);
    if (!veraltet()) melde(el, t('wz_zeitlupe_fehler_format', { name }));
    return;
  }
  if (veraltet()) return;
  if (puffer.duration > MAX_MINUTEN * 60) {
    melde(el, t('wz_zeitlupe_fehler_lang', { minuten: MAX_MINUTEN }));
    return;
  }
  // Kopien, denn die Kanäle gehen gleich ans Worklet über und dürfen dem AudioBuffer
  // nicht unter den Füßen weggezogen werden. Mehr als zwei Kanäle hat kaum etwas.
  const kanaele = Array.from({ length: Math.min(2, puffer.numberOfChannels) }, (_, k) => puffer.getChannelData(k).slice());
  const huelle = huellkurve(kanaele, Math.max(1, Math.ceil(puffer.duration * RASTER)));
  try {
    if (!zeitlupe) {
      zeitlupe = await baueZeitlupe(ctx, begrenzer(ctx));
    }
    await zeitlupe.lade(kanaele);
  } catch (fehler) {
    console.warn('Zeitlupe: nicht gestartet —', fehler?.message || fehler);
    if (!veraltet()) melde(el, t(fehler?.message === 'kein-audioworklet' ? 'wz_zeitlupe_fehler_browser' : 'wz_zeitlupe_fehler_laden'));
    return;
  }
  Object.assign(zustand, { name, dauer: puffer.duration, huelle, stelle: 0, von: 0, bis: puffer.duration, halbtoene: 0, gross: false });
  if (veraltet()) return;
  zeigeSpieler(el);
  melde(el, t('wz_zeitlupe_geoeffnet', { name, dauer: zeitText(zustand.dauer) }));
}

// Vier Takte Thrash in E, damit man das Werkzeug auch ohne eigene Datei ausprobieren
// kann. Schnell genug, dass Langsamerstellen etwas bringt.
function uebungsriff() {
  const sech = 60 / 184 / 4;
  const riff = [0, 0, 0, 3, 0, 0, 5, 0, 0, 6, 0, 5, 0, 3, 1, 0]; // Halbtöne über E
  return rendereWav(sech * 64 + 1.2, (ctx, ziel) => {
    const bus = ctx.createGain();
    bus.gain.value = 0.45;
    bus.connect(ziel);
    for (let i = 0; i < 64; i++) {
      const zeit = 0.05 + i * sech;
      const ton = riff[i % 16];
      const frequenz = 82.41 * 2 ** (ton / 12);
      saite(ctx, bus, zeit, { frequenz, gedaempft: ton === 0, dauer: ton === 0 ? sech * 0.9 : sech * 1.3 });
      if (i % 2 === 0) saite(ctx, bus, zeit, { frequenz: frequenz / 2, instrument: 'bass', dauer: sech * 1.8, pegel: 0.8 });
      if (i % 4 === 0) kick(ctx, bus, zeit);
      if (i % 4 === 2) snare(ctx, bus, zeit);
      if (i % 2 === 0 && i) hihat(ctx, bus, zeit);
    }
    crash(ctx, bus, 0.05);
  });
}

// --- Wiedergabe ---------------------------------------------------------------
function einstellung() {
  return {
    rate: zustand.prozent / 100,
    halbtoene: zustand.halbtoene,
    von: zustand.schleife ? zustand.von : 0,
    bis: zustand.schleife ? zustand.bis : 0,
  };
}

function spiele(el) {
  const s = einstellung();
  const stelle = startStelle(zustand.stelle, s.von, s.bis, zustand.dauer);
  zustand.stelle = stelle;
  zeitlupe.spiele({ ...s, stelle });
  zeichneKnopf(el);
  cancelAnimationFrame(bild);
  bild = requestAnimationFrame(() => folge(el));
}

// Änderung im laufenden Spiel. Nur wenn die Stelle aus der Schleife gefallen ist,
// wird gesprungen, sonst läuft die Musik ohne Lücke weiter.
function uebernimm(el) {
  if (!zeitlupe?.laeuft()) return;
  const s = einstellung();
  const jetzt = zeitlupe.stelle();
  const ziel = startStelle(jetzt, s.von, s.bis, zustand.dauer);
  zeitlupe.spiele(ziel === jetzt ? s : { ...s, stelle: ziel });
}

function stoppe(el) {
  cancelAnimationFrame(bild);
  if (zeitlupe?.laeuft()) {
    zustand.stelle = klemme(zeitlupe.stelle(), 0, zustand.dauer);
    zeitlupe.halte();
  }
  if (el) {
    zeichneKnopf(el);
    zeichneStelle(el);
  }
}

function springe(el, stelle) {
  zustand.stelle = klemme(stelle, 0, zustand.dauer);
  if (zeitlupe.laeuft()) spiele(el);
  zeichneStelle(el);
}

function folge(el) {
  if (!zeitlupe.laeuft()) return;
  zustand.stelle = zeitlupe.stelle();
  if (zustand.stelle >= zustand.dauer && !zustand.schleife) {
    zustand.stelle = 0;
    zeitlupe.halte();
    zeichneKnopf(el);
    zeichneStelle(el);
    return;
  }
  zeichneStelle(el);
  bild = requestAnimationFrame(() => folge(el));
}

// --- Anzeige --------------------------------------------------------------------
// Sichtbarer Ausschnitt der Wellenform in Sekunden.
function fenster() {
  if (!zustand.gross) return [0, zustand.dauer];
  const rand = Math.max(0.25, (zustand.bis - zustand.von) * 0.25);
  return [Math.max(0, zustand.von - rand), Math.min(zustand.dauer, zustand.bis + rand)];
}

function wellenPfad() {
  const [a, b] = fenster();
  const teil = zustand.huelle.subarray(Math.floor(a * RASTER), Math.max(Math.floor(a * RASTER) + 1, Math.ceil(b * RASTER)));
  const spalten = Math.min(SPALTEN, teil.length);
  const werte = huellkurve([teil], spalten);
  let max = 0.05; // leise Aufnahmen füllen die Höhe, Stille bleibt flach
  for (const w of zustand.huelle) if (w > max) max = w;
  const x = (i) => ((i * SPALTEN) / spalten).toFixed(1);
  const hoehe = (w) => (Math.max(0.01, w / max) * 48).toFixed(1);
  let oben = 'M0 50';
  let unten = '';
  for (let i = 0; i < spalten; i++) {
    const h = hoehe(werte[i]);
    oben += `L${x(i)} ${50 - h}L${x(i + 1)} ${50 - h}`;
    unten = `L${x(i + 1)} ${50 + Number(h)}L${x(i)} ${50 + Number(h)}${unten}`;
  }
  return `${oben}${unten}Z`;
}

function zeichneWelle(el) {
  el.querySelector('.zl-welle path')?.setAttribute('d', wellenPfad());
  zeichneBereich(el);
  zeichneStelle(el);
}

const alsTeil = (s) => {
  const [a, b] = fenster();
  return klemme((s - a) / (b - a), 0, 1) * 100;
};

function zeichneBereich(el) {
  const bereich = el.querySelector('.zl-bereich');
  if (!bereich) return;
  const ganz = zustand.von === 0 && zustand.bis === zustand.dauer;
  bereich.hidden = !zustand.schleife || ganz;
  bereich.style.left = `${alsTeil(zustand.von)}%`;
  bereich.style.width = `${alsTeil(zustand.bis) - alsTeil(zustand.von)}%`;
  el.querySelector('[data-zl-von]').value = zustand.von.toFixed(2);
  el.querySelector('[data-zl-bis]').value = zustand.bis.toFixed(2);
  el.querySelector('.zl-bereich-text').textContent = ganz
    ? t('wz_zeitlupe_ganz')
    : t('wz_zeitlupe_bereich', { von: zeitText(zustand.von), bis: zeitText(zustand.bis) });
  for (const knopf of el.querySelectorAll('[data-zl-gross], [data-zl-ganz]')) knopf.disabled = ganz;
  el.querySelector('[data-zl-gross]').setAttribute('aria-pressed', String(zustand.gross));
}

function zeichneStelle(el) {
  const marke = el.querySelector('.zl-marke');
  if (!marke) return;
  const [a, b] = fenster();
  marke.hidden = zustand.stelle < a || zustand.stelle > b;
  marke.style.left = `${alsTeil(zustand.stelle)}%`;
  const text = zeitText(Math.min(zustand.stelle, zustand.dauer));
  el.querySelector('.zl-zeit').textContent = `${text} / ${zeitText(zustand.dauer)}`;
  const regler = el.querySelector('#zl-stelle');
  regler.value = String(zustand.stelle);
  regler.setAttribute('aria-valuetext', text);
}

function zeichneKnopf(el) {
  const knopf = el.querySelector('[data-zl-play]');
  if (!knopf) return;
  const an = !!zeitlupe?.laeuft();
  knopf.setAttribute('aria-pressed', String(an));
  knopf.querySelector('i').className = `fa-solid ${an ? 'fa-stop' : 'fa-play'}`;
  knopf.querySelector('span').textContent = t(an ? 'wz_zeitlupe_stop' : 'wz_zeitlupe_play');
}

function hoeheText() {
  if (!zustand.halbtoene) return t('wz_zeitlupe_hoehe_original');
  const n = Math.abs(zustand.halbtoene);
  return t(n === 1 ? 'wz_zeitlupe_hoehe_einer' : 'wz_zeitlupe_hoehe_wert', { n: `${zustand.halbtoene > 0 ? '+' : '−'}${n}` });
}

function spielerHtml() {
  const dauer = zustand.dauer.toFixed(2);
  return `
    <section class="abschnitt">
      <h2 class="abschnitt-titel">${esc(t('wz_zeitlupe_anhoeren'))}</h2>
      <p class="zl-name">${esc(zustand.name)}</p>
      <div class="zl-welle" data-zl-welle aria-hidden="true">
        <div class="zl-bereich" hidden></div>
        <svg viewBox="0 0 ${SPALTEN} 100" preserveAspectRatio="none"><path/></svg>
        <div class="zl-marke"></div>
      </div>
      <input type="range" class="zl-regler zl-stelle" id="zl-stelle" min="0" max="${dauer}" step="0.1" aria-label="${esc(t('wz_zeitlupe_stelle'))}">
      <p class="chip-zeile">
        <button type="button" class="knopf knopf-primaer" data-zl-play aria-pressed="false"><i class="fa-solid fa-play" aria-hidden="true"></i> <span>${esc(t('wz_zeitlupe_play'))}</span></button>
        <span class="zl-zeit"></span>
      </p>
      <p class="zl-zeile">
        <label for="zl-tempo">${esc(t('wz_zeitlupe_tempo'))}</label>
        <input type="range" class="zl-regler" id="zl-tempo" min="25" max="125" step="5" value="${zustand.prozent}">
        <output for="zl-tempo" id="zl-tempo-wert">${zustand.prozent} %</output>
      </p>
      <p class="zl-zeile">
        <label for="zl-hoehe">${esc(t('wz_zeitlupe_hoehe'))}</label>
        <input type="range" class="zl-regler" id="zl-hoehe" min="-12" max="12" step="1" value="${zustand.halbtoene}" aria-valuetext="${esc(hoeheText())}">
        <output for="zl-hoehe" id="zl-hoehe-wert">${esc(hoeheText())}</output>
      </p>
      <p class="leise">${esc(t('wz_zeitlupe_hoehe_hinweis'))}</p>
      <h3>${esc(t('wz_zeitlupe_schleife'))}</h3>
      <p>${esc(t('wz_zeitlupe_schleife_hinweis'))}</p>
      <p class="chip-zeile">
        <button type="button" class="knopf knopf-sekundaer" data-zl-setze="von">${esc(t('wz_zeitlupe_anfang'))}</button>
        <button type="button" class="knopf knopf-sekundaer" data-zl-setze="bis">${esc(t('wz_zeitlupe_ende'))}</button>
        <button type="button" class="knopf knopf-sekundaer" data-zl-gross aria-pressed="false">${esc(t('wz_zeitlupe_gross'))}</button>
        <button type="button" class="knopf knopf-sekundaer" data-zl-ganz>${esc(t('wz_zeitlupe_zuruecksetzen'))}</button>
      </p>
      <p class="zl-zeile zl-feinwerte">
        <label>${esc(t('wz_zeitlupe_von'))} <input type="number" data-zl-von min="0" max="${dauer}" step="0.05"></label>
        <label>${esc(t('wz_zeitlupe_bis'))} <input type="number" data-zl-bis min="0" max="${dauer}" step="0.05"></label>
        <label><input type="checkbox" data-zl-schleife ${zustand.schleife ? 'checked' : ''}> ${esc(t('wz_zeitlupe_wiederholen'))}</label>
      </p>
      <p class="leise zl-bereich-text"></p>
    </section>`;
}

function zeigeSpieler(el) {
  el.querySelector('.zl-spieler').innerHTML = spielerHtml();
  verdrahteSpieler(el);
  zeichneKnopf(el);
  zeichneWelle(el);
}

// Setzt den Abschnitt und hält ihn gültig: in der Aufnahme, richtig herum, nicht
// kürzer als KLEINSTE_SCHLEIFE.
function setzeBereich(el, von, bis) {
  zustand.von = klemme(von, 0, zustand.dauer - KLEINSTE_SCHLEIFE);
  zustand.bis = klemme(bis, zustand.von + KLEINSTE_SCHLEIFE, zustand.dauer);
  if (zustand.von === 0 && zustand.bis === zustand.dauer) zustand.gross = false;
  uebernimm(el);
  zeichneWelle(el);
}

// Eine Grenze einzeln setzen: Läge sie jenseits der anderen, fällt die andere ans
// Ende bzw. an den Anfang der Aufnahme.
function setzeGrenze(el, welche, wert) {
  if (welche === 'von') setzeBereich(el, wert, wert < zustand.bis - KLEINSTE_SCHLEIFE ? zustand.bis : zustand.dauer);
  else setzeBereich(el, wert > zustand.von + KLEINSTE_SCHLEIFE ? zustand.von : 0, wert);
}

function verdrahteSpieler(el) {
  el.querySelector('[data-zl-play]').addEventListener('click', async () => {
    if (zeitlupe.laeuft()) {
      stoppe(el);
      return;
    }
    if (!istBereit()) await aktiviere();
    if (el.querySelector('[data-zl-play]')) spiele(el);
  });
  el.querySelector('#zl-stelle').addEventListener('input', (e) => springe(el, Number(e.target.value)));
  el.querySelector('#zl-tempo').addEventListener('input', (e) => {
    zustand.prozent = Number(e.target.value);
    el.querySelector('#zl-tempo-wert').textContent = `${zustand.prozent} %`;
    uebernimm(el);
  });
  el.querySelector('#zl-hoehe').addEventListener('input', (e) => {
    zustand.halbtoene = Number(e.target.value);
    el.querySelector('#zl-hoehe-wert').textContent = hoeheText();
    e.target.setAttribute('aria-valuetext', hoeheText());
    uebernimm(el);
  });
  for (const knopf of el.querySelectorAll('[data-zl-setze]')) {
    knopf.addEventListener('click', () => setzeGrenze(el, knopf.dataset.zlSetze, zeitlupe.stelle() ?? zustand.stelle));
  }
  for (const welche of ['von', 'bis']) {
    el.querySelector(`[data-zl-${welche}]`).addEventListener('change', (e) => {
      const wert = parseFloat(e.target.value);
      if (Number.isFinite(wert)) setzeGrenze(el, welche, wert);
      else zeichneBereich(el);
    });
  }
  el.querySelector('[data-zl-ganz]').addEventListener('click', () => {
    setzeBereich(el, 0, zustand.dauer);
    el.querySelector('[data-zl-play]').focus(); // der Knopf selbst ist jetzt gesperrt
  });
  el.querySelector('[data-zl-gross]').addEventListener('click', () => {
    zustand.gross = !zustand.gross;
    zeichneWelle(el);
  });
  el.querySelector('[data-zl-schleife]').addEventListener('change', (e) => {
    zustand.schleife = e.target.checked;
    uebernimm(el);
    zeichneBereich(el);
  });

  // Wellenform: tippen springt, ziehen markiert den Abschnitt. Ein Komfort für Maus
  // und Finger — per Tastatur leisten Regler, Knöpfe und Zahlenfelder dasselbe.
  const welle = el.querySelector('[data-zl-welle]');
  let zug = null;
  const sekunde = (e) => {
    const r = welle.getBoundingClientRect();
    const [a, b] = zug.fenster;
    return a + klemme((e.clientX - r.left) / r.width, 0, 1) * (b - a);
  };
  welle.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    zug = { x: e.clientX, fenster: fenster(), zieht: false };
    zug.start = sekunde(e);
    welle.setPointerCapture(e.pointerId);
  });
  welle.addEventListener('pointermove', (e) => {
    if (!zug) return;
    if (!zug.zieht && Math.abs(e.clientX - zug.x) < 8) return;
    zug.zieht = true;
    const jetzt = sekunde(e);
    const bereich = el.querySelector('.zl-bereich');
    const [a, b] = zug.fenster;
    bereich.hidden = false;
    bereich.style.left = `${((Math.min(zug.start, jetzt) - a) / (b - a)) * 100}%`;
    bereich.style.width = `${(Math.abs(jetzt - zug.start) / (b - a)) * 100}%`;
  });
  welle.addEventListener('pointerup', (e) => {
    if (!zug) return;
    const ende = sekunde(e);
    const { start, zieht } = zug;
    zug = null;
    if (!zieht) {
      springe(el, start);
      return;
    }
    zustand.schleife = true;
    el.querySelector('[data-zl-schleife]').checked = true;
    setzeBereich(el, Math.min(start, ende), Math.max(start, ende));
    if (!zeitlupe.laeuft()) {
      zustand.stelle = zustand.von;
      zeichneStelle(el);
    }
  });
  welle.addEventListener('pointercancel', () => {
    zug = null;
    zeichneBereich(el);
  });
}

// Clips aus dem Riff-Recorder anbieten; ohne IndexedDB oder Clips bleibt es still.
async function zeigeClips(el, gewuenscht) {
  let clips = [];
  try {
    clips = await alleClips();
  } catch {
    /* Privatmodus: dann eben nur Dateien */
  }
  const platz = el.querySelector('.zl-clips');
  if (!platz) return;
  if (clips.length) {
    platz.innerHTML = `<p>${esc(t('wz_zeitlupe_clips'))}</p><p class="chip-zeile">${clips
      .map((c, i) => `<button type="button" class="chip chip-waehlbar" data-zl-clip="${i}"><i class="fa-solid fa-microphone" aria-hidden="true"></i> ${esc(c.name || t('wz_zeitlupe_clip_namenlos'))}</button>`)
      .join('')}</p>`;
    for (const knopf of platz.querySelectorAll('[data-zl-clip]')) {
      const clip = clips[Number(knopf.dataset.zlClip)];
      knopf.addEventListener('click', () => lade(el, clip.blob, clip.name || t('wz_zeitlupe_clip_namenlos')));
    }
  }
  if (!gewuenscht) return;
  const clip = clips.find((c) => c.id === gewuenscht);
  if (clip) lade(el, clip.blob, clip.name || t('wz_zeitlupe_clip_namenlos'));
  else melde(el, t('wz_zeitlupe_fehler_clip'));
}

export function renderWerkzeugZeitlupe(el, daten, query) {
  const besuch = !offen;
  offen = true;
  const prozent = Number(query?.get('tempo'));
  if (besuch && prozent >= 25 && prozent <= 125) zustand.prozent = Math.round(prozent / 5) * 5;
  el.innerHTML = `
    <article class="wz-werkzeug zl-werkzeug">
      ${landingHeroHtml('fa-hourglass-start', t('wz_zeitlupe_titel'), t('wz_zeitlupe_untertitel'), 'pf-teal', 'werkzeug:zeitlupe', t('kicker_werkzeug'))}
      <p><a class="chip" href="#/werkzeuge"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('wz_zurueck'))}</a></p>
      <section class="abschnitt zl-ablage">
        <h2 class="abschnitt-titel">${esc(t('wz_zeitlupe_aufnahme'))}</h2>
        <p>${esc(t('wz_zeitlupe_aufnahme_hinweis'))}</p>
        <p class="chip-zeile">
          <label class="knopf knopf-sekundaer datei-knopf"><i class="fa-solid fa-upload" aria-hidden="true"></i> ${esc(t('wz_zeitlupe_oeffnen'))}
            <input type="file" class="nur-sr" data-zl-datei accept="audio/*"></label>
          <button type="button" class="chip chip-waehlbar" data-zl-riff>${esc(t('wz_zeitlupe_riff'))}</button>
        </p>
        <div class="zl-clips"></div>
        <p class="leise">${esc(t('wz_zeitlupe_privat', { minuten: MAX_MINUTEN }))}</p>
        <p class="zl-status" role="status">${zustand.dauer ? esc(t('wz_zeitlupe_geoeffnet', { name: zustand.name, dauer: zeitText(zustand.dauer) })) : ''}</p>
      </section>
      <div class="zl-spieler"></div>
    </article>`;

  const ablage = el.querySelector('.zl-ablage');
  const feld = el.querySelector('[data-zl-datei]');
  feld.addEventListener('change', async () => {
    const datei = feld.files[0];
    if (!datei) return;
    await lade(el, datei, datei.name);
    feld.value = ''; // dieselbe Datei erneut wählen können
  });
  ablage.addEventListener('dragover', (e) => {
    e.preventDefault();
    ablage.classList.add('ziel');
  });
  ablage.addEventListener('dragleave', () => ablage.classList.remove('ziel'));
  ablage.addEventListener('drop', (e) => {
    e.preventDefault();
    ablage.classList.remove('ziel');
    const datei = e.dataTransfer.files[0];
    if (datei) lade(el, datei, datei.name);
  });
  el.querySelector('[data-zl-riff]').addEventListener('click', async () => {
    melde(el, t('wz_zeitlupe_laedt'));
    await aktiviere(); // wartet auch auf die Sample-Bank, sonst klänge das Riff synthetisch
    lade(el, await uebungsriff(), t('wz_zeitlupe_riff_name'));
  });

  if (zustand.dauer) zeigeSpieler(el);
  zeigeClips(el, besuch && query?.get('clip'));
  registriereAufraeumen(() => {
    offen = false;
    ladung += 1;
    stoppe(null);
  });
}
