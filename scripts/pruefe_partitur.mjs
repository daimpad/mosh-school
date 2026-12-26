// Prüft js/partitur.js: Stimmt der Zeitplan, den das Noten-Werkzeug abspielt?
// Rechnet kleine Stücke durch, deren Ergebnis von Hand feststeht — Wiederholungen,
// Tempowechsel, Spielweisen, Schlagzeug-Zuordnung, Taktbereiche — und liest ein
// Stück einmal als Guitar-Pro-Datei zurück. Fängt auch ein alphaTab-Update ab,
// das sich anders verhält.
//
// Aufruf: node scripts/pruefe_partitur.mjs
import * as at from '../vendor/alphatab/alphatab.core.min.js';
import { baueAblauf, bereichsFenster, ersteSpur, saitenZeile, schritteIm, stimmeFuer } from '../js/partitur.js';

let fehler = 0;
let geprueft = 0;
function gleich(was, ist, soll) {
  geprueft += 1;
  if (JSON.stringify(ist) === JSON.stringify(soll)) return;
  fehler += 1;
  console.error(`FEHLER ${was}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`);
}
const rund = (x) => Math.round(x * 1000) / 1000;
const lade = (tex) => at.importer.ScoreLoader.loadAlphaTex(tex, new at.Settings());
const plan = (score) => baueAblauf(at, score, new at.Settings());
const zeiten = (a) => a.schritte.filter((s) => s.toene.length).map((s) => rund(s.zeit));
const toene = (a) => a.schritte.flatMap((s) => s.toene);
const GIT = '\\track "G" \\staff {tabs} \\tuning E4 B3 G3 D3 A2 E2 \\instrument 30';

// 1. Wiederholung: Takt 2 läuft zweimal, 120 BPM → jeder Takt 2 s.
{
  const a = plan(lade(`\\tempo 120 ${GIT} :1 0.6 | \\ro \\rc 2 :1 3.6 | :1 5.6`));
  gleich('Wiederholung: Takte', a.takte.map((t) => t.index), [0, 1, 1, 2]);
  gleich('Wiederholung: Zeiten', zeiten(a), [0, 2, 4, 6]);
  gleich('Wiederholung: Töne', toene(a).map((t) => t.midi), [40, 43, 43, 45]);
  gleich('Wiederholung: Ende', rund(a.ende), 8);
  gleich('Bereich: nur der erste Durchlauf', bereichsFenster(a, 1, 1), { von: 2, bis: 4 });
  gleich('Bereich: alles bis zum Wiederholungszeichen', bereichsFenster(a, 0, 2), { von: 0, bis: 4 });
}
// 2. Tempowechsel mitten im Stück.
{
  const a = plan(lade(`\\tempo 120 ${GIT} :2 0.6 0.6 | \\tempo 60 :2 0.6 0.6`));
  gleich('Tempowechsel: Zeiten', zeiten(a), [0, 1, 2, 4]);
  gleich('Tempowechsel: Ende', rund(a.ende), 6);
}
// 3. Spielweisen kommen an der richtigen Note an.
{
  const a = plan(lade(`\\tempo 120 ${GIT} :8 0.6{pm} 0.6 0.6{x} 3.6{h} 5.6 0.6{g} (2.5 0.6{pm}) 0.6{b (0 4)}`));
  gleich('Palm Mute', toene(a).map((t) => t.gedaempft), [true, false, false, false, false, false, false, true, false]);
  gleich('Dead Note', toene(a).findIndex((t) => t.tot), 2);
  gleich('Hammer-on: Ziel gebunden, Start nicht', toene(a).map((t) => t.gebunden).indexOf(true), 4);
  gleich('Ghost Note', toene(a)[5].betonung, -1);
  gleich('Ungespielt gemeldet', a.ungespielt, ['bending']);
}
// 4. Tremolo-Picking wird ausgeschrieben, ein Bindebogen schlägt nicht neu an.
{
  const a = plan(lade(`\\tempo 120 ${GIT} :4 0.6{tp 16} r r r | :2 5.6 -.6`));
  gleich('Tremolo: vier Sechzehntel', zeiten(a), [0, 0.125, 0.25, 0.375, 2]);
}
// 5. Schlagzeug: jede Trommel landet auf ihrer Stimme, Unbekanntes wird gezählt.
{
  const a = plan(lade(`\\tempo 120 \\track "D" \\instrument percussion \\articulation defaults
    :8 "Kick (hit)" "Snare (hit)" "Hi-Hat (closed)" "Hi-Hat (open)" "China (hit)" "Crash high (hit)" "Low Tom (hit)" "Cowbell medium (hit)"`));
  gleich('Schlagzeug: Stimmen', toene(a).map((t) => t.trommel), ['kick', 'snare', 'hihat', 'hihat_offen', 'china', 'crash', 'tom_tief']);
  gleich('Schlagzeug: Unbekanntes gezählt', a.stumm, 1);
}
// 6. Stimme je Spur nach General MIDI.
{
  const s = lade('\\track "A" \\instrument 27 :1 r | \\track "B" \\instrument 30 :1 r | \\track "C" \\instrument 33 :1 r | \\track "D" \\instrument 52 :1 r |');
  gleich('Stimmen je Spur', s.tracks.map(stimmeFuer), ['clean', 'gitarre', 'bass', 'ersatz']);
}
{
  // Wie in echten Dateien: Gesang vorn, und auch das Schlagzeug trägt „Saiten“.
  const s = lade('\\track "Gesang" \\staff {tabs} \\tuning E4 B3 G3 D3 A2 E2 \\instrument 52 :1 0.1 | \\track "Drums" \\instrument percussion :1 r | \\track "Git" \\staff {tabs} \\tuning E4 B3 G3 D3 A2 E2 \\instrument 30 :1 0.6 |');
  s.tracks[1].staves[0].stringTuning.tunings = [0, 0, 0, 0, 0, 0];
  gleich('Schlagzeug meldet Saiten, hat aber keine Tabulatur', [s.tracks[1].staves[0].isStringed, !!saitenZeile(s.tracks[1])], [true, false]);
  gleich('Gezeigt wird zuerst die Gitarre', ersteSpur(s), 2);
}
// 7. Pause am Bereichsanfang: Der Schleifenanfang bleibt auf der Eins.
{
  const a = plan(lade(`\\tempo 120 ${GIT} :1 0.6 | :4 r 0.6 0.6 0.6`));
  a.schritte = a.schritte.filter((s) => s.toene.length); // ohne Klick und Marken
  gleich('Auftaktpause', schritteIm(a, 2, 4).map((s) => rund(s.zeit)), [2, 2.5, 3, 3.5]);
}
// 8. Hin und zurück als Guitar-Pro-Datei: derselbe Zeitplan.
{
  const score = lade(`\\tempo 150 ${GIT} \\ro :8 0.6{pm} :16 0.6{pm} 0.6{pm} :4 (5.5 3.6) :2 0.6 | \\rc 2 :1 5.6`);
  const bytes = new at.exporter.Gp7Exporter().export(score, new at.Settings());
  const zurueck = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings());
  const kern = (a) => a.schritte.map((s) => [rund(s.zeit), s.toene.map((t) => [t.midi, t.gedaempft])]);
  gleich('Guitar-Pro-Datei', kern(plan(zurueck)), kern(plan(score)));
}

if (!geprueft) throw new Error('nichts geprüft');
if (fehler) {
  console.error(`${fehler} von ${geprueft} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`OK — ${geprueft} Prüfungen am Zeitplan des Noten-Werkzeugs.`);
