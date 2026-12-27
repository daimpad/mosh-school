// Prüft js/tonlehre.js gegen data/tunings.json: Schritte, Akkordnamen, Akkorde der Tonart.
import { readFileSync } from 'node:fs';
import * as T from '../js/tonlehre.js';
import { benenne, tonklasse } from '../js/griffbrett.js';

const { skalen, akkorde, intervalle } = JSON.parse(readFileSync(new URL('../data/tunings.json', import.meta.url)));
const skala = (id) => skalen.find((s) => s.id === id);
let fehler = 0;
const gleich = (was, ist, soll) => {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return;
  fehler += 1;
  console.error(`FEHLER ${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`);
};

gleich('Schritte Dur', T.schritte(skala('dur').halbtoene), [2, 2, 1, 2, 2, 2, 1]);
gleich('Schritte Moll', T.schritte(skala('moll_natuerlich').halbtoene), [2, 1, 2, 2, 1, 2, 2]);
gleich('Schritte Phrygisch', T.schritte(skala('phrygisch').halbtoene), [1, 2, 2, 2, 1, 2, 2]);
for (const s of skalen) gleich(`${s.id} endet auf der Oktave`, T.schritte(s.halbtoene).reduce((a, b) => a + b), 12);

const stufen = (id) => T.akkordeDerTonart(skala(id).halbtoene).map(T.stufenzahl).join(' ');
gleich('Akkorde in Dur', stufen('dur'), 'I ii iii IV V vi vii°');
gleich('Akkorde in Moll', stufen('moll_natuerlich'), 'i ii° bIII iv v bVI bVII');
gleich('Akkorde in Phrygisch', stufen('phrygisch'), 'i bII bIII iv v° bVI bvii');
gleich('Pentatonik hat keine sieben Akkorde', T.akkordeDerTonart(skala('moll_pentatonik').halbtoene), []);

// Jeder Akkord der App wird an seinen Tönen erkannt, und keine zwei sind dieselben.
for (const a of akkorde) gleich(`Akkord ${a.id}`, T.erkenneAkkord(a.halbtoene, akkorde)?.id, a.id);
gleich('unbekannter Akkord', T.erkenneAkkord([0, 1, 6], akkorde), null);

// Verhältnis und Halbtonabstand meinen denselben Ton (reine Stimmung höchstens 18 Cent daneben).
T.VERHAELTNISSE.forEach(([a, b], h) => {
  const cent = 1200 * Math.log2(a / b) - h * 100;
  if (Math.abs(cent) > 18) gleich(`Verhältnis bei ${h} Halbtönen`, cent, 0);
});
for (const i of intervalle) if (!T.VERHAELTNISSE[i.halbtoene[1]]) gleich(`Verhältnis für ${i.id}`, null, 'vorhanden');

const namen = (grund, id) => [...benenne(tonklasse(grund), akkorde.find((a) => a.id === id)).namen.values()].join(' ');
gleich('E-Dur', namen('E', 'dur'), 'E G# B');
gleich('E-Moll', namen('E', 'moll'), 'E G B');

let zuletzt = null;
for (let i = 0; i < 200; i++) {
  const neu = T.naechsteAufgabe(['a', 'b', 'c'], zuletzt, () => (i * 0.37) % 1);
  if (neu === zuletzt || !neu) gleich('Hörtest wiederholt sich', neu, 'anderes');
  zuletzt = neu;
}
if (fehler) process.exit(1);
console.log('OK — Tonleitern, Akkorde und Tonarten stimmen.');
