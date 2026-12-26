// Werkzeug: Griffbrett. Zeigt Skalen, Akkorde und Intervalle auf dem Hals — in
// jeder Stimmung aus dem gemeinsamen Pool — und spielt sie über den Audio-Kern.
//
// Drei Schichten: Welche Töne wo liegen, rechnet js/griffbrett.js (DOM-frei).
// Den Hals zeichnet die eingecheckte Bibliothek vendor/fretzee. Diese Ansicht
// macht aus dem fertigen SVG ein Bedienelement (Tasten, Beschriftung, Töne).
//
// Stimmungen, Skalen, Akkorde und Intervalle kommen ALLE aus data/tunings.json —
// ein neuer Eintrag dort erscheint hier von selbst.

import { label, t, text } from '../i18n.js';
import { domaeneIcon, esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeAusgang, holeKontext, istBereit } from '../audio/kontext.js';
import { saite as saitenStimme } from '../audio/stimmen.js';
import { landingHeroHtml } from '../genre-inszenierung.js';
import { benenne, frequenzVonMidi, GRUNDTOENE, positionen, spielweg, tonklasse } from '../griffbrett.js';
import { nachArt } from './stimmungen.js';

// Art → Liste in tunings.json. Die Reihenfolge ist die der Chips.
const ARTEN = { skala: 'skalen', akkord: 'akkorde', intervall: 'intervalle' };

// Der ganze Hals endet am 12. Bund (ab da wiederholt er sich), eine Lage umfasst
// fünf Bünde. Lage 0 ist die offene Lage: leere Saiten plus vier Bünde. Höher als
// Bund 17 geht es nicht, weil die Gitarrenproben dort enden — darüber klänge
// jeder Ton nach hochgedrehter Aufnahme.
const HALS_ENDE = 12;
const LAGE_BREITE = 5;
const LAGE_MAX = 13;

const zustand = {
  stimmung: 'e_standard',
  grundton: 4, // E
  art: 'skala',
  eintrag: { skala: 'phrygisch', akkord: 'powerchord', intervall: 'tritonus' },
  beschriftung: 'stufe', // 'stufe' | 'ton'
  ausschnitt: 'hals', // 'hals' | 'lage'
  lage: 0,
};

// Die Bibliothek wird erst beim ersten Öffnen geholt; danach steht sie bereit
// und das Neuzeichnen läuft ohne Zwischenzustand.
let Fretboard = null;
let quellen = [];
let marken = [];
// Zählt Wiedergaben: Wer während des Audio-Starts wegnavigiert oder neu tippt,
// soll keinen alten Ton mehr hören.
let wiedergabe = 0;

const notenText = (name) => name.replace('#', '♯').replace(/b$/, '♭');

function eintraege(daten, art = zustand.art) {
  return daten.tunings?.[ARTEN[art]] || [];
}

function aktuell(daten) {
  const stimmungen = daten.tunings?.stimmungen || [];
  const stimmung = stimmungen.find((s) => s.id === zustand.stimmung) || stimmungen[0] || null;
  const liste = eintraege(daten);
  const eintrag = liste.find((e) => e.id === zustand.eintrag[zustand.art]) || liste[0] || null;
  if (!stimmung || !eintrag) return null;
  const [von, bis] = zustand.ausschnitt === 'hals' ? [0, HALS_ENDE] : [zustand.lage, zustand.lage + LAGE_BREITE - 1];
  const stellen = positionen({ saiten: stimmung.saiten, grundton: zustand.grundton, eintrag, von, bis });
  const benannt = benenne(zustand.grundton, eintrag);
  return { stimmung, eintrag, stellen, benannt, von, bis };
}

function titelText({ eintrag, benannt }) {
  const name = label(zustand.art, eintrag.id);
  const grundton = notenText(benannt.grundton);
  return t(zustand.art === 'intervall' ? 'wz_griffbrett_ueber' : 'wz_griffbrett_von', { name, grundton });
}

// --- Klang ------------------------------------------------------------------
function stoppe() {
  wiedergabe += 1;
  for (const q of quellen) {
    try { q.stop(); } catch { /* schon beendet */ }
  }
  quellen = [];
  marken.forEach(clearTimeout);
  marken = [];
}

async function spiele(el, folge, instrument) {
  stoppe();
  const meine = wiedergabe;
  el.querySelectorAll('.griffbrett-ton.jetzt').forEach((g) => g.classList.remove('jetzt'));
  if (!istBereit()) await aktiviere();
  if (meine !== wiedergabe || !el.isConnected || !istBereit()) return;
  const tor = el.querySelector('.wz-audio-tor');
  if (tor) tor.hidden = true;
  const ctx = holeKontext();
  const start = ctx.currentTime + 0.03;
  for (const { stelle, zeit, dauer, klang, pegel } of folge) {
    quellen.push(...saitenStimme(ctx, holeAusgang(), start + zeit, {
      frequenz: frequenzVonMidi(stelle.midi), instrument, klang, dauer, pegel,
    }));
    const marke = el.querySelector(`[data-stelle="${stelle.saite}:${stelle.bund}"]`);
    marken.push(setTimeout(() => marke?.classList.add('jetzt'), (0.03 + zeit) * 1000));
    marken.push(setTimeout(() => marke?.classList.remove('jetzt'), (0.03 + zeit + Math.min(dauer, 1.2)) * 1000));
  }
}

// Skalen laufen verzerrt nacheinander — so klingt ein Riff. Akkorde und
// Intervalle clean und zusammen: verzerrt verschwämme genau die Reibung, um die
// es geht. Beim Intervall erst nacheinander, dann zusammen.
function folgeFuer(weg) {
  const zusammen = (ab) => weg.map((stelle) => ({
    stelle, zeit: ab, dauer: 1.9, klang: 'clean', pegel: 0.6 / Math.sqrt(Math.max(1, weg.length)),
  }));
  if (zustand.art === 'akkord') return zusammen(0);
  const einzeln = (abstand, klang) => weg.map((stelle, i) => ({
    stelle, zeit: i * abstand, dauer: abstand * 1.25, klang, pegel: 0.5,
  }));
  if (zustand.art === 'intervall') return [...einzeln(0.55, 'clean'), ...zusammen(weg.length * 0.55 + 0.1)];
  return einzeln(0.3, 'zerre');
}

// --- Hals zeichnen ------------------------------------------------------------
async function zeichneHals(el, stand) {
  const feld = el.querySelector('.griffbrett-hals');
  if (!Fretboard) {
    try {
      ({ Fretboard } = await import('../../vendor/fretzee/fretzee.js'));
    } catch (fehler) {
      console.warn('Griffbrett: Zeichenbibliothek nicht ladbar', fehler);
      if (feld.isConnected) feld.innerHTML = `<p class="leise">${esc(t('wz_griffbrett_ladefehler'))}</p>`;
      return;
    }
    if (!feld.isConnected) return; // inzwischen neu gezeichnet oder weg
  }
  const { stimmung, stellen, von, bis } = stand;
  const start = Math.max(1, von);
  const brett = new Fretboard({
    stringCount: stimmung.saiten.length,
    startFret: start,
    fretCount: bis - start + 1,
    stringSpacing: 36,
    fretSpacing: 52,
    stringThickness: 0.7,
    fretThickness: 2,
    reserveNutClearance: von === 0,
    tuning: stimmung.saiten.map((n) => notenText(n.replace(/-?\d+$/, ''))),
    fingerings: stellen.map((p) => ({
      string: p.saite,
      fret: p.bund,
      text: zustand.beschriftung === 'ton' ? notenText(p.name) : p.stufe,
    })),
  });
  const svg = brett.render();
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', t('wz_griffbrett_aria', { titel: titelText(stand), stimmung: label('stimmung', stimmung.id) }));
  for (const gruppe of svg.querySelectorAll(':scope > g:not(.fretzee-fingerings)')) gruppe.setAttribute('aria-hidden', 'true');
  if (von === 0) svg.classList.add('mit-sattel');

  for (const p of stellen) {
    const g = svg.querySelector(`.fretzee-fingering-s${p.saite}-f${p.bund}`);
    if (!g) continue;
    // Leere Saiten zeichnet die Bibliothek nur als Text — hier bekommen sie
    // denselben Kreis wie alle anderen, sonst fehlte dort die Grundton-Marke.
    if (!g.querySelector('circle')) {
      const schrift = g.querySelector('text');
      const kreis = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      kreis.setAttribute('cx', schrift.getAttribute('x'));
      kreis.setAttribute('cy', schrift.getAttribute('y'));
      kreis.setAttribute('r', '14.4');
      kreis.setAttribute('class', 'fretzee-fingering-circle');
      g.prepend(kreis);
    }
    g.classList.add('griffbrett-ton');
    if (p.halbton === 0) g.classList.add('grundton');
    g.dataset.stelle = `${p.saite}:${p.bund}`;
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '-1');
    g.setAttribute('aria-label', t(p.bund === 0 ? 'wz_griffbrett_ton_leer_aria' : 'wz_griffbrett_ton_aria', {
      ton: notenText(p.name), stufe: p.stufe, saite: p.saite, bund: p.bund,
    }));
  }
  feld.replaceChildren(svg);
  verdrahteHals(el, svg, stand);
}

// Der Hals ist EIN Tabstopp; die Pfeiltasten laufen darin von Ton zu Ton (links/
// rechts auf der Saite, hoch/runter zum nächstgelegenen Bund der Nachbarsaite).
function verdrahteHals(el, svg, { stellen, stimmung }) {
  const knoten = (p) => svg.querySelector(`[data-stelle="${p.saite}:${p.bund}"]`);
  const stelleVon = (g) => stellen.find((p) => `${p.saite}:${p.bund}` === g.dataset.stelle);
  const instrument = stimmung.instrument === 'bass' ? 'bass' : 'gitarre';
  const spieleTon = (p) => spiele(el, [{ stelle: p, zeit: 0, dauer: 1.6, klang: 'zerre', pegel: 0.5 }], instrument);
  const erster = [...stellen].filter((p) => p.halbton === 0).sort((a, b) => a.midi - b.midi)[0] || stellen[0];
  if (erster) knoten(erster)?.setAttribute('tabindex', '0');

  svg.addEventListener('click', (e) => {
    const g = e.target.closest('.griffbrett-ton');
    if (g) spieleTon(stelleVon(g));
  });
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('.griffbrett-ton');
    if (!g) return;
    const jetzt = stelleVon(g);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      spieleTon(jetzt);
      return;
    }
    const naechster = (liste, bund) => liste.sort((a, b) => Math.abs(a.bund - bund) - Math.abs(b.bund - bund))[0];
    const ziel = {
      ArrowRight: () => naechster(stellen.filter((p) => p.saite === jetzt.saite && p.bund > jetzt.bund), jetzt.bund),
      ArrowLeft: () => naechster(stellen.filter((p) => p.saite === jetzt.saite && p.bund < jetzt.bund), jetzt.bund),
      ArrowUp: () => naechster(stellen.filter((p) => p.saite === jetzt.saite - 1), jetzt.bund),
      ArrowDown: () => naechster(stellen.filter((p) => p.saite === jetzt.saite + 1), jetzt.bund),
    }[e.key]?.();
    if (!ziel) return;
    e.preventDefault();
    g.setAttribute('tabindex', '-1');
    const neu = knoten(ziel);
    neu.setAttribute('tabindex', '0');
    neu.focus();
  });
}

// --- Vorbelegung ----------------------------------------------------------------
// ?stimmung=drop_c&grundton=C&skala=phrygisch (oder akkord=/intervall=),
// instrument=bass wählt die erste passende Stimmung, lage=5 eine Fünf-Bund-Lage.
function wendePresetAn(query, daten) {
  if (!query) return;
  const stimmungen = daten.tunings?.stimmungen || [];
  const instrument = query.get('instrument');
  if (instrument && stimmungen.find((s) => s.id === zustand.stimmung)?.instrument !== instrument) {
    const erste = stimmungen.find((s) => s.instrument === instrument);
    if (erste) zustand.stimmung = erste.id;
  }
  const stimmung = query.get('stimmung');
  if (stimmungen.some((s) => s.id === stimmung)) zustand.stimmung = stimmung;
  const grundton = tonklasse(query.get('grundton'));
  if (grundton != null) zustand.grundton = grundton;
  for (const art of Object.keys(ARTEN)) {
    const id = query.get(art);
    if (id && eintraege(daten, art).some((e) => e.id === id)) {
      zustand.art = art;
      zustand.eintrag[art] = id;
    }
  }
  const lage = query.get('lage');
  if (lage != null && /^\d+$/.test(lage)) {
    zustand.ausschnitt = 'lage';
    zustand.lage = Math.min(LAGE_MAX, Number(lage));
  }
}

// --- Ansicht ----------------------------------------------------------------------
const chip = (name, wert, aktiv, inhalt) =>
  `<button type="button" class="chip chip-waehlbar ${aktiv ? 'chip-akzent' : ''}" data-${name}="${esc(wert)}" aria-pressed="${aktiv}">${inhalt}</button>`;

function lageText() {
  return zustand.lage === 0
    ? t('wz_griffbrett_lage_offen')
    : t('wz_griffbrett_lage_bund', { von: zustand.lage, bis: zustand.lage + LAGE_BREITE - 1 });
}

export function renderWerkzeugGriffbrett(el, daten, query) {
  wendePresetAn(query, daten);
  stoppe();
  const stand = aktuell(daten);
  const kopf = `
      ${landingHeroHtml('fa-guitar', t('wz_griffbrett_titel'), t('wz_griffbrett_untertitel'), 'pf-teal', 'werkzeug:griffbrett', t('kicker_werkzeug'))}
      <p><a class="chip" href="#/werkzeuge"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('wz_zurueck'))}</a></p>`;
  if (!stand) {
    el.innerHTML = `<article class="wz-werkzeug">${kopf}<p class="leise">${esc(t('wz_griffbrett_leer'))}</p></article>`;
    return;
  }
  const { stimmung, eintrag, benannt } = stand;
  const instrument = stimmung.instrument;
  const stimmungen = (daten.tunings.stimmungen || []).filter((s) => s.instrument === instrument);

  const grundtonChips = GRUNDTOENE.map((namen, i) =>
    chip('grundton', String(i), i === zustand.grundton, esc(namen.map(notenText).join('/')))).join(' ');
  const artChips = Object.keys(ARTEN).map((art) =>
    chip('art', art, art === zustand.art, esc(t('wz_griffbrett_art_' + art)))).join(' ');
  const eintragChips = eintraege(daten).map((e) =>
    chip('eintrag', e.id, e.id === eintrag.id, esc(label(zustand.art, e.id)))).join(' ');
  const instrumentChips = ['gitarre', 'bass'].map((i) =>
    chip('instrument', i, i === instrument, `${domaeneIcon(i)} ${esc(label('domaene', i))}`)).join(' ');
  const stimmungsOptionen = nachArt(stimmungen).map((g) => `
        <optgroup label="${esc(label('stimmungsart', g.art))}">${g.eintraege.map((s) =>
          `<option value="${esc(s.id)}" ${s.id === stimmung.id ? 'selected' : ''}>${esc(label('stimmung', s.id))}</option>`).join('')}</optgroup>`).join('');

  const toene = [...benannt.stufen].map(([halbton, stufe]) =>
    `<li><strong>${esc(notenText(benannt.namen.get(halbton)))}</strong> <span class="leise">${esc(stufe)}</span></li>`).join('');
  const genres = (eintrag.genres || []).map((g) =>
    `<a class="chip" href="#/pfad/stil/${esc(g)}">${esc(label('stil', g))}</a>`).join(' ');
  const hinweis = text(eintrag.hinweis);

  el.innerHTML = `
    <article class="wz-werkzeug wz-griffbrett">
      ${kopf}

      <div class="wz-audio-tor" ${istBereit() ? 'hidden' : ''}>
        <p class="leise">${esc(t('wz_audio_hinweis'))}</p>
        <button type="button" class="knopf knopf-primaer wz-audio-aktivieren">
          <i class="fa-solid fa-volume-high" aria-hidden="true"></i> ${esc(t('wz_audio_aktivieren'))}
        </button>
      </div>

      <section class="abschnitt">
        <h2 class="abschnitt-titel">${esc(t('wz_griffbrett_auswahl'))}</h2>
        <div class="wz-feld" role="group" aria-label="${esc(t('wz_griffbrett_art'))}"><p class="chip-zeile">${artChips}</p></div>
        <div class="wz-feld" role="group" aria-label="${esc(t('wz_griffbrett_art_' + zustand.art))}"><p class="chip-zeile">${eintragChips}</p></div>
        <div class="wz-feld" role="group" aria-labelledby="griffbrett-grundton">
          <span class="wz-feld-titel" id="griffbrett-grundton">${esc(t('wz_griffbrett_grundton'))}</span>
          <p class="chip-zeile">${grundtonChips}</p>
        </div>
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel griffbrett-titel" aria-live="polite">${esc(titelText(stand))}</h2>
        <div class="griffbrett-hals ${zustand.ausschnitt === 'hals' ? 'griffbrett-lang' : ''}"></div>
        <p class="griffbrett-legende leise">
          <span><span class="griffbrett-punkt grundton" aria-hidden="true"></span> ${esc(t('wz_griffbrett_legende_grundton'))}</span>
          <span><span class="griffbrett-punkt" aria-hidden="true"></span> ${esc(t('wz_griffbrett_legende_ton'))}</span>
        </p>
        <p class="chip-zeile">
          <button type="button" class="knopf knopf-primaer" data-abspielen>
            <i class="fa-solid fa-play" aria-hidden="true"></i> ${esc(t('wz_griffbrett_abspielen'))}
          </button>
          ${chip('beschriftung', 'stufe', zustand.beschriftung === 'stufe', esc(t('wz_griffbrett_stufen')))}
          ${chip('beschriftung', 'ton', zustand.beschriftung === 'ton', esc(t('wz_griffbrett_toene')))}
        </p>
        <ul class="griffbrett-toene" aria-label="${esc(t('wz_griffbrett_toene_aria'))}">${toene}</ul>
        ${hinweis ? `<p>${esc(hinweis)}</p>` : ''}
        ${genres ? `<p class="chip-zeile">${genres}</p>` : ''}
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel">${esc(t('wz_griffbrett_ansicht'))}</h2>
        <p class="chip-zeile">
          ${chip('ausschnitt', 'hals', zustand.ausschnitt === 'hals', esc(t('wz_griffbrett_hals', { bis: HALS_ENDE })))}
          ${chip('ausschnitt', 'lage', zustand.ausschnitt === 'lage', esc(t('wz_griffbrett_lage')))}
        </p>
        <div class="wz-feld" ${zustand.ausschnitt === 'lage' ? '' : 'hidden'}>
          <label for="griffbrett-lage"><span>${esc(t('wz_griffbrett_lage_waehlen'))}: <output for="griffbrett-lage">${esc(lageText())}</output></span>
            <input id="griffbrett-lage" type="range" min="0" max="${LAGE_MAX}" step="1" value="${zustand.lage}" aria-valuetext="${esc(lageText())}">
          </label>
        </div>
        <p class="chip-zeile">${instrumentChips}</p>
        <div class="wz-feld">
          <label for="griffbrett-stimmung">${esc(t('wz_griffbrett_stimmung'))}
            <select id="griffbrett-stimmung">${stimmungsOptionen}</select>
          </label>
        </div>
        <p class="leise">${esc(t('wz_griffbrett_hinweis'))}</p>
      </section>
    </article>`;

  verdrahte(el, daten, stand);
  zeichneHals(el, stand);
  registriereAufraeumen(stoppe);
}

function verdrahte(el, daten, { stimmung }) {
  // Neu zeichnen und den Fokus auf das bediente Element zurückholen.
  const neu = (fokus) => {
    renderWerkzeugGriffbrett(el, daten);
    el.querySelector(fokus)?.focus({ preventScroll: true });
  };
  const beiKlick = (name, setze) => {
    for (const knopf of el.querySelectorAll(`button[data-${name}]`)) {
      knopf.addEventListener('click', () => {
        const wert = knopf.dataset[name];
        setze(wert);
        neu(`button[data-${name}="${CSS.escape(wert)}"]`);
      });
    }
  };
  beiKlick('grundton', (w) => { zustand.grundton = Number(w); });
  beiKlick('art', (w) => { zustand.art = w; });
  beiKlick('eintrag', (w) => { zustand.eintrag[zustand.art] = w; });
  beiKlick('beschriftung', (w) => { zustand.beschriftung = w; });
  beiKlick('ausschnitt', (w) => { zustand.ausschnitt = w; });
  beiKlick('instrument', (w) => {
    if (w === stimmung.instrument) return;
    zustand.stimmung = (daten.tunings.stimmungen || []).find((s) => s.instrument === w)?.id || zustand.stimmung;
  });

  el.querySelector('#griffbrett-stimmung').addEventListener('change', (e) => {
    zustand.stimmung = e.target.value;
    neu('#griffbrett-stimmung');
  });
  // Beim Ziehen nur den Hals neu zeichnen — ein Neu-Rendern der Ansicht risse
  // den Regler unter dem Finger weg.
  const regler = el.querySelector('#griffbrett-lage');
  regler.addEventListener('input', () => {
    stoppe();
    zustand.lage = Number(regler.value);
    regler.setAttribute('aria-valuetext', lageText());
    el.querySelector('output[for="griffbrett-lage"]').textContent = lageText();
    zeichneHals(el, aktuell(daten));
  });

  el.querySelector('.wz-audio-aktivieren').addEventListener('click', async () => {
    await aktiviere();
    if (istBereit() && el.isConnected) el.querySelector('.wz-audio-tor')?.setAttribute('hidden', '');
  });
  el.querySelector('[data-abspielen]').addEventListener('click', () => {
    const jetzt = aktuell(daten); // der Regler kann den Ausschnitt verschoben haben
    spiele(el, folgeFuer(spielweg(jetzt.stellen, jetzt.eintrag)), stimmung.instrument === 'bass' ? 'bass' : 'gitarre');
  });
}
