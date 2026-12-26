// Partitur → Zeitplan: macht aus einem alphaTab-Notenmodell eine Liste von
// Schritten in Sekunden, die der gemeinsame Scheduler abspielen kann. DOM-frei
// und ohne Klang, damit es prüfbar bleibt (scripts/pruefe_partitur.mjs).
//
// WARUM NICHT DER SYNTHESIZER VON ALPHATAB
// alphaTab bringt einen eigenen mit, samt Soundfont. Damit hätte die App zwei
// Audio-Implementierungen, und die zweite klänge nach General MIDI statt nach
// Metal. Hier liefert alphaTab nur, WANN welcher Ton kommt: Sein MIDI-Generator
// schreibt Wiederholungen, Vorschlagsnoten, Triolen-Feel und Tremolo-Picking
// aus. Was klingt, entscheidet js/audio/stimmen.js.

const LEER = () => {};

// Spielt ein Track Töne, für die es eine Stimme gibt? General-MIDI-Programme:
// 24–28 cleane Gitarren, 29–31 verzerrte, 32–39 Bässe. Alles andere (Gesang,
// Tasten, Streicher) hat hier keine eigene Stimme und klingt als cleane Gitarre.
export function stimmeFuer(track) {
  if (track.isPercussion || track.staves.some((s) => s.isPercussion)) return 'schlagzeug';
  const p = track.playbackInfo?.program ?? 0;
  if (p >= 32 && p <= 39) return 'bass';
  if (p >= 29 && p <= 31) return 'gitarre';
  if (p >= 24 && p <= 28) return 'clean';
  return 'ersatz';
}

// Hat die Spur eine Tabulatur? `isStringed` allein genügt nicht: Guitar-Pro-Dateien
// geben auch Gesang, Tasten und Schlagzeug sechs Saiten mit.
export const saitenZeile = (track) =>
  track.staves.find((s) => s.isStringed && s.showTablature && !s.isPercussion) || null;

// Welche Spur zuerst gezeigt wird: die erste Gitarre oder der erste Bass (viele
// Dateien beginnen mit dem Gesang), sonst die erste mit Tabulatur, sonst die erste.
export function ersteSpur(score) {
  const spielbar = (track) => !!saitenZeile(track) && stimmeFuer(track) !== 'ersatz';
  return Math.max(0, [spielbar, saitenZeile].map((p) => score.tracks.findIndex((x) => p(x))).find((i) => i >= 0) ?? 0);
}

// General-MIDI-Schlagzeug → Demo-Instrumente der App. Unbekanntes (Percussion,
// Cowbell) bleibt stumm und wird gemeldet, statt als falsches Becken zu klingen.
const SCHLAGZEUG = {
  35: 'kick', 36: 'kick', 37: 'snare_rand', 38: 'snare', 40: 'snare',
  41: 'tom_tief', 43: 'tom_tief', 45: 'tom_tief', 47: 'tom_mitte', 48: 'tom_mitte', 50: 'tom_hoch',
  42: 'hihat', 44: 'hihat_pedal', 46: 'hihat_offen',
  49: 'crash', 57: 'crash', 52: 'china', 55: 'splash', 51: 'ride', 59: 'ride', 53: 'ride_glocke',
};
export const schlagzeugStimme = (key) => SCHLAGZEUG[key] || null;

// Tick → Sekunde über alle Tempowechsel. 960 Ticks je Viertel.
function zeitachse(tempi) {
  const sortiert = [...tempi].sort((a, b) => a.tick - b.tick);
  if (!sortiert.length || sortiert[0].tick > 0) sortiert.unshift({ tick: 0, bpm: 120 });
  let zeit = 0;
  const stuetzen = sortiert.map((t, i) => {
    if (i) zeit += ((t.tick - sortiert[i - 1].tick) * 60) / (sortiert[i - 1].bpm * 960);
    return { tick: t.tick, bpm: t.bpm, zeit };
  });
  return (tick) => {
    let lo = 0;
    let hi = stuetzen.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (stuetzen[m].tick <= tick) lo = m;
      else hi = m - 1;
    }
    const s = stuetzen[lo];
    return s.zeit + ((tick - s.tick) * 60) / (s.bpm * 960);
  };
}

// MIDI-Nummer einer Schlagzeugnote im Modell: Ältere Dateien führen eine Liste
// je Track, sonst steht die Nummer direkt an der Note.
function schlagNummer(note, track) {
  const liste = track.percussionArticulations;
  return liste?.length ? liste[note.percussionArticulation]?.outputMidiNumber : note.percussionArticulation;
}

// Techniken, die der Audio-Kern nicht nachbildet — dieselbe Haltung wie im
// Tabulatur-Werkzeug: als einfacher Anschlag spielen und es sagen.
function ungespielteTechnik(note, gefunden) {
  if (note.hasBend) gefunden.add('bending');
  if (note.slideInType || note.slideOutType) gefunden.add('slide');
  if (note.vibrato || note.beat.vibrato) gefunden.add('vibrato');
  if (note.beat.hasWhammyBar) gefunden.add('tremolohebel');
  if (note.isTrill) gefunden.add('triller');
}

// at: das alphaTab-Modul · score: geladenes Notenmodell
// → { schritte: [{ zeit, toene, marken, klick }], takte: [{ index, von, bis }],
//     ende, ungespielt: [<technik>], stumm: Anzahl Schläge ohne Stimme }
//   ton:    { spur, stimme, midi | trommel, dauer, staerke, gedaempft, tot, gebunden, betonung }
//   marken: [{ spur, beat }] — welche Zählzeit ab hier zu markieren ist
export function baueAblauf(at, score, settings) {
  const rohToene = [];
  const tempi = [];
  const klicks = [];
  const erzeuger = new at.midi.MidiFileGenerator(score, settings, {
    addNote: (spur, tick, dauer, key, velocity) => rohToene.push({ spur, tick, dauer, key, velocity }),
    addTempo: (tick, bpm) => tempi.push({ tick, bpm }),
    addMetronome: (tick, zaehler) => klicks.push({ tick, eins: zaehler === 0 }),
    addTimeSignature: LEER, addRest: LEER, addControlChange: LEER, addProgramChange: LEER,
    addNoteBend: LEER, addBend: LEER, finishTrack: LEER, addTickShift: LEER,
  });
  erzeuger.generate();

  const sekunde = zeitachse(tempi);
  const durchlaeufe = erzeuger.tickLookup.masterBars;
  const takte = durchlaeufe.map((m) => ({ index: m.masterBar.index, von: sekunde(m.start), bis: sekunde(m.end) }));
  const ende = takte.length ? takte[takte.length - 1].bis : 0;

  // Schläge je Spur in Spielreihenfolge. Der Generator nennt zu einem Ton nur
  // Zeit und Höhe; Palm Mute, Dead Note und Ghost Note stehen an der Note im Modell.
  const schlaege = score.tracks.map(() => []);
  const ungespielt = new Set();
  for (const lauf of durchlaeufe) {
    for (const track of score.tracks) {
      for (const staff of track.staves) {
        const bar = staff.bars[lauf.masterBar.index];
        for (const voice of bar?.voices || []) {
          for (const beat of voice.beats) {
            if (beat.isEmpty) continue;
            schlaege[track.index].push({ tick: lauf.start + beat.playbackStart, beat, haupt: voice.index === 0 && staff.index === 0 });
            for (const note of beat.notes) ungespielteTechnik(note, ungespielt);
          }
        }
      }
    }
  }
  for (const liste of schlaege) liste.sort((a, b) => a.tick - b.tick);

  const stimmen = score.tracks.map(stimmeFuer);
  // Die Note zum Ton: rückwärts ab der Tonzeit der erste Schlag, der diese Höhe
  // enthält. Die Toleranz fängt Vorschlagsnoten und Triolen-Feel ab.
  function noteZu(ton) {
    const liste = schlaege[ton.spur];
    const track = score.tracks[ton.spur];
    let lo = 0;
    let hi = liste.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (liste[m].tick <= ton.tick + 120) lo = m + 1;
      else hi = m;
    }
    for (let i = lo - 1; i >= 0 && ton.tick - liste[i].tick < 3840 * 2; i--) {
      const treffer = liste[i].beat.notes.find((n) =>
        n.isPercussion ? schlagNummer(n, track) === ton.key : n.realValue === ton.key);
      if (treffer) return treffer;
    }
    return null;
  }

  const nachZeit = new Map();
  const schritt = (tick) => {
    const zeit = sekunde(tick);
    const schluessel = Math.round(zeit * 1000);
    if (!nachZeit.has(schluessel)) nachZeit.set(schluessel, { zeit, toene: [], marken: [], klick: null });
    return nachZeit.get(schluessel);
  };

  let stumm = 0;
  for (const ton of rohToene) {
    const stimme = stimmen[ton.spur];
    const note = noteZu(ton);
    const trommel = stimme === 'schlagzeug' ? schlagzeugStimme(ton.key) : null;
    if (stimme === 'schlagzeug' && !trommel) {
      stumm += 1;
      continue;
    }
    schritt(ton.tick).toene.push({
      spur: ton.spur,
      stimme,
      trommel,
      midi: ton.key,
      dauer: sekunde(ton.tick + ton.dauer) - sekunde(ton.tick),
      staerke: ton.velocity / 127,
      gedaempft: !!note?.isPalmMute,
      tot: !!note?.isDead,
      gebunden: !!note?.isHammerPullDestination,
      betonung: note?.isGhost ? -1 : note?.accentuated ? 1 : 0,
    });
  }
  for (const [spur, liste] of schlaege.entries()) {
    for (const s of liste) if (s.haupt) schritt(s.tick).marken.push({ spur, beat: s.beat });
  }
  for (const k of klicks) schritt(k.tick).klick = k.eins ? 'eins' : 'schlag';

  return {
    schritte: [...nachZeit.values()].filter((s) => s.zeit < ende).sort((a, b) => a.zeit - b.zeit),
    takte,
    ende,
    ungespielt: [...ungespielt],
    stumm,
  };
}

// Zeitfenster eines Taktbereichs (Taktnummern ab 0). Bei Wiederholungen zählt der
// erste Durchlauf, in dem der Bereich am Stück gespielt wird: Wer Takt 3–4 übt,
// will nicht Takt 3–4–3–4 hören, nur weil dort ein Wiederholungszeichen steht.
export function bereichsFenster(ablauf, vonTakt, bisTakt) {
  const start = ablauf.takte.findIndex((t) => t.index === vonTakt);
  if (start < 0) return { von: 0, bis: ablauf.ende };
  let letzter = start;
  while (
    ablauf.takte[letzter].index < bisTakt &&
    ablauf.takte[letzter + 1]?.index === ablauf.takte[letzter].index + 1
  ) letzter += 1;
  return { von: ablauf.takte[start].von, bis: ablauf.takte[letzter].bis };
}

// Schritte eines Fensters. Am Anfang steht immer ein Schritt genau auf dem
// Fensterbeginn — sonst begänne ein Takt mit Auftaktpause zu früh.
export function schritteIm(ablauf, von, bis) {
  const eps = 0.0005;
  const liste = ablauf.schritte.filter((s) => s.zeit >= von - eps && s.zeit < bis - eps);
  if (!liste.length || liste[0].zeit > von + eps) liste.unshift({ zeit: von, toene: [], marken: [], klick: null });
  return liste;
}
