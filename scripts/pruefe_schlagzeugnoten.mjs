// Prüft den Notensatz für Schlagzeug (js/schlagzeug-notation.js): Stehen in den Noten
// genau die Schläge, die das Raster zeigt und die App spielt? Und füllen Noten und
// Pausen jeden Takt genau aus? Raster und Noten stehen untereinander — ein Unterschied
// fiele beim Lesen kaum auf.
//
// Aufruf: node scripts/pruefe_schlagzeugnoten.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { ausDemonstration, ausSpuren, baueNotation } from '../js/schlagzeug-notation.js';
import { schlagzeugnotenHtml } from '../js/ansichten/schlagzeugnoten.js';

let fehler = 0;
let geprueft = 0;
function pruefe(was, gut, detail = '') {
  geprueft += 1;
  if (gut) return;
  fehler += 1;
  console.error(`FEHLER ${was} ${detail}`);
}

const teileVon = (takt, name) => (takt[name] && !takt[name].leer ? takt[name].gruppen.flatMap((g) => g.teile) : []);

function vergleiche(id, notation, spuren) {
  const soll = new Set();
  for (const s of spuren) s.schritte.forEach((an, i) => { if (an) soll.add(`${i} ${s.instrument} ${s.betonung?.[i] || 0}`); });
  const ist = [];
  for (const takt of notation.takte) {
    for (const name of ['oben', 'unten']) {
      const teile = teileVon(takt, name);
      for (const x of teile) if (!x.pause) for (const k of x.koepfe) ist.push(`${x.schritt} ${k.instrument} ${k.betonung}`);
      if (!teile.length) continue;
      // Lückenlos und genau taktlang.
      let pos = takt.ab;
      for (const x of teile) {
        pruefe(`${id}: Lücke oder Überlappung`, x.schritt === pos, `bei Schritt ${x.schritt}, erwartet ${pos}`);
        pos += x.dauer;
      }
      pruefe(`${id}: Takt gefüllt`, pos === takt.ab + takt.laenge, `${pos} statt ${takt.ab + takt.laenge}`);
    }
  }
  pruefe(`${id}: gleiche Schläge wie im Raster`, ist.length === soll.size && ist.every((x) => soll.has(x)), `${ist.length} gegen ${soll.size}`);
  pruefe(`${id}: gleiche Länge`, notation.schritte === spuren[0].schritte.length, `${notation.schritte}`);
  // Gezeichnet: ein Laufbalken je Schritt, keine kaputte Zahl (neues Instrument ohne
  // Lage, neue Rasterdichte ohne Schrittbreite).
  const bild = schlagzeugnotenHtml(notation);
  pruefe(`${id}: Laufbalken je Schritt`, bild.split('class="noten-lauf"').length - 1 === notation.schritte);
  pruefe(`${id}: saubere Zahlen im SVG`, !/NaN|undefined|Infinity/.test(bild));
}

// 1. Der ganze Bestand.
let anzahl = 0;
for (const datei of readdirSync('data').filter((d) => /^bausteine\..*\.json$/.test(d))) {
  for (const b of JSON.parse(readFileSync(`data/${datei}`, 'utf8')).bausteine) {
    if (b.demonstration?.typ !== 'pattern') continue;
    anzahl += 1;
    vergleiche(b.id, ausDemonstration(b.demonstration), b.demonstration.spuren);
  }
}
for (const p of JSON.parse(readFileSync('data/patterns.json', 'utf8')).patterns) {
  if (p.typ !== 'drums') continue;
  anzahl += 1;
  vergleiche(p.id, ausSpuren(p.spuren, p.aufloesung), Object.entries(p.spuren).map(([n, s]) => ({ instrument: n === 'hihat' ? 'hihat_closed' : n, schritte: s })));
}

// 2. Jede denkbare Zählzeit in jeder Unterteilung — auch die, die noch niemand
//    eingetragen hat. Die Play-along-Beats (Sechzehntelraster) sind damit abgedeckt.
for (const ganze of [4, 8, 12, 16, 32]) {
  const n = ganze / 4;
  for (let bits = 1; bits < 2 ** n; bits++) {
    const schritte = Array.from({ length: ganze }, (_, i) => (i < n ? (bits >> i) & 1 : 0));
    const spuren = [{ instrument: 'snare', schritte }];
    vergleiche(`Raster ${ganze}, Muster ${bits}`, baueNotation({ spuren, ganze, takte: [{ zaehler: 4, nenner: 4, gruppen: [n, n, n, n] }] }), spuren);
  }
}

// 3. Bekannte Schreibweisen, von Hand gesetzt.
const kurz = (muster, ganze, unterteilt = 4) => {
  const schritte = [...muster].map((z) => (z === '.' ? 0 : 1));
  const g = ganze / unterteilt;
  const no = baueNotation({ spuren: [{ instrument: 'snare', schritte }], ganze, takte: [{ zaehler: 4, nenner: 4, gruppen: new Array(schritte.length / g).fill(g) }] });
  return no.takte[0].oben.gruppen
    .map((z) => (z.triole ? '3:' : '') + z.teile.map((x) => (x.pause ? 'p' : '') + { halbe: 2, viertel: 4, achtel: 8, sechzehntel: 16, zweiunddreissigstel: 32 }[x.name] + (x.punkt ? '.' : '')).join(' '))
    .filter(Boolean)
    .join(' | ');
};
for (const [was, muster, ganze, soll] of [
  ['Viertel', 'x.x.x.x.', 8, '4 | 4 | 4 | 4'],
  ['D-Beat-Kick', 'x..xx..x', 8, '4 | p8 8 | 4 | p8 8'],
  ['Backbeat', '..x...x.', 8, 'p4 | 4 | p4 | 4'],
  ['Schlag auf der Drei', '....x...', 8, 'p2 | 4 | p4'],
  ['Galopp', 'x.xxx.xxx.xxx.xx', 16, '8 16 16 | 8 16 16 | 8 16 16 | 8 16 16'],
  ['punktiert', 'x..xxx..x...x...', 16, '8. 16 | 16 8. | 4 | 4'],
  ['Triole', 'xxxx.xxx.x..', 12, '3:8 8 8 | 3:4 8 | 3:8 4 | 4'],
  ['Triole mit Pause', '.xx..x.x.x..', 12, '3:p8 8 8 | 3:p4 8 | 3:p8 4 | 4'],
  ['Herta', '....xxx.x.......................', 32, 'p8 32 32 16 | 4 | p2'],
]) {
  const ist = kurz(muster, ganze);
  pruefe(`Schreibweise ${was}`, ist === soll, `ist „${ist}“, soll „${soll}“`);
}

if (fehler) {
  console.error(`${fehler} von ${geprueft} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`OK — ${geprueft} Prüfungen am Schlagzeug-Notensatz, ${anzahl} Beats aus den Daten.`);
