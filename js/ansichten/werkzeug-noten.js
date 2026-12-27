// Werkzeug: Noten & Guitar Pro. Öffnet eine Guitar-Pro- oder MusicXML-Datei vom
// eigenen Gerät, zeigt sie als Noten und Tabulatur und spielt sie mit den Klängen
// der App — im eigenen Tempo, taktweise in Schleife, einzelne Spuren stumm.
//
// Drei Schichten: vendor/alphatab liest die Datei und zeichnet. js/partitur.js
// rechnet daraus den Zeitplan (DOM-frei). Hier stehen Bedienung und Klang; das
// Timing trägt der gemeinsame Scheduler, die Töne die gemeinsamen Stimmen.
//
// Die Datei verlässt das Gerät nicht und wird nirgends gespeichert — auch nicht
// lokal. Wer die Seite neu lädt, öffnet sie erneut.
//
// alphaTab setzt in längere Stücke den Hinweis „♪ alphaTab.net“. Er muss sichtbar
// bleiben (Bedingung des Projekts) — nicht überdecken, ausblenden, beschneiden.

import { label, t } from '../i18n.js';
import { esc, registriereAufraeumen } from '../oberflaeche.js';
import { aktiviere, holeAusgang, holeKontext, istBereit } from '../audio/kontext.js';
import { erzeugeScheduler } from '../audio/scheduler.js';
import * as stimmen from '../audio/stimmen.js';
import { landingHeroHtml } from '../genre-inszenierung.js';
import { frequenzVonMidi, midiVon } from '../griffbrett.js';
import { baueAblauf, bereichsFenster, ersteSpur, saitenZeile, schritteIm, stimmeFuer } from '../partitur.js';

const MAX_BYTES = 20 * 1024 * 1024;
const SCHRIFTORDNER = 'vendor/alphatab/';

const zustand = {
  score: null,
  ablauf: null,
  name: '', // Dateiname, leer = eingebautes Beispiel
  spur: 0,
  stumm: new Set(),
  darstellung: 'beides', // 'beides' | 'tab'
  prozent: 100,
  loop: true,
  klick: false,
  von: 0,
  bis: 0,
};

let at = null; // alphaTab-Modul, erst beim Öffnen geladen
let api = null;
let lauf = null; // { sched, bus, timer }
let themaHorcher = null;

// Beispiel beim ersten Öffnen: ein eigenes, generisches Übungsstück, kein
// fremder Song (dieselbe Regel wie im Tabulatur-Werkzeug). alphaTex ist das
// Textformat von alphaTab; die Trommelnamen darin sind Syntax, keine Anzeige.
function beispielTex() {
  const s = (text) => `"${String(text).replace(/["\\]/g, '')}"`;
  const hh = '"Hi-Hat (closed)"';
  const kick = '"Kick (hit)"';
  const snare = '"Snare (hit)"';
  const crash = '"Crash high (hit)"';
  const takt = (erster) => `(${erster} ${kick}) ${hh} (${hh} ${snare}) (${hh} ${kick}) (${hh} ${kick}) ${hh} (${hh} ${snare}) ${hh}`;
  const galopp = ':8 0.6{pm} :16 0.6{pm} 0.6{pm}';
  return `\\title ${s(t('wz_noten_beispiel_titel'))} \\tempo 150
\\track ${s(t('wz_noten_spur_gitarre'))} "Git" \\staff {score tabs} \\tuning E4 B3 G3 D3 A2 E2 \\instrument 30
\\ro ${galopp} ${galopp} ${galopp} :8 (5.5 3.6) (4.5 2.6) |
${galopp} ${galopp} :8 (3.5 1.6) 0.6{pm} (2.5 0.6) 0.6{pm} |
${galopp} ${galopp} ${galopp} :8 (5.5 3.6) (7.5 5.6) |
\\rc 2 :8 (8.5 6.6) 0.6{pm} (7.5 5.6) 0.6{pm} :4 (3.5 1.6) :8 0.6{x} 0.6{x} |
:4 (2.5 0.6) (3.5 1.6) (2.5 0.6) (5.5 3.6) | :1 (2.5 0.6) |
\\track ${s(t('wz_noten_spur_bass'))} "Bass" \\staff {score tabs} \\tuning G2 D2 A1 E1 \\instrument 34 \\clef bass
\\ro :8 0.4 0.4 0.4 0.4 0.4 0.4 3.4 2.4 | 0.4 0.4 0.4 0.4 1.4 0.4 0.4 0.4 |
0.4 0.4 0.4 0.4 0.4 0.4 3.4 5.4 | \\rc 2 6.4 0.4 5.4 0.4 :4 1.4 :8 0.4 0.4 |
:4 0.4 1.4 0.4 3.4 | :1 0.4 |
\\track ${s(t('wz_noten_spur_schlagzeug'))} "Dr" \\instrument percussion \\articulation defaults \\clef neutral
\\ro :8 ${takt(crash)} | ${takt(hh)} | ${takt(hh)} | \\rc 2 ${takt(hh)} |
:4 (${crash} ${kick}) (${crash} ${kick}) (${crash} ${kick}) :16 ${snare} ${snare} "High Tom (hit)" "Low Tom (hit)" | :1 (${crash} ${kick}) |`;
}

// --- alphaTab -------------------------------------------------------------
function einstellungen() {
  const s = new at.Settings();
  s.core.engine = 'svg';
  s.core.useWorkers = false; // Worker bräuchten eine zweite Datei; eine Spur zeichnet schnell genug
  s.core.enableLazyLoading = false;
  s.core.fontDirectory = SCHRIFTORDNER;
  s.core.smuflFontSources = new Map([[at.FontFileFormat.Woff2, `${SCHRIFTORDNER}bravura.woff2`]]);
  s.player.playerMode = at.PlayerMode.Disabled;
  s.display.scale = window.innerWidth < 600 ? 0.85 : 1;
  s.display.padding = [14, 8, 4, 8]; // links, oben, rechts, unten — links stehen Spurname und Taktzahl
  // Der Kopf (Titel, Band, Urheber) und die Stimmung stehen als Text auf der Seite:
  // Im Blatt brechen sie nicht um und werden auf dem Telefon abgeschnitten. Der
  // Hinweis „♪ alphaTab.net“ über der ersten Zeile gehört NICHT dazu und bleibt.
  const E = at.NotationElement;
  for (const teil of [E.ScoreTitle, E.ScoreSubTitle, E.ScoreArtist, E.ScoreAlbum, E.ScoreWords, E.ScoreMusic, E.ScoreWordsAndMusic, E.ScoreCopyright, E.GuitarTuning]) {
    s.notation.elements.set(teil, false);
  }
  return s;
}

// Farben und Schriften aus den Tokens — bei jedem Zeichnen neu, sie kippen mit
// dem Thema. Der Umweg über ein Element löst var()-Ketten auf.
function wendeAussehenAn(s) {
  const probe = document.createElement('span');
  document.body.append(probe);
  const farbe = (token) => {
    probe.style.color = `var(${token})`;
    const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
    return new at.model.Color(r, g, b, 255);
  };
  const r = s.display.resources;
  r.mainGlyphColor = farbe('--tinte');
  r.secondaryGlyphColor = farbe('--tinte-2');
  r.scoreInfoColor = farbe('--tinte');
  r.barNumberColor = farbe('--primaer');
  r.staffLineColor = farbe('--tinte-3');
  r.barSeparatorColor = farbe('--tinte-2');
  probe.remove();
  for (const [element, schrift] of r.elementFonts) {
    r.elementFonts.set(element, new at.model.Font('Roboto, sans-serif', schrift.size, schrift.style, schrift.weight));
  }
  r.tablatureFont = new at.model.Font('Roboto, sans-serif', 13);
}

function profil() {
  // Ohne Tabulatur (Schlagzeug, Gesang) hätte „Nur Tab“ keine einzige Zeile, und
  // alphaTab bricht dann ab, statt ein leeres Blatt zu zeichnen.
  const nurTab = zustand.darstellung === 'tab' && saitenZeile(zustand.score.tracks[zustand.spur]);
  return nurTab ? at.StaveProfile.Tab : at.StaveProfile.Default;
}

function zeichne(el) {
  const blatt = el.querySelector('.noten-blatt');
  if (!blatt || !zustand.score) return;
  if (!api) {
    const s = einstellungen();
    wendeAussehenAn(s);
    api = new at.AlphaTabApi(blatt, s);
    api.error.on((fehler) => {
      console.warn('Noten:', fehler);
      melde(el, t('wz_noten_fehler_zeichnen'));
    });
    api.postRenderFinished.on(() => blatt.setAttribute('aria-busy', 'false'));
  } else {
    wendeAussehenAn(api.settings);
  }
  blatt.setAttribute('aria-busy', 'true');
  api.settings.display.staveProfile = profil();
  api.updateSettings();
  api.renderScore(zustand.score, [zustand.spur]);
}

function setzePartitur(score, name) {
  zustand.score = score;
  zustand.ablauf = baueAblauf(at, score, new at.Settings());
  zustand.name = name;
  zustand.stumm = new Set();
  zustand.von = 0;
  zustand.bis = score.masterBars.length - 1;
  zustand.prozent = 100;
  zustand.spur = ersteSpur(score);
}

function melde(el, text) {
  const feld = el.querySelector('.noten-status');
  if (feld) feld.textContent = text;
}

async function oeffneDatei(el, daten, datei) {
  if (!datei) return;
  if (datei.size > MAX_BYTES) {
    melde(el, t('wz_noten_fehler_gross'));
    return;
  }
  stoppe(el);
  melde(el, t('wz_noten_laedt'));
  try {
    const bytes = new Uint8Array(await datei.arrayBuffer());
    const score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings());
    if (!score.masterBars.length || !score.tracks.length) throw new Error('leer');
    if (!el.isConnected || !el.querySelector('.noten-werkzeug')) return;
    setzePartitur(score, datei.name);
  } catch (fehler) {
    console.warn('Noten: Datei nicht lesbar —', fehler?.message || fehler);
    melde(el, t('wz_noten_fehler_format', { name: datei.name }));
    return;
  }
  zeigePartitur(el, daten);
  melde(el, t('wz_noten_geoeffnet', { name: datei.name }));
}

// --- Klang ----------------------------------------------------------------
const TROMMELN = {
  kick: stimmen.kick, hihat: stimmen.hihat, hihat_offen: stimmen.hihatOffen, hihat_pedal: stimmen.hihatPedal,
  crash: stimmen.crash, china: stimmen.china, splash: stimmen.splash, ride: stimmen.ride, ride_glocke: stimmen.rideGlocke,
  tom_hoch: stimmen.tomHoch, tom_mitte: stimmen.tomMitte, tom_tief: stimmen.tomTief,
  snare: (ctx, ziel, zeit, betonung) => stimmen.snare(ctx, ziel, zeit, { betonung }),
  snare_rand: (ctx, ziel, zeit) => stimmen.snare(ctx, ziel, zeit, { betonung: 1 }),
};

// Ein Bus je Wiedergabe: Stoppen heißt abklemmen, dann schweigt auch, was der
// Scheduler schon vorausgeplant hat. Der Begrenzer fängt Stellen ab, an denen
// eine ganze Band zugleich einsetzt.
function baueBus(ctx) {
  const summe = ctx.createGain();
  const begrenzer = ctx.createDynamicsCompressor();
  begrenzer.threshold.value = -8;
  begrenzer.ratio.value = 16;
  begrenzer.attack.value = 0.002;
  begrenzer.release.value = 0.12;
  // Der Kompressor hebt von sich aus an (Make-up nach Spezifikation) — ohne dieses
  // Gain lag ein dichtes Stück mit zehn Spuren bei einer Spitze von 1,2.
  const aus = ctx.createGain();
  aus.gain.value = 0.65;
  summe.connect(begrenzer).connect(aus).connect(holeAusgang());
  const gruppe = (pegel) => {
    const g = ctx.createGain();
    g.gain.value = pegel;
    g.connect(summe);
    return g;
  };
  return {
    saiten: gruppe(0.55),
    trommeln: { '-1': gruppe(0.35), 0: gruppe(0.7), 1: gruppe(0.9) },
    klick: gruppe(0.6),
    trenne: () => aus.disconnect(),
  };
}

function spieleTon(ctx, bus, zeit, ton, gleichzeitig, tempo) {
  if (ton.trommel) {
    TROMMELN[ton.trommel](ctx, bus.trommeln[ton.betonung], zeit, ton.betonung);
    return;
  }
  stimmen.saite(ctx, bus.saiten, zeit, {
    frequenz: frequenzVonMidi(ton.midi),
    gedaempft: ton.gedaempft,
    tot: ton.tot,
    instrument: ton.stimme === 'bass' ? 'bass' : 'gitarre',
    klang: ton.stimme === 'gitarre' ? 'zerre' : 'clean',
    dauer: Math.max(0.05, ton.dauer / tempo),
    // Ein Akkord soll nicht lauter sein als ein Einzelton; ein gebundener Ton
    // wird nicht angeschlagen und bleibt deshalb leiser.
    pegel: (Math.min(1.1, 0.45 + ton.staerke * 0.75) * (ton.gebunden ? 0.7 : 1)) / Math.sqrt(gleichzeitig),
  });
}

function stoppe(el) {
  if (lauf) {
    lauf.sched.stoppe();
    lauf.bus.trenne();
    lauf = null;
  }
  const marke = el?.querySelector('.noten-marke');
  if (marke) marke.hidden = true;
  const knopf = el?.querySelector('[data-noten-play]');
  if (knopf) {
    knopf.setAttribute('aria-pressed', 'false');
    knopf.querySelector('.noten-play-text').textContent = t('wz_noten_play');
    knopf.querySelector('i').className = 'fa-solid fa-play';
  }
}

const tempoFaktor = () => zustand.prozent / 100;

// ab: Sekunde im Stück (Original-Tempo), sonst der Anfang des Taktbereichs.
function spiele(el, ab = null) {
  stoppe(el);
  if (!istBereit() || !zustand.ablauf) return;
  const ctx = holeKontext();
  const fenster = bereichsFenster(zustand.ablauf, zustand.von, zustand.bis);
  const schleife = schritteIm(zustand.ablauf, fenster.von, fenster.bis);
  // Erster Durchgang ab der angetippten Stelle, danach der ganze Bereich.
  const drin = ab != null && ab > fenster.von && ab < fenster.bis;
  const erster = drin ? schritteIm(zustand.ablauf, ab, fenster.bis) : schleife;
  const hole = (i) => {
    if (i < erster.length) return { liste: erster, k: i };
    return zustand.loop ? { liste: schleife, k: (i - erster.length) % schleife.length } : null;
  };

  const meiner = { sched: erzeugeScheduler(ctx), bus: baueBus(ctx) };
  lauf = meiner;
  meiner.sched.starte({
    schrittDauer: (i) => {
      const p = hole(i);
      if (!p) return null;
      return ((p.liste[p.k + 1]?.zeit ?? fenster.bis) - p.liste[p.k].zeit) / tempoFaktor();
    },
    beiSchritt: (zeit, i) => {
      const p = hole(i);
      if (!p) return;
      const s = p.liste[p.k];
      const hoerbar = s.toene.filter((ton) => !zustand.stumm.has(ton.spur));
      for (const ton of hoerbar) {
        const gleichzeitig = hoerbar.filter((x) => x.spur === ton.spur && !x.trommel).length || 1;
        spieleTon(ctx, meiner.bus, zeit, ton, gleichzeitig, tempoFaktor());
      }
      if (zustand.klick && s.klick) stimmen.klick(ctx, meiner.bus.klick, zeit, { akzent: s.klick === 'eins' });
      const marke = s.marken.find((m) => m.spur === zustand.spur);
      if (marke) {
        window.setTimeout(() => {
          if (lauf === meiner) markiere(el, marke.beat);
        }, Math.max(0, (zeit - ctx.currentTime) * 1000));
      }
    },
    beiEnde: () => {
      if (lauf === meiner) stoppe(el);
    },
  });

  const knopf = el.querySelector('[data-noten-play]');
  knopf.setAttribute('aria-pressed', 'true');
  knopf.querySelector('.noten-play-text').textContent = t('wz_noten_stop');
  knopf.querySelector('i').className = 'fa-solid fa-stop';
}

// Laufmarke: ein Rahmen um die Zählzeit, die gerade klingt (Form, nicht nur Farbe).
function markiere(el, beat) {
  const grenzen = api?.boundsLookup?.findBeat(beat);
  const marke = el.querySelector('.noten-marke');
  const taktfeld = el.querySelector('.noten-takt');
  if (taktfeld) taktfeld.textContent = t('wz_noten_takt', { takt: beat.voice.bar.index + 1, takte: zustand.score.masterBars.length });
  if (!grenzen || !marke) return;
  const system = grenzen.barBounds.masterBarBounds.visualBounds;
  const x = grenzen.visualBounds.x;
  Object.assign(marke.style, {
    left: `${x - 3}px`,
    top: `${system.y}px`,
    width: `${Math.max(12, grenzen.visualBounds.w) + 6}px`,
    height: `${system.h}px`,
  });
  const neuesSystem = marke.hidden || marke.dataset.y !== String(system.y);
  marke.hidden = false;
  marke.dataset.y = String(system.y);
  // Nur beim Zeilenwechsel nachführen, sonst ruckelt die Seite bei jedem Ton.
  const lage = marke.getBoundingClientRect();
  if (neuesSystem && (lage.top < 80 || lage.bottom > window.innerHeight - 80)) marke.scrollIntoView({ block: 'center', inline: 'nearest' });
  const huelle = el.querySelector('.noten-huelle');
  const rand = huelle.getBoundingClientRect();
  if (lage.right > rand.right || lage.left < rand.left) huelle.scrollLeft += lage.left - rand.left - 24;
}

// --- Ansicht --------------------------------------------------------------
const TON_NAMEN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];

// Stimmung der gezeigten Spur. Steht sie im gemeinsamen Pool (data/tunings.json),
// führt der Name ins Stimmgerät, sonst stehen die Saiten einzeln da.
function stimmungHtml(daten) {
  const staff = saitenZeile(zustand.score.tracks[zustand.spur]);
  if (!staff) return '';
  const saiten = [...staff.tuning].sort((a, b) => a - b);
  const bekannt = (daten.tunings?.stimmungen || []).find(
    (s) => s.saiten.length === saiten.length && [...s.saiten].map(midiVon).sort((a, b) => a - b).every((m, i) => m === saiten[i]),
  );
  const toene = saiten.map((m) => TON_NAMEN[m % 12]).join(' ');
  const name = bekannt
    ? `<a class="chip" href="#/werkzeug/stimmgeraet?tuning=${esc(bekannt.id)}">${esc(label('stimmung', bekannt.id))}</a> `
    : '';
  const kapo = staff.capo > 0 ? ` · ${esc(t('wz_noten_kapo', { bund: staff.capo }))}` : '';
  return `<p>${esc(t('wz_noten_stimmung'))}: ${name}<span class="leise">${esc(toene)}${kapo}</span></p>`;
}

function kopfHtml(score) {
  const zeile = (teile) => teile.map((x) => (x || '').trim()).filter(Boolean).join(' · ');
  const urheber = score.words && score.words === score.music
    ? [t('wz_noten_musik_text', { name: score.words })]
    : [score.music && t('wz_noten_musik', { name: score.music }), score.words && t('wz_noten_text', { name: score.words })];
  const band = zeile([score.subTitle, score.artist, score.album]);
  const rechte = zeile([...urheber, score.tab && t('wz_noten_tab_von', { name: score.tab }), score.copyright]);
  return `<div class="noten-kopf">
    ${score.title.trim() ? `<h3>${esc(score.title)}</h3>` : ''}
    ${band ? `<p>${esc(band)}</p>` : ''}
    ${rechte ? `<p class="leise">${esc(rechte)}</p>` : ''}
  </div>`;
}

function partiturHtml(daten) {
  const { score, ablauf } = zustand;
  const takte = score.masterBars.length;
  const spuren = score.tracks
    .map((track) => {
      const name = track.name.trim() || t('wz_noten_spur_namenlos', { nr: track.index + 1 });
      const ersatz = stimmeFuer(track) === 'ersatz' ? ` <span class="leise">${esc(t('wz_noten_spur_ersatz'))}</span>` : '';
      return `<li>
        <button type="button" class="chip chip-waehlbar${track.index === zustand.spur ? ' chip-akzent' : ''}" aria-pressed="${track.index === zustand.spur}" data-noten-spur="${track.index}">${esc(name)}</button>
        <label class="noten-hoeren"><input type="checkbox" data-noten-hoeren="${track.index}" aria-label="${esc(t('wz_noten_hoeren_aria', { name }))}" ${zustand.stumm.has(track.index) ? '' : 'checked'}> ${esc(t('wz_noten_hoeren'))}</label>${ersatz}
      </li>`;
    })
    .join('');
  const optionen = (gewaehlt) =>
    score.masterBars.map((_, i) => `<option value="${i}"${i === gewaehlt ? ' selected' : ''}>${i + 1}</option>`).join('');
  const darstellung = ['beides', 'tab']
    .map((d) => `<button type="button" class="chip chip-waehlbar${d === zustand.darstellung ? ' chip-akzent' : ''}" aria-pressed="${d === zustand.darstellung}" data-noten-darstellung="${d}">${esc(t(`wz_noten_darstellung_${d}`))}</button>`)
    .join(' ');
  const hinweise = [
    ablauf.ungespielt.length ? t('wz_noten_ungespielt', { was: ablauf.ungespielt.map((x) => t(`wz_noten_technik_${x}`)).join(', ') }) : '',
    ablauf.stumm ? t('wz_noten_stumm', { anzahl: ablauf.stumm }) : '',
  ].filter(Boolean);
  const bereit = istBereit();
  const blattName = score.tracks[zustand.spur].name.trim() || t('wz_noten_spur_namenlos', { nr: zustand.spur + 1 });

  return `
    <section class="abschnitt">
      <h2 class="abschnitt-titel">${esc(t('wz_noten_spuren'))}</h2>
      <ul class="noten-spuren">${spuren}</ul>
      ${stimmungHtml(daten)}
      <p class="chip-zeile">${darstellung}</p>
    </section>
    <section class="abschnitt">
      <h2 class="abschnitt-titel">${esc(t('wz_noten_wiedergabe'))}</h2>
      <p class="wz-feld">
        <label for="noten-tempo">${esc(t('wz_noten_tempo'))}: <output for="noten-tempo" id="noten-tempo-wert">${esc(tempoText())}</output></label>
        <input id="noten-tempo" type="range" min="25" max="125" step="5" value="${zustand.prozent}">
      </p>
      <p class="noten-bereich">
        <label>${esc(t('wz_noten_von'))} <select data-noten-von>${optionen(zustand.von)}</select></label>
        <label>${esc(t('wz_noten_bis'))} <select data-noten-bis>${optionen(zustand.bis)}</select></label>
        <label><input type="checkbox" data-noten-loop ${zustand.loop ? 'checked' : ''}> ${esc(t('wz_noten_loop'))}</label>
        <label><input type="checkbox" data-noten-klick ${zustand.klick ? 'checked' : ''}> ${esc(t('wz_noten_klick'))}</label>
      </p>
      <p class="chip-zeile">
        <button type="button" class="knopf knopf-primaer" data-noten-play aria-pressed="false" ${bereit ? '' : 'disabled'}>
          <i class="fa-solid fa-play" aria-hidden="true"></i> <span class="noten-play-text">${esc(t('wz_noten_play'))}</span>
        </button>
        <span class="noten-takt leise">${esc(t('wz_noten_umfang', { takte }))}</span>
      </p>
      ${hinweise.map((h) => `<p class="leise">${esc(h)}</p>`).join('')}
      ${kopfHtml(score)}
      <div class="noten-huelle" tabindex="0" role="region" aria-label="${esc(t('wz_noten_blatt_aria', { spur: blattName, takte }))}">
        <div class="noten-flaeche">
          <div class="noten-marke" hidden></div>
          <div class="noten-blatt" aria-busy="true"></div>
        </div>
      </div>
      <p class="leise">${esc(t('wz_noten_antippen'))}</p>
    </section>`;
}

function tempoText() {
  return t('wz_noten_tempo_wert', { prozent: zustand.prozent, bpm: Math.round(zustand.score.tempo * tempoFaktor()) });
}

function zeigePartitur(el, daten) {
  stoppe(el);
  api?.destroy();
  api = null;
  el.querySelector('.noten-partitur').innerHTML = partiturHtml(daten);
  verdrahtePartitur(el, daten);
  zeichne(el);
}

export function renderWerkzeugNoten(el, daten) {
  stoppe(null);
  api?.destroy();
  api = null;
  const bereit = istBereit();
  el.innerHTML = `
    <article class="wz-werkzeug noten-werkzeug">
      ${landingHeroHtml('fa-music', t('wz_noten_titel'), t('wz_noten_untertitel'), 'pf-teal', 'werkzeug:noten', t('kicker_werkzeug'))}
      <p><a class="chip" href="#/werkzeuge"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${esc(t('wz_zurueck'))}</a></p>
      <div class="wz-audio-tor" ${bereit ? 'hidden' : ''}>
        <p class="leise">${esc(t('wz_audio_hinweis'))}</p>
        <button type="button" class="knopf knopf-primaer wz-audio-aktivieren">
          <i class="fa-solid fa-volume-high" aria-hidden="true"></i> ${esc(t('wz_audio_aktivieren'))}
        </button>
      </div>
      <section class="abschnitt noten-ablage">
        <h2 class="abschnitt-titel">${esc(t('wz_noten_datei'))}</h2>
        <p>${esc(t('wz_noten_datei_hinweis'))}</p>
        <p class="chip-zeile">
          <label class="knopf knopf-sekundaer datei-knopf"><i class="fa-solid fa-upload" aria-hidden="true"></i> ${esc(t('wz_noten_oeffnen'))}
            <input type="file" class="nur-sr" data-noten-datei disabled></label>
          <a class="chip" href="#/werkzeug/tab">${esc(t('wz_noten_zu_tab'))}</a>
        </p>
        <p class="leise">${esc(t('wz_noten_privat'))}</p>
        <p class="noten-status" role="status">${esc(t('wz_noten_laedt'))}</p>
      </section>
      <div class="noten-partitur"></div>
    </article>`;

  el.querySelector('.wz-audio-aktivieren').addEventListener('click', async () => {
    await aktiviere();
    if (!istBereit() || !el.querySelector('.noten-werkzeug')) return;
    el.querySelector('.wz-audio-tor').hidden = true;
    const knopf = el.querySelector('[data-noten-play]');
    if (knopf) knopf.disabled = false;
  });

  const ablage = el.querySelector('.noten-ablage');
  const feld = el.querySelector('[data-noten-datei]');
  feld.addEventListener('change', async () => {
    await oeffneDatei(el, daten, feld.files[0]);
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
    if (at) oeffneDatei(el, daten, e.dataTransfer.files[0]);
  });

  if (themaHorcher) window.removeEventListener('app:thema', themaHorcher);
  themaHorcher = () => {
    if (api) zeichne(el);
  };
  window.addEventListener('app:thema', themaHorcher);
  registriereAufraeumen(() => {
    stoppe(null);
    api?.destroy();
    api = null;
    window.removeEventListener('app:thema', themaHorcher);
    themaHorcher = null;
  });

  starte(el, daten, el.querySelector('.noten-werkzeug'));
}

async function starte(el, daten, seite) {
  try {
    at ||= await import('../../vendor/alphatab/alphatab.core.min.js');
    if (!zustand.score) setzePartitur(at.importer.ScoreLoader.loadAlphaTex(beispielTex(), new at.Settings()), '');
  } catch (fehler) {
    console.warn('Noten: alphaTab nicht geladen —', fehler?.message || fehler);
    if (seite.isConnected) melde(el, t('wz_noten_fehler_offline'));
    return;
  }
  if (!seite.isConnected) return; // inzwischen wegnavigiert
  el.querySelector('[data-noten-datei]').disabled = false;
  melde(el, zustand.name ? t('wz_noten_geoeffnet', { name: zustand.name }) : t('wz_noten_beispiel'));
  zeigePartitur(el, daten);
}

function verdrahtePartitur(el, daten) {
  for (const knopf of el.querySelectorAll('[data-noten-spur]')) {
    knopf.addEventListener('click', () => {
      zustand.spur = Number(knopf.dataset.notenSpur);
      zeigePartitur(el, daten);
      el.querySelector(`[data-noten-spur="${zustand.spur}"]`)?.focus();
    });
  }
  for (const knopf of el.querySelectorAll('[data-noten-darstellung]')) {
    knopf.addEventListener('click', () => {
      zustand.darstellung = knopf.dataset.notenDarstellung;
      zeigePartitur(el, daten);
      el.querySelector(`[data-noten-darstellung="${zustand.darstellung}"]`)?.focus();
    });
  }
  for (const feld of el.querySelectorAll('[data-noten-hoeren]')) {
    feld.addEventListener('change', () => {
      const spur = Number(feld.dataset.notenHoeren);
      if (feld.checked) zustand.stumm.delete(spur);
      else zustand.stumm.add(spur);
    });
  }
  const tempo = el.querySelector('#noten-tempo');
  tempo.addEventListener('input', () => {
    zustand.prozent = Number(tempo.value);
    el.querySelector('#noten-tempo-wert').textContent = tempoText();
  });
  // Taktbereich: „von“ und „bis“ bleiben in der richtigen Reihenfolge, das
  // jeweils andere Feld zieht nach. Läuft gerade etwas, beginnt der neue Bereich.
  const von = el.querySelector('[data-noten-von]');
  const bis = el.querySelector('[data-noten-bis]');
  const bereich = (geaendert) => {
    zustand.von = Number(von.value);
    zustand.bis = Number(bis.value);
    if (zustand.von > zustand.bis) {
      if (geaendert === von) bis.value = String((zustand.bis = zustand.von));
      else von.value = String((zustand.von = zustand.bis));
    }
    if (lauf) spiele(el);
  };
  von.addEventListener('change', () => bereich(von));
  bis.addEventListener('change', () => bereich(bis));
  el.querySelector('[data-noten-loop]').addEventListener('change', (e) => {
    zustand.loop = e.target.checked;
  });
  el.querySelector('[data-noten-klick]').addEventListener('change', (e) => {
    zustand.klick = e.target.checked;
  });
  el.querySelector('[data-noten-play]').addEventListener('click', () => {
    if (lauf) stoppe(el);
    else spiele(el);
  });
  // Ins Blatt tippen: ab dieser Zählzeit spielen. Ein Komfort für Maus und
  // Finger — per Tastatur leistet „von Takt“ dasselbe.
  el.querySelector('.noten-blatt').addEventListener('click', (e) => {
    const blatt = el.querySelector('.noten-blatt').getBoundingClientRect();
    const beat = api?.boundsLookup?.getBeatAtPos(e.clientX - blatt.left, e.clientY - blatt.top);
    if (!beat || !istBereit()) return;
    const fenster = bereichsFenster(zustand.ablauf, zustand.von, zustand.bis);
    const treffer = (s) => s.marken.some((m) => m.beat === beat);
    const ziel = zustand.ablauf.schritte.find((s) => treffer(s) && s.zeit >= fenster.von - 0.0005 && s.zeit < fenster.bis);
    if (ziel) spiele(el, ziel.zeit);
  });
}
