// Prüft die Zeitlupe (js/audio/zeitlupe.js) samt vendor/signalsmith-stretch: Stimmen
// Tempo, Tonhöhe und Schleife wirklich? Das Worklet läuft hier in Node mit einem
// nachgebauten AudioWorkletProcessor — also mit dem echten WASM, nicht mit einer
// Attrappe, und ohne Browser. Fängt auch ein Update der Bibliothek ab.
//
// Aufruf: node scripts/pruefe_zeitlupe.mjs [abtastrate]   (Vorgabe 48000)
import { EINSTELLUNG, huellkurve, startStelle, stelleBei } from '../js/audio/zeitlupe.js';

const SR = Number(process.argv[2]) || 48000;
const BLOCK = 128;
let Klasse = null;
globalThis.sampleRate = SR;
globalThis.currentTime = 0;
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = { postMessage: (daten) => this.antwort?.(daten), onmessage: null };
  }
};
globalThis.registerProcessor = (_, k) => { Klasse = k; };
await import('../vendor/signalsmith-stretch/signalsmith-stretch.js');

let fehler = 0;
let geprueft = 0;
function pruefe(was, gut, detail = '') {
  geprueft += 1;
  if (gut) return;
  fehler += 1;
  console.error(`FEHLER ${was} ${detail}`);
}
const nahe = (was, ist, soll, toleranz) => pruefe(was, Math.abs(ist - soll) <= toleranz, `ist ${ist.toFixed(4)}, soll ${soll} ± ${toleranz}`);

// Spielt `signal` nach dem Plan ab und liefert den Ausgang. `befehle` läuft vor dem
// Block, in den seine Zeit fällt.
async function spiele(signal, dauer, befehle) {
  globalThis.currentTime = 0;
  const p = new Klasse({ numberOfOutputs: 1, outputChannelCount: [1] });
  let bereit;
  const start = new Promise((r) => { bereit = r; });
  const antworten = {};
  p.antwort = ([id, wert]) => { if (id === 'ready') bereit(); else antworten[id] = wert; };
  await start;
  let nr = 0;
  const rufe = (...daten) => { const id = nr++; p.port.onmessage({ data: [id, ...daten] }); return antworten[id]; };
  rufe('addBuffers', [signal]);
  rufe('configure', EINSTELLUNG);
  const vorlauf = rufe('latency') / 2;
  const aus = new Float32Array(Math.ceil((dauer * SR) / BLOCK) * BLOCK);
  const offen = [...befehle];
  for (let i = 0; i < aus.length; i += BLOCK) {
    globalThis.currentTime = i / SR;
    while (offen.length && offen[0].bei <= currentTime) {
      const { bei, ...rest } = offen.shift();
      const zeit = currentTime + vorlauf;
      rufe('schedule', { active: true, semitones: 0, loopStart: 0, loopEnd: 0, ...rest, outputTime: zeit, output: zeit });
    }
    p.process([[]], [[aus.subarray(i, i + BLOCK)]], {});
  }
  return { aus, vorlauf };
}
const ton = (hz, dauer) => Float32Array.from({ length: dauer * SR }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / SR));
const cent = (ist, soll) => 1200 * Math.log2(ist / soll);
// Abweichung vom Sollton in Cent: Wie schnell dreht sich die Phase gegen einen
// Vergleichston? Median über viele Abschnitte, ein einzelner Sprung zählt also nicht.
// Autokorrelation taugt hier nicht, sie lag schon am unbearbeiteten Ton 2 Cent daneben.
function verstimmung(daten, soll) {
  const n = Math.round(SR * 0.15);
  const schritt = Math.round(SR * 0.025);
  const w = (2 * Math.PI * soll) / SR;
  const phase = (s) => {
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const x = daten[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
      re += x * Math.cos(w * (s + i));
      im -= x * Math.sin(w * (s + i));
    }
    return Math.atan2(im, re);
  };
  const werte = [];
  const start = Math.round(SR * 0.5);
  let alt = phase(start);
  for (let s = start + schritt; s + n < daten.length; s += schritt) {
    const neu = phase(s);
    const d = neu - alt - 2 * Math.PI * Math.round((neu - alt) / (2 * Math.PI));
    werte.push(cent(soll + (d * SR) / (2 * Math.PI * schritt), soll));
    alt = neu;
  }
  return werte.sort((x, y) => x - y)[werte.length >> 1];
}
// Einsätze: Zeitpunkte, an denen ein 5-ms-Fenster nach Ruhe laut wird.
function einsaetze(daten, schwelle = 0.1) {
  const w = Math.round(SR * 0.005);
  const liste = [];
  let ruhe = 99;
  for (let i = 0; i + w <= daten.length; i += w) {
    let max = 0;
    for (let k = i; k < i + w; k++) max = Math.max(max, Math.abs(daten[k]));
    if (max > schwelle && ruhe > 15) liste.push(i / SR);
    ruhe = max > schwelle ? 0 : ruhe + 1;
  }
  return liste;
}

// 1. Tonhöhe bleibt bei jedem Tempo stehen. Mit der Vorgabe der Bibliothek schlägt
//    genau das an (bis 16 Cent bei 82 Hz). Unter 60 Hz ist ein reiner Ton kein faires
//    Maß mehr — echte Bass-Saiten lagen auch dort unter 2 Cent.
pruefe('Messverfahren am unbearbeiteten Ton', Math.abs(verstimmung(ton(82.41, 4), 82.41)) < 0.01);
for (const hz of [61.74, 82.41, 220, 440]) {
  for (const rate of [0.3, 0.5, 0.75, 1.2]) {
    const { aus } = await spiele(ton(hz, 4), 2.5, [{ bei: 0, input: 0, rate }]);
    nahe(`Tonhöhe ${hz} Hz bei ${rate}`, verstimmung(aus, hz), 0, 2);
  }
}
// 2. Transponieren trifft Halbtöne, auch zusammen mit langsamem Tempo Ungenauer
//    als das Tempo allein: reine Töne bis 9 Cent daneben, echte Saiten bis 6. Ein
//    kleinerer Abstand halbiert das, verdoppelt aber die Rechenlast.
for (const hz of [110, 220]) {
  for (const semitones of [-2, -1, 3]) {
    const soll = hz * 2 ** (semitones / 12);
    const { aus } = await spiele(ton(hz, 4), 2.5, [{ bei: 0, input: 0, rate: 0.6, semitones }]);
    nahe(`${hz} Hz transponiert um ${semitones}`, verstimmung(aus, soll), 0, 10);
  }
}
// 3. Tempo: Ein Anschlag alle 0,5 s kommt bei Rate r alle 0,5/r s — und dort, wo
//    stelleBei() ihn erwartet (daran hängt die Laufmarke).
const schlaege = new Float32Array(6 * SR);
for (let s = 0.5; s < 6; s += 0.5) for (let i = 0; i < SR * 0.03; i++) schlaege[s * SR + i] = 0.7 * Math.sin((2 * Math.PI * 900 * i) / SR) * Math.exp(-i / (SR * 0.01));
for (const rate of [0.5, 0.75, 1]) {
  const { aus, vorlauf } = await spiele(schlaege, 4, [{ bei: 0, input: 0, rate }]);
  const e = einsaetze(aus);
  nahe(`Abstand bei ${rate}`, (e.at(-1) - e[0]) / (e.length - 1), 0.5 / rate, 0.006);
  nahe(`Laufmarke bei ${rate}`, stelleBei({ zeit: vorlauf, stelle: 0, rate, von: 0, bis: 0 }, e[1]), 1, 0.03);
}
// 4. Schleife: 1,25–2,25 s enthält zwei Schläge, die Runde dauert bei halbem Tempo 2 s.
{
  const { aus } = await spiele(schlaege, 6.4, [{ bei: 0, input: 1.25, rate: 0.5, loopStart: 1.25, loopEnd: 2.25 }]);
  const e = einsaetze(aus);
  pruefe('Schleife: sechs Schläge', e.length === 6, JSON.stringify(e));
  nahe('Schleife: Rundendauer', e[2] - e[0], 2, 0.03);
  nahe('Schleife: dritte Runde', e[4] - e[2], 2, 0.03);
}
// 5. Tempowechsel mitten im Stück, von derselben Stelle aus.
{
  const { aus, vorlauf } = await spiele(schlaege, 4, [{ bei: 0, input: 0, rate: 1 }, { bei: 1.2, input: 1.2, rate: 0.5 }]);
  const e = einsaetze(aus).filter((x) => x > 1.4);
  nahe('Tempowechsel: nächster Schlag', e[0], 1.2 + vorlauf + 0.3 / 0.5, 0.04);
}
// 6. Die reinen Funktionen.
const schleife = { zeit: 10, stelle: 3, rate: 0.5, von: 2, bis: 4 };
nahe('stelleBei vor dem Umbruch', stelleBei(schleife, 11), 3.5, 1e-9);
nahe('stelleBei nach zwei Runden', stelleBei(schleife, 17), 2.5, 1e-9);
nahe('stelleBei vor dem Start', stelleBei(schleife, 9), 3, 1e-9);
nahe('Start außerhalb springt in die Schleife', startStelle(9, 2, 4, 20), 2, 0);
nahe('Start innerhalb bleibt', startStelle(3, 2, 4, 20), 3, 0);
nahe('Start am Ende beginnt von vorn', startStelle(20, 0, 0, 20), 0, 0);
pruefe('Hüllkurve', JSON.stringify([...huellkurve([new Float32Array([0, -1, 0.5, 0]), new Float32Array([0, 0, 0, -0.75])], 2)]) === '[1,0.75]');

if (fehler) {
  console.error(`${fehler} von ${geprueft} Prüfungen fehlgeschlagen.`);
  process.exit(1);
}
console.log(`OK — ${geprueft} Prüfungen an der Zeitlupe (echtes WASM).`);
