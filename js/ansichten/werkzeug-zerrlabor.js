// Werkzeug: Zerr-Labor. Schickt ein Signal durch die Kennlinien aus
// data/zerrlabor-kennlinien.json (Hochpass → Kennlinie → Tiefpass) und macht die
// Unterschiede hörbar UND sichtbar — die Übertragungskurve wird als SVG gezeichnet,
// damit man den Zusammenhang zwischen Kurvenform und Klang sieht.
//
// Quelle wahlweise eine echte Gitarre (Standard), ein synthetisiertes Riff oder das
// Mikrofon/Instrument. Vergleichstaste gegen `kl_clean`.
//
// WARUM EINE ECHTE GITARRE: Ein Sägezahn hat keine Saitenresonanz, kein
// Plektrum-Geräusch und keinen Anschlag, der über die Zeit dunkler wird — auf so
// einem Signal klingt jede Kennlinie plausibel, und der Vergleich sagt nichts.
// Die Klangproben (assets/sounds/gitarre-*.wav, erzeugt von
// scripts/build_gitarrenprobe.mjs aus einem CC0-Bestand — siehe
// assets/sounds/HERKUNFT.txt) sind bewusst DIREKTSIGNAL ohne Verstärker: Das
// Werkzeug hängt seine eigene Zerre und Box dahinter — ein bereits verzerrtes
// Sample würde doppelt verzerrt und die Kennlinien wären nicht mehr
// auseinanderzuhalten.
//
// Aus fünf Einzeltönen baut die Ansicht mehrere CLIPS (s. u.). Ein einzelnes
// Signal reicht nicht: Intermodulation zeigt sich erst am Powerchord,
// Kompression erst am stehenden Ton, Anschlagsdynamik erst im Wechsel von
// weichem und hartem Schlag.
//
// Einstellungen sind flüchtiger, gerätelokaler Modul-State (wie patterns.js).
//
// PEGEL: Übersteuerung hebt den Pegel drastisch (LED-Kennlinie kommt auf RMS 1.35 heraus,
// fast das Dreifache von clean). Vor dem Ausgang sitzt deshalb ein fester
// DynamicsCompressor als Begrenzer plus ein Ausgangs-Gain — beides nicht abschaltbar.
// Die Übergabe nennt Pegelbegrenzung und Lautstärkehinweis ausdrücklich als Pflicht.

import { t } from '../i18n.js';
import { esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeKontext, istBereit } from '../audio/kontext.js';
import { baueKette, uebertragung } from '../audio/zerre.js';
import { baueBox } from '../audio/box.js';
import { CLIPS, baueBegrenzer, ladeProben, mikroQuelle, starteClip, starteRiff } from '../audio/gitarren-clips.js';
import { landingHeroHtml } from '../genre-inszenierung.js';

const zustand = {
  kennlinie: null,      // id; null = erste aus den Daten
  gain: 1,              // Faktor auf den Kennlinien-Gain
  filter: 1,            // Faktor auf Hoch-/Tiefpass
  quelle: 'gitarre',    // 'gitarre' | 'riff' | 'mikro'
  clip: 'chugs',        // id aus CLIPS; nur bei quelle === 'gitarre'
  laeuft: false,
  vergleich: false,     // true = kl_clean statt der gewählten Kennlinie
  box: null,            // id aus data/boxen.json; null = ohne Boxensimulation
};

let kette = null;
let boxKette = null;
let quelleNode = null;
let begrenzer = null;
let mikroStrom = null;

function kennlinien(daten) {
  return daten.zerrlabor?.kennlinien || [];
}

function gewaehlte(daten) {
  const liste = kennlinien(daten);
  if (!liste.length) return null;
  if (zustand.vergleich) return liste.find((k) => k.id === 'kl_clean') || liste[0];
  return liste.find((k) => k.id === zustand.kennlinie) || liste[0];
}

function boxen(daten) {
  return daten.boxen?.boxen || [];
}

function gewaehlteBox(daten) {
  return boxen(daten).find((b) => b.id === zustand.box) || null;
}

// --- Kurvenbild -----------------------------------------------------------
// Zeichnet y = f(x) über x ∈ [-1, 1]. Die Diagonale zeigt den unverzerrten
// Verlauf als Bezug: Wo die Kurve von ihr abweicht, entsteht Verzerrung.
function kurvenBild(kennlinie, gainFaktor) {
  const B = 240;
  const H = 240;
  const f = uebertragung(kennlinie, gainFaktor);
  const punkte = [];
  for (let i = 0; i <= 160; i++) {
    const x = (i / 160) * 2 - 1;
    const y = Math.max(-1.6, Math.min(1.6, f(x)));
    punkte.push(`${(((x + 1) / 2) * B).toFixed(1)},${((1 - (y + 1.6) / 3.2) * H).toFixed(1)}`);
  }
  const mitteY = ((1 - (0 + 1.6) / 3.2) * H).toFixed(1);
  const einsOben = ((1 - (1 + 1.6) / 3.2) * H).toFixed(1);
  const einsUnten = ((1 - (-1 + 1.6) / 3.2) * H).toFixed(1);
  return `
    <svg class="zerr-kurve" viewBox="0 0 ${B} ${H}" role="img"
         aria-label="${esc(t('zerrlabor_kurve_aria'))}" fill="none"
         stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <line x1="0" y1="${mitteY}" x2="${B}" y2="${mitteY}" stroke-width="1" opacity=".35"/>
      <line x1="${B / 2}" y1="0" x2="${B / 2}" y2="${H}" stroke-width="1" opacity=".35"/>
      <line x1="0" y1="${einsOben}" x2="${B}" y2="${einsOben}" stroke-width="1" opacity=".18" stroke-dasharray="4 4"/>
      <line x1="0" y1="${einsUnten}" x2="${B}" y2="${einsUnten}" stroke-width="1" opacity=".18" stroke-dasharray="4 4"/>
      <line x1="0" y1="${einsUnten}" x2="${B}" y2="${einsOben}" stroke-width="1.2" opacity=".3" stroke-dasharray="3 5"/>
      <polyline points="${punkte.join(' ')}" stroke-width="2.6"/>
    </svg>`;
}

// --- Audio ----------------------------------------------------------------
function gewaehlterClip() {
  return CLIPS.find((c) => c.id === zustand.clip) || CLIPS[0];
}

const MELDUNG = {
  mikro_fehlt: 'zerrlabor_mikro_fehlt',
  probe_fehlt: 'zerrlabor_probe_fehlt',
};

function stoppe() {
  if (quelleNode?.stop) quelleNode.stop();
  if (quelleNode?.disconnect) quelleNode.disconnect();
  quelleNode = null;
  if (mikroStrom) {
    for (const spur of mikroStrom.getTracks()) spur.stop();
    mikroStrom = null;
  }
  kette?.trenne();
  kette = null;
  boxKette?.trenne();
  boxKette = null;
  begrenzer?.trenne();
  begrenzer = null;
  zustand.laeuft = false;
}

async function starte(daten) {
  stoppe();
  const kl = gewaehlte(daten);
  if (!kl) return;
  const ctx = holeKontext();
  begrenzer = baueBegrenzer(ctx);
  kette = baueKette(ctx, kl, { gainFaktor: zustand.gain, filterFaktor: zustand.filter });
  // Box zwischen Kennlinie und Begrenzer — genau dort sitzt sie auch in echt:
  // Der Lautsprecher hört das verzerrte Signal, nicht umgekehrt. Ohne Box geht
  // es direkt weiter, damit der Vergleich „mit/ohne" nur EINE Sache ändert.
  const box = gewaehlteBox(daten);
  if (box) {
    boxKette = baueBox(ctx, box);
    kette.ausgang.connect(boxKette.eingang);
    boxKette.ausgang.connect(begrenzer.eingang);
  } else {
    kette.ausgang.connect(begrenzer.eingang);
  }

  if (zustand.quelle === 'mikro') {
    const mikro = await mikroQuelle(ctx).catch(() => null);
    if (!mikro) {
      stoppe();
      return 'mikro_fehlt';
    }
    mikroStrom = mikro.strom;
    quelleNode = mikro.knoten;
    quelleNode.connect(kette.eingang);
  } else if (zustand.quelle === 'gitarre') {
    // Ohne Netz (die Klangproben stehen bewusst nicht in der SW-Hülle) fällt das
    // Werkzeug auf das synthetische Riff zurück, statt stumm zu bleiben.
    const clip = gewaehlterClip();
    const proben = await ladeProben(ctx, clip).catch(() => null);
    if (!proben) {
      zustand.quelle = 'riff';
      quelleNode = starteRiff(ctx, kette.eingang);
      zustand.laeuft = true;
      return 'probe_fehlt';
    }
    quelleNode = starteClip(ctx, kette.eingang, clip, proben);
  } else {
    quelleNode = starteRiff(ctx, kette.eingang);
  }
  zustand.laeuft = true;
  return null;
}

// --- Rendern --------------------------------------------------------------
export function renderWerkzeugZerrlabor(el, daten) {
  const liste = kennlinien(daten);
  if (!liste.length) {
    el.innerHTML = `<article><p class="leise">${esc(t('zerrlabor_leer'))}</p></article>`;
    return;
  }
  if (!zustand.kennlinie) zustand.kennlinie = liste[0].id;
  const kl = gewaehlte(daten);
  const bereit = istBereit();

  const auswahl = liste
    .map((k) => {
      const aktiv = k.id === zustand.kennlinie && !zustand.vergleich;
      return `<button type="button" class="chip chip-waehlbar${aktiv ? ' chip-akzent' : ''}"
        data-kennlinie="${esc(k.id)}" aria-pressed="${aktiv}">${esc(k.name)}</button>`;
    })
    .join(' ');

  const kennwerte = kl.kennwerte || {};
  const werteZeile = [
    kennwerte.ausgangspegel_rms != null
      ? `<span class="chip">${esc(t('zerrlabor_pegel'))}: ${kennwerte.ausgangspegel_rms}</span>` : '',
    kennwerte.thd_1khz != null
      ? `<span class="chip">${esc(t('zerrlabor_thd'))}: ${Math.round(kennwerte.thd_1khz * 100)} %</span>` : '',
    kennwerte.anteil_geradzahlig
      ? `<span class="chip">${esc(t('zerrlabor_geradzahlig'))}: ${Math.round(kennwerte.anteil_geradzahlig * 100)} %</span>` : '',
  ].join(' ');

  el.innerHTML = `
    <article class="zerrlabor-seite">
      ${landingHeroHtml('fa-wave-square', t('zerrlabor_titel'), t('zerrlabor_untertitel'), 'pf-schiefer', 'zerrlabor')}

      <p class="zerr-warnung"><strong>${esc(t('zerrlabor_lautstaerke_titel'))}</strong>
        ${esc(t('zerrlabor_lautstaerke'))}</p>

      ${bereit ? '' : `<p><button type="button" class="knopf knopf-primaer" data-audio-an>${esc(t('wz_audio_aktivieren'))}</button></p>`}

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="zl-kennlinie-titel">${esc(t('zerrlabor_kennlinie'))}</h2>
        <p class="chip-zeile" role="group" aria-labelledby="zl-kennlinie-titel">${auswahl}</p>
        <div class="zerr-bild-zeile">
          ${kurvenBild(kl, zustand.gain)}
          <div class="zerr-beschreibung">
            <h3>${esc(kl.name)}</h3>
            <p>${esc(kl.beschreibung || '')}</p>
            <p class="leise"><code>${esc(kl.formel || '')}</code></p>
            ${werteZeile ? `<p class="chip-zeile">${werteZeile}</p>` : ''}
            <p class="leise">${esc(t('zerrlabor_signalweg'))}:
              ${kl.pre_hochpass_hz ? `${Math.round(kl.pre_hochpass_hz * zustand.filter)} Hz HP → ` : ''}
              ${esc(t('zerrlabor_kennlinie'))}
              ${kl.post_tiefpass_hz ? ` → ${Math.round(kl.post_tiefpass_hz * zustand.filter)} Hz TP` : ''}</p>
          </div>
        </div>
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="zl-box-titel">${esc(t('zerrlabor_box'))}</h2>
        <p class="chip-zeile" role="group" aria-labelledby="zl-box-titel">
          <button type="button" class="chip chip-waehlbar${zustand.box ? '' : ' chip-akzent'}" data-box="" aria-pressed="${!zustand.box}">${esc(t('zerrlabor_box_ohne'))}</button>
          ${boxen(daten)
            .map((b) => `<button type="button" class="chip chip-waehlbar${zustand.box === b.id ? ' chip-akzent' : ''}" data-box="${esc(b.id)}" aria-pressed="${zustand.box === b.id}">${esc(t('box_' + b.id))}</button>`)
            .join(' ')}
        </p>
        <p class="leise">${esc(gewaehlteBox(daten)?.hinweis?.de || t('zerrlabor_box_hinweis'))}</p>
        <p class="leise">${esc(t('zerrlabor_box_synthese'))}</p>
      </section>

      <section class="abschnitt">
        <h2 class="abschnitt-titel" id="zl-regler-titel">${esc(t('zerrlabor_regler'))}</h2>
        <p class="wz-feld">
          <label for="zl-gain">${esc(t('zerrlabor_gain'))}: <output id="zl-gain-wert">${zustand.gain.toFixed(2)}×</output></label>
          <input id="zl-gain" type="range" min="0.2" max="3" step="0.05" value="${zustand.gain}">
        </p>
        <p class="wz-feld">
          <label for="zl-filter">${esc(t('zerrlabor_filter'))}: <output id="zl-filter-wert">${zustand.filter.toFixed(2)}×</output></label>
          <input id="zl-filter" type="range" min="0.4" max="2.5" step="0.05" value="${zustand.filter}">
        </p>
        <!-- Quelle und Clip liegen beide unter „Regler“: Die Gruppe nennt die
             Überschrift UND ihren eigenen Namen, sonst hießen beide nur „Regler“. -->
        <p class="chip-zeile" role="group" aria-labelledby="zl-regler-titel zl-quelle-name">
          <span class="nur-sr" id="zl-quelle-name">${esc(t('zerrlabor_quelle_gruppe'))}</span>
          <button type="button" class="chip chip-waehlbar${zustand.quelle === 'gitarre' ? ' chip-akzent' : ''}" data-quelle="gitarre" aria-pressed="${zustand.quelle === 'gitarre'}">${esc(t('zerrlabor_quelle_gitarre'))}</button>
          <button type="button" class="chip chip-waehlbar${zustand.quelle === 'riff' ? ' chip-akzent' : ''}" data-quelle="riff" aria-pressed="${zustand.quelle === 'riff'}">${esc(t('zerrlabor_quelle_riff'))}</button>
          <button type="button" class="chip chip-waehlbar${zustand.quelle === 'mikro' ? ' chip-akzent' : ''}" data-quelle="mikro" aria-pressed="${zustand.quelle === 'mikro'}">${esc(t('zerrlabor_quelle_mikro'))}</button>
        </p>
        ${zustand.quelle === 'gitarre' ? `
        <p class="chip-zeile" role="group" aria-labelledby="zl-regler-titel zl-clip-name">
          <span class="nur-sr" id="zl-clip-name">${esc(t('zerrlabor_clip_gruppe'))}</span>
          ${CLIPS.map((c) => `<button type="button" class="chip chip-waehlbar${c.id === zustand.clip ? ' chip-akzent' : ''}"
            data-clip="${esc(c.id)}" aria-pressed="${c.id === zustand.clip}">${esc(t(`zerrlabor_clip_${c.id}`))}</button>`).join(' ')}
        </p>
        <p class="leise">${esc(t(`zerrlabor_clip_${gewaehlterClip().id}_text`))}</p>
        <p class="leise">${esc(t('zerrlabor_quelle_hinweis'))}</p>` : ''}
        ${zustand.quelle === 'mikro' ? `<p class="zerr-warnung">${esc(t('zerrlabor_kopfhoerer'))}</p>` : ''}
        <p class="chip-zeile">
          <button type="button" class="knopf knopf-primaer" data-start ${bereit ? '' : 'disabled'}>
            ${esc(zustand.laeuft ? t('zerrlabor_stopp') : t('zerrlabor_start'))}</button>
          <button type="button" class="knopf${zustand.vergleich ? ' knopf-primaer' : ''}" data-vergleich ${bereit ? '' : 'disabled'}>
            ${esc(t('zerrlabor_vergleich'))}</button>
        </p>
        <p class="leise" data-meldung aria-live="polite"></p>
      </section>
    </article>`;

  el.querySelector('[data-audio-an]')?.addEventListener('click', async () => {
    await aktiviere();
    renderWerkzeugZerrlabor(el, daten);
    el.querySelector('[data-start]')?.focus();
  });

  for (const knopf of el.querySelectorAll('[data-kennlinie]')) {
    knopf.addEventListener('click', async () => {
      zustand.kennlinie = knopf.dataset.kennlinie;
      zustand.vergleich = false;
      const lief = zustand.laeuft;
      if (lief) await starte(daten);
      renderWerkzeugZerrlabor(el, daten);
      el.querySelector(`[data-kennlinie="${CSS.escape(zustand.kennlinie)}"]`)?.focus();
    });
  }
  for (const knopf of el.querySelectorAll('[data-box]')) {
    knopf.addEventListener('click', async () => {
      zustand.box = knopf.dataset.box || null;
      // Läuft gerade Ton, wird die Kette neu gebaut — der ConvolverNode lässt
      // sich nicht im laufenden Betrieb umhängen, ohne zu knacken.
      if (zustand.laeuft) await starte(daten);
      renderWerkzeugZerrlabor(el, daten);
      el.querySelector(`[data-box="${CSS.escape(zustand.box || '')}"]`)?.focus();
    });
  }

  for (const knopf of el.querySelectorAll('[data-clip]')) {
    knopf.addEventListener('click', async () => {
      zustand.clip = knopf.dataset.clip;
      let fehler = null;
      // Der neue Clip braucht womöglich Töne, die noch nicht geladen sind —
      // starte() holt sie nach und fällt bei Misserfolg auf das Riff zurück.
      if (zustand.laeuft) fehler = await starte(daten);
      renderWerkzeugZerrlabor(el, daten);
      const m = el.querySelector('[data-meldung]');
      if (m && fehler) m.textContent = t(MELDUNG[fehler]);
      el.querySelector(`[data-clip="${CSS.escape(zustand.clip)}"]`)?.focus();
    });
  }

  for (const knopf of el.querySelectorAll('[data-quelle]')) {
    knopf.addEventListener('click', async () => {
      zustand.quelle = knopf.dataset.quelle;
      let fehler = null;
      if (zustand.laeuft) {
        fehler = await starte(daten);
        // Mikrofon abgelehnt: starte() hat abgebaut, also zurück auf die Quelle,
        // die immer geht. Bei der Klangprobe hat starte() schon selbst
        // umgeschaltet und spielt weiter.
        if (fehler === 'mikro_fehlt') zustand.quelle = 'riff';
      }
      renderWerkzeugZerrlabor(el, daten);
      const m = el.querySelector('[data-meldung]');
      if (m && fehler) m.textContent = t(MELDUNG[fehler]);
      el.querySelector(`[data-quelle="${CSS.escape(zustand.quelle)}"]`)?.focus();
    });
  }

  const gainRegler = el.querySelector('#zl-gain');
  gainRegler?.addEventListener('input', () => {
    zustand.gain = Number(gainRegler.value);
    el.querySelector('#zl-gain-wert').textContent = `${zustand.gain.toFixed(2)}×`;
    // Kurvenbild sofort mitziehen, ohne die ganze Ansicht neu zu zeichnen
    // (sonst verlöre der Regler beim Ziehen den Fokus).
    const bild = el.querySelector('.zerr-kurve');
    if (bild) bild.outerHTML = kurvenBild(gewaehlte(daten), zustand.gain);
    if (zustand.laeuft) starte(daten);
  });

  const filterRegler = el.querySelector('#zl-filter');
  filterRegler?.addEventListener('input', () => {
    zustand.filter = Number(filterRegler.value);
    el.querySelector('#zl-filter-wert').textContent = `${zustand.filter.toFixed(2)}×`;
    if (zustand.laeuft) starte(daten);
  });

  el.querySelector('[data-start]')?.addEventListener('click', async () => {
    let fehler = null;
    if (zustand.laeuft) stoppe();
    else fehler = await starte(daten);
    renderWerkzeugZerrlabor(el, daten);
    // NACH dem Neuzeichnen setzen und frisch abfragen: Die vorher gemerkte
    // Referenz zeigt auf ein Element, das innerHTML gerade ersetzt hat — die
    // Meldung stand dort und war im selben Atemzug wieder weg.
    if (fehler) {
      const m = el.querySelector('[data-meldung]');
      if (m) m.textContent = t(MELDUNG[fehler]);
    }
    el.querySelector('[data-start]')?.focus();
  });

  el.querySelector('[data-vergleich]')?.addEventListener('click', async () => {
    zustand.vergleich = !zustand.vergleich;
    if (zustand.laeuft) await starte(daten);
    renderWerkzeugZerrlabor(el, daten);
    el.querySelector('[data-vergleich]')?.focus();
  });

  // Beim Verlassen der Route alles abbauen — sonst liefe das Riff weiter und
  // ein offenes Mikrofon bliebe die ganze Sitzung offen.
  registriereAufraeumen(() => stoppe());
}
