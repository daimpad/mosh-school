// Werkzeug: Verstärker. Schickt eine unverzerrte Gitarre durch neuronale Aufnahmen
// echter Verstärker (js/audio/verstaerker.js) und eine Box (js/audio/box.js) — als
// Klangbeispiel oder mit dem eigenen Instrument am Audio-Interface.
//
// Die Verstärker heißen nach ihrem Klang, nicht nach Marken (Regel wie bei den
// Zerrtypen); was aufgenommen wurde, steht in assets/verstaerker/HERKUNFT.md.
//
// Einstellungen sind flüchtiger Modul-State. #/werkzeug/verstaerker?amp=<id> wählt vor.

import { t, text } from '../i18n.js';
import { esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeKontext, istBereit } from '../audio/kontext.js';
import { baueVerstaerker } from '../audio/verstaerker.js';
import { baueBox } from '../audio/box.js';
import { CLIPS, baueBegrenzer, ladeProben, mikroQuelle, starteClip } from '../audio/gitarren-clips.js';
import { landingHeroHtml } from '../genre-inszenierung.js';

const zustand = {
  amp: 'modern', // null = Direktsignal
  box: 'box_412_geschlossen', // null = ohne Box
  gain: 0, // dB vor dem Verstärker
  quelle: 'clip', // 'clip' | 'eigen'
  clip: 'chugs',
};

let lauf = null; // { verstaerker, box, begrenzer, quelle, strom }
let auftrag = 0; // zählt Starts und Stopps: Ein überholter Start baut sich selbst ab

const amps = (daten) => daten.verstaerker?.verstaerker || [];
const boxen = (daten) => (daten.boxen?.boxen || []).filter((b) => b.instrument === 'gitarre');
const aktiverAmp = (daten) => amps(daten).find((a) => a.id === zustand.amp) || null;

function stoppeQuelle(l) {
  l.quelle?.stop?.();
  l.quelle?.disconnect?.();
  l.quelle = null;
  for (const spur of l.strom?.getTracks() || []) spur.stop();
  l.strom = null;
}

function raeumeAb(l) {
  stoppeQuelle(l);
  l.verstaerker?.trenne();
  l.box?.trenne();
  l.begrenzer?.trenne();
}

function stoppe() {
  auftrag += 1;
  if (lauf) raeumeAb(lauf);
  lauf = null;
}

function haengeBoxEin(l, daten) {
  l.verstaerker.ausgang.disconnect();
  l.box?.trenne();
  const box = boxen(daten).find((b) => b.id === zustand.box);
  l.box = box ? baueBox(holeKontext(), box) : null;
  if (l.box) {
    l.verstaerker.ausgang.connect(l.box.eingang);
    l.box.ausgang.connect(l.begrenzer.eingang);
  } else {
    l.verstaerker.ausgang.connect(l.begrenzer.eingang);
  }
}

async function haengeQuelleEin(l) {
  const ctx = holeKontext();
  stoppeQuelle(l);
  if (zustand.quelle === 'eigen') {
    const eigen = await mikroQuelle(ctx).catch(() => {
      throw new Error('kein-eingang');
    });
    l.strom = eigen.strom;
    l.quelle = eigen.knoten;
    l.quelle.connect(l.verstaerker.eingang);
    return;
  }
  const clip = CLIPS.find((c) => c.id === zustand.clip);
  const proben = await ladeProben(ctx, clip);
  l.quelle = starteClip(ctx, l.verstaerker.eingang, clip, proben);
}

async function ladeAmp(l, daten) {
  const amp = aktiverAmp(daten);
  await l.verstaerker.lade(amp?.datei || null);
  l.verstaerker.setzePegel(amp?.ausgleich ?? 1.5); // das Direktsignal ist leiser
}

// Startet die ganze Kette. Liefert false, wenn der Start inzwischen überholt ist.
async function starte(daten) {
  stoppe();
  const meiner = auftrag;
  const l = {};
  try {
    const ctx = holeKontext();
    // Grober Zeiger = Telefon oder Tablet: die kleine Fassung des Modells.
    const sparsam = window.matchMedia('(pointer: coarse)').matches;
    l.verstaerker = await baueVerstaerker(ctx, { sparsam });
    l.verstaerker.setzeGain(zustand.gain);
    await ladeAmp(l, daten);
    l.begrenzer = baueBegrenzer(ctx);
    haengeBoxEin(l, daten);
    await haengeQuelleEin(l);
  } catch (fehler) {
    raeumeAb(l);
    throw fehler;
  }
  if (meiner !== auftrag) {
    raeumeAb(l);
    return false;
  }
  lauf = l;
  return true;
}

function fehlerText(fehler) {
  if (fehler.message === 'kein-eingang') return t('wz_verstaerker_kein_eingang');
  if (fehler.message === 'kein-audioworklet') return t('wz_verstaerker_kein_worklet');
  return t('wz_verstaerker_nicht_geladen');
}

const wahl = (name, id, aktiv, beschriftung) => `<button type="button" class="chip chip-waehlbar${aktiv ? ' chip-akzent' : ''}" data-${name}="${esc(id || '')}" aria-pressed="${aktiv}">${esc(beschriftung)}</button>`;

export function renderWerkzeugVerstaerker(el, daten, query) {
  stoppe();
  const wunsch = query?.get('amp');
  if (amps(daten).some((a) => a.id === wunsch)) zustand.amp = wunsch;
  const bereit = istBereit();

  el.innerHTML = `
    <article class="wz-werkzeug verstaerker-seite">
      ${landingHeroHtml('fa-volume-high', t('wz_verstaerker_titel'), t('wz_verstaerker_untertitel'), 'pf-teal', 'werkzeug:verstaerker', t('kicker_werkzeug'))}
      <p><a class="chip" href="#/werkzeuge"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('wz_zurueck'))}</a></p>

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="vs-quelle">${esc(t('wz_verstaerker_spielen'))}</h2>
        <p class="chip-zeile" role="group" aria-labelledby="vs-quelle">
          ${CLIPS.map((c) => wahl('quelle', c.id, zustand.quelle === 'clip' && zustand.clip === c.id, t('zerrlabor_clip_' + c.id))).join(' ')}
          ${wahl('quelle', 'eigen', zustand.quelle === 'eigen', t('wz_verstaerker_eigen'))}
        </p>
        <p class="zerr-warnung" data-eigen-text ${zustand.quelle === 'eigen' ? '' : 'hidden'}>${esc(t('wz_verstaerker_eigen_text'))}</p>
        <p class="leise">${esc(t('wz_verstaerker_leise'))}</p>
        <p>
          <button type="button" class="knopf knopf-primaer" data-start aria-pressed="false">
            <i class="fa-solid fa-play" aria-hidden="true"></i> <span>${esc(t('wz_start'))}</span>
          </button>
        </p>
        <p class="leise" role="status" aria-live="polite" data-meldung>${bereit ? '' : esc(t('wz_verstaerker_erstes_mal'))}</p>
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="vs-amp">${esc(t('wz_verstaerker_amp'))}</h2>
        <p class="chip-zeile" role="group" aria-labelledby="vs-amp">
          ${amps(daten).map((a) => wahl('amp', a.id, a.id === zustand.amp, text(a.name))).join(' ')}
          ${wahl('amp', '', !zustand.amp, t('wz_verstaerker_direkt'))}
        </p>
        <p data-amp-text></p>
        <p class="wz-feld">
          <label for="vs-gain">${esc(t('zerrlabor_gain'))}: <output id="vs-gain-wert"></output></label>
          <input id="vs-gain" type="range" min="-30" max="12" step="1" value="${zustand.gain}">
        </p>
        <p class="leise">${esc(t('wz_verstaerker_gain_text'))}</p>
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="vs-box">${esc(t('zerrlabor_box'))}</h2>
        <p class="chip-zeile" role="group" aria-labelledby="vs-box">
          ${boxen(daten).map((b) => wahl('box', b.id, b.id === zustand.box, t('box_' + b.id))).join(' ')}
          ${wahl('box', '', !zustand.box, t('zerrlabor_box_ohne'))}
        </p>
        <p class="leise" data-box-text></p>
      </section>

      <p class="leise">${esc(t('wz_verstaerker_wie'))}</p>
      <p class="leise">${esc(t('wz_verstaerker_quelle'))}</p>
    </article>`;

  const startKnopf = el.querySelector('[data-start]');
  const melde = (satz) => {
    el.querySelector('[data-meldung]').textContent = satz;
  };
  const zeigeLauf = (an) => {
    startKnopf.setAttribute('aria-pressed', String(an));
    startKnopf.querySelector('i').className = `fa-solid ${an ? 'fa-stop' : 'fa-play'}`;
    startKnopf.querySelector('span').textContent = an ? t('wz_stopp') : t('wz_start');
  };
  const zeigeWahl = () => {
    const amp = aktiverAmp(daten);
    el.querySelector('[data-amp-text]').textContent = amp ? text(amp.text) : t('wz_verstaerker_direkt_text');
    el.querySelector('[data-box-text]').textContent = zustand.box
      ? text(boxen(daten).find((b) => b.id === zustand.box)?.hinweis)
      : t('wz_verstaerker_box_ohne_text');
    el.querySelector('#vs-gain-wert').textContent = `${zustand.gain > 0 ? '+' : ''}${zustand.gain} dB`;
    el.querySelector('[data-eigen-text]').hidden = zustand.quelle !== 'eigen';
    const aktiv = {
      amp: zustand.amp || '',
      box: zustand.box || '',
      quelle: zustand.quelle === 'eigen' ? 'eigen' : zustand.clip,
    };
    for (const [name, id] of Object.entries(aktiv)) {
      for (const k of el.querySelectorAll(`[data-${name}]`)) {
        const an = k.dataset[name] === id;
        k.classList.toggle('chip-akzent', an);
        k.setAttribute('aria-pressed', String(an));
      }
    }
  };
  // Alles, was laden kann, läuft hierdurch: Fehler enden in einer Meldung und im Stopp.
  const versuche = async (tun) => {
    try {
      await tun();
    } catch (fehler) {
      stoppe();
      if (!el.contains(startKnopf)) return;
      zeigeLauf(false);
      melde(fehlerText(fehler));
    }
  };

  // Auch während des Ladens „an“: Wer dann umschaltet, startet mit der neuen Wahl neu.
  const laeuftAn = () => startKnopf.getAttribute('aria-pressed') === 'true';
  const neu = async () => {
    if (await starte(daten)) melde('');
  };

  startKnopf.addEventListener('click', () => versuche(async () => {
    if (laeuftAn()) {
      stoppe();
      zeigeLauf(false);
      melde('');
      return;
    }
    zeigeLauf(true);
    melde(t('wz_verstaerker_laedt'));
    await aktiviere();
    if (laeuftAn()) await neu();
  }));

  for (const k of el.querySelectorAll('[data-amp]')) {
    k.addEventListener('click', () => versuche(async () => {
      zustand.amp = k.dataset.amp || null;
      zeigeWahl();
      if (lauf) await ladeAmp(lauf, daten);
      else if (laeuftAn()) await neu();
    }));
  }
  for (const k of el.querySelectorAll('[data-box]')) {
    k.addEventListener('click', () => {
      zustand.box = k.dataset.box || null;
      zeigeWahl();
      if (lauf) haengeBoxEin(lauf, daten);
      else if (laeuftAn()) versuche(neu);
    });
  }
  for (const k of el.querySelectorAll('[data-quelle]')) {
    k.addEventListener('click', () => versuche(async () => {
      const eigen = k.dataset.quelle === 'eigen';
      zustand.quelle = eigen ? 'eigen' : 'clip';
      if (!eigen) zustand.clip = k.dataset.quelle;
      zeigeWahl();
      if (laeuftAn()) await neu();
    }));
  }
  const gain = el.querySelector('#vs-gain');
  gain.addEventListener('input', () => {
    zustand.gain = Number(gain.value);
    zeigeWahl();
    lauf?.verstaerker.setzeGain(zustand.gain);
  });

  zeigeWahl();
  registriereAufraeumen(stoppe);
}
