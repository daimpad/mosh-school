// Griffbrett-Logik: welche Töne einer Skala, eines Akkords oder Intervalls auf
// welcher Saite in welchem Bund liegen — und wie sie heißen. Reine Funktionen,
// kein DOM, kein Audio; gezeichnet wird in js/ansichten/werkzeug-griffbrett.js.
//
// Notennamen wie in data/tunings.json: englisch (B, Bb), # und b, Oktave
// wissenschaftlich (A4 = 440 Hz).

const HALBTON = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const BUCHSTABEN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

// Die zwölf Grundtöne mit ihren möglichen Schreibweisen; die erste ist die
// gebräuchliche und gewinnt bei Gleichstand.
export const GRUNDTOENE = [
  ['C'], ['C#', 'Db'], ['D'], ['Eb', 'D#'], ['E'], ['F'],
  ['F#', 'Gb'], ['G'], ['G#', 'Ab'], ['A'], ['Bb', 'A#'], ['B'],
];

// Halbtonabstand → Stufe. Trägt ein Eintrag in data/tunings.json eigene
// `stufen` (Ganzton: #4/#5 statt b5/b6), gelten die.
const STUFEN = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

const mod12 = (n) => ((n % 12) + 12) % 12;

export function tonklasse(name) {
  const m = /^([A-G])([#b]*)/.exec(name || '');
  if (!m) return null;
  const versatz = [...m[2]].reduce((s, z) => s + (z === '#' ? 1 : -1), 0);
  return mod12(HALBTON[m[1]] + versatz);
}

export function midiVon(note) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note || '');
  if (!m) return null;
  // Die Oktavzahl gehört zum Buchstaben: Cb4 liegt unter C4, nicht darüber.
  const versatz = m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0;
  return (Number(m[2]) + 1) * 12 + HALBTON[m[1][0]] + versatz;
}

export function frequenzVonMidi(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

// Halbton (0..11) → Stufe für einen Eintrag; die Oktave fällt mit der 1 zusammen.
export function stufenVon(eintrag) {
  const karte = new Map();
  (eintrag.halbtoene || []).forEach((h, i) => {
    const k = mod12(h);
    if (!karte.has(k)) karte.set(k, eintrag.stufen?.[i] || STUFEN[k]);
  });
  return karte;
}

// Eine Stufe über einem Grundton ausschreiben. Jede Stufe hat ihren eigenen
// Buchstaben — die große Terz über E ist G#, nicht Ab.
function tonname(grundton, halbton, stufe) {
  const ziel = mod12(tonklasse(grundton) + halbton);
  const start = BUCHSTABEN.indexOf(grundton[0]);
  const buchstabe = BUCHSTABEN[(start + Number(stufe.replace(/\D/g, '')) - 1) % 7];
  const versatz = mod12(ziel - HALBTON[buchstabe] + 6) - 6;
  // Doppelkreuze und Doppel-b helfen auf dem Hals niemandem: dort steht der Ton
  // unter seinem gewöhnlichen Namen.
  if (Math.abs(versatz) > 1) return { name: GRUNDTOENE[ziel][0], kosten: 3 };
  const zeichen = versatz === 1 ? '#' : versatz === -1 ? 'b' : '';
  return { name: buchstabe + zeichen, kosten: Math.abs(versatz) };
}

// Notennamen eines Eintrags über einem Grundton (Tonklasse 0..11). Von zwei
// Schreibweisen (G# / Ab) gewinnt die mit weniger Vorzeichen.
export function benenne(grundtonKlasse, eintrag) {
  const stufen = stufenVon(eintrag);
  let bestes = null;
  for (const grundton of GRUNDTOENE[grundtonKlasse]) {
    const namen = new Map();
    let kosten = 0;
    for (const [halbton, stufe] of stufen) {
      const ton = tonname(grundton, halbton, stufe);
      namen.set(halbton, ton.name);
      kosten += ton.kosten;
    }
    if (!bestes || kosten < bestes.kosten) bestes = { grundton, namen, stufen, kosten };
  }
  return bestes;
}

// Alle Fundstellen im Ausschnitt. `saiten` kommt wie in data/tunings.json mit
// der tiefsten zuerst; `saite` zählt wie üblich von der höchsten (1).
export function positionen({ saiten, grundton, eintrag, von, bis }) {
  const { namen, stufen } = benenne(grundton, eintrag);
  const liste = [];
  saiten.forEach((note, i) => {
    const leer = midiVon(note);
    if (leer == null) return;
    for (let bund = von; bund <= bis; bund++) {
      const halbton = mod12(leer + bund - grundton);
      if (!stufen.has(halbton)) continue;
      liste.push({
        saite: saiten.length - i,
        bund,
        midi: leer + bund,
        halbton,
        stufe: stufen.get(halbton),
        name: namen.get(halbton),
      });
    }
  });
  return liste;
}

// Spielweg: vom tiefsten Grundton im Ausschnitt aufwärts durch den Eintrag, je
// Ton die Stelle, die dem Grundton am nächsten liegt. Passt von keinem Grundton
// aus alles hinein (vier Basssaiten, fünf Bünde), erklingt jeder vorkommende Ton
// einmal, von unten nach oben — ein Weg, der mittendrin abbricht, führt in die Irre.
export function spielweg(stellen, eintrag) {
  const grundtoene = stellen.filter((p) => p.halbton === 0).sort((a, b) => a.midi - b.midi || a.bund - b.bund);
  const halbtoene = eintrag.halbtoene || [];
  for (const start of grundtoene) {
    const weg = [];
    for (const h of halbtoene) {
      const treffer = h === 0 ? start : stellen
        .filter((p) => p.midi === start.midi + h)
        .sort((a, b) => Math.abs(a.bund - start.bund) - Math.abs(b.bund - start.bund) || a.bund - b.bund)[0];
      if (!treffer) break;
      weg.push(treffer);
    }
    if (weg.length === halbtoene.length) return weg;
  }
  const jeTon = new Map();
  for (const p of [...stellen].sort((a, b) => a.midi - b.midi || a.bund - b.bund)) {
    if (!jeTon.has(p.halbton)) jeTon.set(p.halbton, p);
  }
  return [...jeTon.values()];
}
