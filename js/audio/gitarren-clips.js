// Gitarrenquellen fürs Zerr-Labor und den Verstärker (themenneutral, DOM-frei):
// Clips aus fünf echten Direktsignal-Tönen, dasselbe Riff synthetisch als Rückfall,
// der eigene Eingang (Mikrofon oder Instrument) und der Begrenzer vor dem Ausgang.

import { holeAusgang } from './kontext.js';
import { ladeKlangprobe } from './klangprobe.js';

// Eigene Mikrofon-Quelle statt audio/mikro.js: Jenes Modul verbindet bewusst NUR
// mit einem Analyser und nie mit dem Ausgang („kein Monitoring, keine
// Rückkopplung"). Hier muss das Signal aber durch die Kette bis zum Ausgang —
// deshalb ein eigener Knoten, und deshalb der Kopfhörer-Hinweis in der Ansicht.
export async function mikroQuelle(ctx) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('kein-mikro');
  const strom = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  return { strom, knoten: ctx.createMediaStreamSource(strom) };
}

export function baueBegrenzer(ctx) {
  // Fester Begrenzer: die Kennlinien unterscheiden sich um bis zu 13 dB im
  // Ausgangspegel — ohne ihn wäre der Wechsel von Germanium auf LED ein Sprung,
  // der wehtut. Bewusst nicht abschaltbar.
  const komp = ctx.createDynamicsCompressor();
  komp.threshold.value = -10;
  komp.knee.value = 6;
  komp.ratio.value = 12;
  komp.attack.value = 0.003;
  komp.release.value = 0.15;
  const aus = ctx.createGain();
  aus.gain.value = 0.35;
  komp.connect(aus);
  aus.connect(holeAusgang());
  return { eingang: komp, trenne: () => { komp.disconnect(); aus.disconnect(); } };
}

// Ein Riff, zwei Quellen: dieselben acht Achtel, dieselben Halbtonschritte.
// Nur so vergleicht der Wechsel zwischen synthetischer und echter Gitarre
// wirklich das Signal und nicht zwei verschiedene Riffs.
const RIFF_SCHRITT = 0.16;                          // s je Achtel
const RIFF_STUFEN = [0, 0, 0, 3, 0, 0, 1, 0];       // Halbtöne über dem Grundton
// Harter Anschlag auf der Eins und auf den beiden Wechseltönen — dazwischen
// weich. Das ist die Anschlagsfolge, die ein Mensch spielt, und sie macht den
// Unterschied zwischen den Kennlinien überhaupt erst hörbar: Ein Zerrer klippt
// den harten Schlag und lässt den weichen fast durch.
const RIFF_HART = [true, false, false, true, false, false, true, false];

// Plant einen Takt und weckt sich per Timer zum nächsten. Die Zeiten hängen an
// ctx.currentTime, der Timer plant nur nach — naives setTimeout-Timing für
// einzelne Töne wäre hörbar ungenau.
function taktSchleife(ctx, planeTakt, laenge) {
  let timer = null;
  const spiele = () => {
    planeTakt(ctx.currentTime + 0.02);
    timer = setTimeout(spiele, laenge * 1000 - 40);
  };
  spiele();
  return { stop: () => clearTimeout(timer) };
}

// Synthetisiertes Riff als Quelle: gedämpfte Achtel auf einem tiefen Grundton,
// wie die Pattern-Demos. Fällt ein, wenn die Klangproben nicht geladen werden
// können (offline) — deshalb bleibt es erhalten.
export function starteRiff(ctx, ziel) {
  const grund = 82.41 / 2; // E1, tief genug, damit die Übersteuerung deutlich wird
  return taktSchleife(ctx, (t0) => {
    for (let i = 0; i < 8; i++) {
      const zeit = t0 + i * RIFF_SCHRITT;
      const osc = ctx.createOscillator();
      const h = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(grund * 2 ** (RIFF_STUFEN[i] / 12), zeit);
      h.gain.setValueAtTime(0.0001, zeit);
      h.gain.exponentialRampToValueAtTime(0.5, zeit + 0.006);
      h.gain.exponentialRampToValueAtTime(0.0001, zeit + 0.14);
      osc.connect(h);
      h.connect(ziel);
      osc.start(zeit);
      osc.stop(zeit + RIFF_SCHRITT);
    }
  }, 8 * RIFF_SCHRITT);
}

// --- Klangproben und Clips ------------------------------------------------
// Fünf Töne, aus denen alle Clips gebaut werden. Volle Pfad-Literale, damit
// scripts/validate.py sie findet und prüfen kann, ob die Dateien da und im
// erwarteten Format sind (ein zusammengesetzter Pfad wäre dort unsichtbar).
const PROBEN = {
  e2_hart: 'assets/sounds/gitarre-e2-hart.wav',
  e2_weich: 'assets/sounds/gitarre-e2-weich.wav',
  a2_hart: 'assets/sounds/gitarre-a2-hart.wav',
  e3_hart: 'assets/sounds/gitarre-e3-hart.wav',
  g3_hart: 'assets/sounds/gitarre-g3-hart.wav',
};

// Ein Clip ist eine Folge von Anschlägen auf dem Achtel-Raster:
//   schritt  Position in Achteln (RIFF_SCHRITT)
//   probe    Schlüssel aus PROBEN
//   halbton  Transposition über playbackRate (0 = Originalton)
//   dauer    Klingdauer in Sekunden (kurz = abgedämpft, lang = stehen lassen)
//   pegel    Eingangspegel in die Kennlinie
//   versatz  optionale Verzögerung in Sekunden (Anschlag über die Saiten)
//
// WARUM MEHRERE CLIPS: Eine Zerrkennlinie verhält sich nicht überall gleich.
// Ein Powerchord zeigt Intermodulation, die ein Einzelton gar nicht erzeugen
// kann; ein stehender Ton zeigt, wie stark die Kennlinie komprimiert; die hohe
// Lage zeigt, was der Nach-Tiefpass mit den Obertönen macht. Mit nur einem
// Signal bliebe jeder dieser Effekte unhörbar.
//
// PEGEL: Alle Clips sind gegen das synthetische Riff eingemessen (Ausgangs-RMS
// ~0,065). Bei ungleichem Pegel klippt die Kennlinie beim Clipwechsel
// unterschiedlich stark — dann verglichen die Clips Lautstärke statt Signal.
export const CLIPS = [
  {
    // Das Riff des synthetischen Gegenstücks, Note für Note: gedämpfte Achtel,
    // harter Anschlag auf der Eins und den beiden Wechseltönen. Nur wenn beide
    // Quellen dasselbe spielen, vergleicht der Quellenwechsel das Signal.
    id: 'chugs',
    schritte: 8,
    noten: RIFF_STUFEN.map((halbton, i) => ({
      schritt: i,
      probe: RIFF_HART[i] ? 'e2_hart' : 'e2_weich',
      halbton,
      dauer: i === 7 ? 0.5 : 0.14,
      pegel: RIFF_HART[i] ? 0.27 : 0.17,
    })),
  },
  {
    // Vier weiche, dann vier harte Anschläge auf demselben Ton. Der Pegelsprung
    // ist Absicht und echt: Weicher Anschlag ist leiser UND dunkler, und genau
    // daran hängt, ob eine Kennlinie überhaupt anspricht.
    id: 'dynamik',
    schritte: 8,
    noten: [0, 2, 4, 6].map((schritt) => ({
      schritt,
      probe: schritt < 4 ? 'e2_weich' : 'e2_hart',
      dauer: 0.3,
      pegel: schritt < 4 ? 0.11 : 0.33,
    })),
  },
  {
    // E5 auf den Saiten 1–3 (E2 + H2 + E3), zweimal angeschlagen und klingen
    // gelassen. Die Quinte entsteht aus A2 zwei Halbtöne höher — auf der
    // A-Saite wird sie auch gegriffen. Der Versatz ist der Schlag über die
    // Saiten: gleichzeitig angerissen klänge es nach Tastendruck.
    id: 'powerchord',
    schritte: 12,
    noten: [0, 6].flatMap((schritt) => [
      { schritt, probe: 'e2_hart', dauer: 1.1, pegel: 0.2 },
      { schritt, probe: 'a2_hart', halbton: 2, dauer: 1.1, pegel: 0.17, versatz: 0.012 },
      { schritt, probe: 'e3_hart', dauer: 1.1, pegel: 0.16, versatz: 0.024 },
    ]),
  },
  {
    // Ein Ton, voll ausklingend. Zeigt die Kompression: Je härter die Kennlinie
    // klippt, desto länger bleibt der Ton auf gleicher Lautstärke stehen.
    id: 'stehend',
    schritte: 12,
    noten: [{ schritt: 0, probe: 'e2_hart', dauer: 1.75, pegel: 0.34 }],
  },
  {
    // Höhere Lage (G3, 196 Hz): Dieselbe Kennlinie klingt hier deutlich anders,
    // weil die Obertöne weiter oben liegen und der Nach-Tiefpass sie greift.
    id: 'lead',
    schritte: 8,
    noten: [
      { schritt: 0, probe: 'g3_hart', dauer: 0.45, pegel: 0.3 },
      { schritt: 3, probe: 'g3_hart', halbton: 3, dauer: 0.45, pegel: 0.3 },
      { schritt: 6, probe: 'g3_hart', halbton: 5, dauer: 0.7, pegel: 0.3 },
    ],
  },
];

// Spielt einen Clip in Schleife. Gleiche Bauart wie das synthetische Riff:
// ein Takt wird im Voraus gegen die Audio-Uhr geplant, der Timer weckt nur.
export function starteClip(ctx, ziel, clip, puffer) {
  return taktSchleife(ctx, (t0) => {
    for (const note of clip.noten) {
      const zeit = t0 + note.schritt * RIFF_SCHRITT + (note.versatz || 0);
      const quelle = ctx.createBufferSource();
      quelle.buffer = puffer[note.probe];
      quelle.playbackRate.value = 2 ** ((note.halbton || 0) / 12);
      const h = ctx.createGain();
      h.gain.setValueAtTime(note.pegel, zeit);
      h.gain.setValueAtTime(note.pegel, zeit + note.dauer * 0.7);
      h.gain.exponentialRampToValueAtTime(0.0001, zeit + note.dauer);
      quelle.connect(h);
      h.connect(ziel);
      quelle.start(zeit);
      quelle.stop(zeit + note.dauer + 0.02);
    }
  }, clip.schritte * RIFF_SCHRITT);
}

// Lädt nur die Töne, die dieser Clip wirklich braucht. Der Standard-Clip kostet
// damit zwei Dateien statt fünf — die übrigen kommen erst, wenn jemand sie
// tatsächlich anwählt.
export async function ladeProben(ctx, clip) {
  const gebraucht = [...new Set(clip.noten.map((n) => n.probe))];
  const puffer = {};
  await Promise.all(gebraucht.map(async (schluessel) => {
    puffer[schluessel] = await ladeKlangprobe(ctx, PROBEN[schluessel]);
  }));
  return puffer;
}
