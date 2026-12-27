// Tonlehre: was zwischen Tönen gilt — Schwingungsverhältnisse, Schritte einer
// Tonleiter, der Bau von Akkorden und die Akkorde einer Tonart. Reine Funktionen,
// kein DOM, kein Audio. Gezeichnet und gespielt wird in js/ansichten/werkzeug-toene.js;
// Notennamen und Stufen rechnet js/griffbrett.js.
//
// Skalen, Akkorde und Intervalle kommen aus data/tunings.json, hier steht keine zweite Liste.

const mod12 = (n) => ((n % 12) + 12) % 12;

// Schwingungsverhältnis je Halbtonabstand (0..12), als kleinste ganze Zahlen. Das ist die
// reine Stimmung; auf dem Instrument liegen die Töne um wenige Hundertstel Halbton daneben.
export const VERHAELTNISSE = [
  [1, 1], [16, 15], [9, 8], [6, 5], [5, 4], [4, 3], [45, 32],
  [3, 2], [8, 5], [5, 3], [16, 9], [15, 8], [2, 1],
];

// Zwei Schwingungen übereinander, als SVG-Pfad. `perioden` zählt Schwingungen des tieferen
// Tons. Einfache Verhältnisse wiederholen sich darin sichtbar, 16:15 nicht.
export function wellenPfad(faktoren, { breite = 320, hoehe = 72, perioden = 8 } = {}) {
  const punkte = Math.round(breite * 1.5);
  const mitte = hoehe / 2;
  let pfad = '';
  for (let i = 0; i <= punkte; i++) {
    const t = (i / punkte) * perioden;
    const y = faktoren.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0) / faktoren.length;
    pfad += `${i ? 'L' : 'M'}${((i / punkte) * breite).toFixed(1)},${(mitte - y * (mitte - 3)).toFixed(1)}`;
  }
  return pfad;
}

// Halbtonabstände von Ton zu Ton: Dur → [2, 2, 1, 2, 2, 2, 1].
export function schritte(halbtoene) {
  const liste = halbtoene[halbtoene.length - 1] === 12 ? halbtoene : [...halbtoene, 12];
  return liste.slice(1).map((h, i) => h - liste[i]);
}

// Dieselben Töne wie ein bekannter Akkord? Die Oktave zählt nicht als eigener Ton.
// Ohne Grundton gibt es keinen Treffer: Der Grundton ist hier immer Bund 0.
export function erkenneAkkord(halbtoene, akkorde) {
  const schluessel = (liste) => [...new Set(liste.map(mod12))].sort((a, b) => a - b).join();
  const gesucht = schluessel(halbtoene);
  return akkorde.find((a) => schluessel(a.halbtoene) === gesucht) || null;
}

// Akkorde einer siebentönigen Leiter: auf jedem Ton jeden zweiten Ton nehmen, dreimal.
// Liefert je Stufe die Halbtöne über dem Grundton der TONART (aufsteigend, auch über 12)
// und die Bauart. Bauarten außer dur/moll/vermindert gibt es in Dur, Moll und Phrygisch nicht.
const BAUART = { '4,7': 'dur', '3,7': 'moll', '3,6': 'vermindert' };

export function akkordeDerTonart(halbtoene) {
  const leiter = halbtoene.filter((h) => h < 12);
  if (leiter.length !== 7) return [];
  const ton = (i) => leiter[i % 7] + 12 * Math.floor(i / 7);
  return leiter.map((grund, i) => {
    const toene = [grund, ton(i + 2), ton(i + 4)];
    return { stufe: i, grund, toene, bauart: BAUART[`${toene[1] - grund},${toene[2] - grund}`] || null };
  });
}

// Römische Stufenzahl, gemessen an Dur: groß für Dur, klein für Moll, ° für vermindert,
// b vor tiefer liegenden Stufen (bVI). So schreiben es auch die Bausteine.
const ROEMISCH = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const DUR = [0, 2, 4, 5, 7, 9, 11];

export function stufenzahl({ stufe, grund, bauart }) {
  const zahl = bauart === 'dur' ? ROEMISCH[stufe] : ROEMISCH[stufe].toLowerCase();
  return `${grund < DUR[stufe] ? 'b' : ''}${zahl}${bauart === 'vermindert' ? '°' : ''}`;
}

// Nächste Hörtest-Aufgabe, nie zweimal dieselbe hintereinander. `zufall` ist einspeisbar,
// damit scripts/pruefe_tonlehre.mjs das nachrechnen kann.
export function naechsteAufgabe(auswahl, zuletzt = null, zufall = Math.random) {
  const offen = auswahl.length > 1 ? auswahl.filter((id) => id !== zuletzt) : auswahl;
  return offen[Math.floor(zufall() * offen.length)] ?? null;
}
