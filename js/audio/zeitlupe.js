// Zeitlupe (themenneutral, DOM-frei): spielt eine Aufnahme langsamer oder schneller,
// ohne dass sich die Tonhöhe ändert — und umgekehrt. Gerechnet wird im AudioWorklet
// von vendor/signalsmith-stretch (MIT, WASM in einer Datei).
//
// Fünf Eigenheiten der Bibliothek, die hier und nur hier abgefangen werden:
//   - Ihre Vorgabe (120-ms-Block, Abstand ein Viertel) klingt durchgehend zu hoch: am
//     tiefen Bass-E bis zu 11 Cent, bei reinen Tönen mehr — zu viel zum Mitspielen. Mit
//     einem Achtel Abstand und längerem Block bleiben unter 2 Cent (`EINSTELLUNG`).
//   - `schedule()` liest die Startzeit aus `outputTime`, legt sie aber unter `output`
//     ab. Nur eines zu setzen, lässt den Wechsel still zur falschen Zeit greifen.
//   - Ein Wechsel „jetzt“ überspringt die Ausgangslatenz: Bei halbem Tempo fehlen
//     dann die ersten 30 ms. Deshalb liegt jeder Wechsel um die Latenz voraus.
//   - Liegt die Stelle hinter dem Schleifenende, zieht sie je Block nur EINE
//     Schleifenlänge ab. Wer eine Schleife setzt, muss also hineinspringen.
//   - Nach dem Anhalten klingt ein Rest nach (s. `tor` unten).

export const EINSTELLUNG = { blockMs: 200, intervalMs: 25 };
const AUSKLANG = 0.3; // Sekunden, bis nach dem Anhalten nichts mehr nachklingt

let laden = null;

// Lädt die Bibliothek beim ersten Bedarf. Ein Fehlschlag wird nicht gemerkt, damit
// ein zweiter Versuch (wieder online) klappen kann.
function ladeBibliothek() {
  laden ||= import('../../vendor/signalsmith-stretch/signalsmith-stretch.js').then(
    (modul) => modul.default,
    (fehler) => {
      laden = null;
      throw fehler;
    },
  );
  return laden;
}

// Stelle in der Aufnahme (Sekunden) zur Kontextzeit `zeit`. Der Anker beschreibt den
// letzten Wechsel: { zeit, stelle, rate, von, bis }; von === bis heißt ohne Schleife.
export function stelleBei(anker, zeit) {
  const stelle = anker.stelle + Math.max(0, zeit - anker.zeit) * anker.rate;
  const laenge = anker.bis - anker.von;
  if (laenge <= 0 || stelle < anker.bis) return stelle;
  return anker.von + ((stelle - anker.bis) % laenge);
}

// Wohin ein Start springt: in die Schleife hinein, wenn die Stelle außerhalb liegt.
export function startStelle(stelle, von, bis, dauer) {
  const [anfang, ende] = bis > von ? [von, bis] : [0, dauer];
  return stelle >= anfang && stelle < ende - 0.02 ? stelle : anfang;
}

// Hüllkurve für die Wellenform: je Spalte der größte Ausschlag über alle Kanäle.
export function huellkurve(kanaele, spalten) {
  const n = kanaele[0].length;
  const werte = new Float32Array(spalten);
  for (const kanal of kanaele) {
    for (let s = 0; s < spalten; s++) {
      const ende = Math.floor(((s + 1) * n) / spalten);
      let max = werte[s];
      for (let i = Math.floor((s * n) / spalten); i < ende; i++) {
        const a = Math.abs(kanal[i]);
        if (a > max) max = a;
      }
      werte[s] = max;
    }
  }
  return werte;
}

// Baut die Zeitlupe an `ziel`. Ein Knoten genügt für beliebig viele Aufnahmen
// nacheinander (`lade`) — ein AudioWorklet-Knoten rechnet auch unbenutzt weiter,
// deshalb legt der Aufrufer genau einen an.
export async function baueZeitlupe(ctx, ziel) {
  if (!ctx.audioWorklet) throw new Error('kein-audioworklet'); // http statt https
  const SignalsmithStretch = await ladeBibliothek();
  const knoten = await SignalsmithStretch(ctx, {
    numberOfInputs: 1, // unbenutzt, aber ohne Eingang bricht die Bibliothek in der Pause ab
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  await knoten.configure(EINSTELLUNG);
  const vorlauf = (await knoten.latency()) / 2;
  // Nach dem Anhalten läuft der letzte Rechenblock noch gut 0,2 s aus. Das Tor macht
  // sofort still und öffnet erst zum nächsten Einsatz — sonst klänge beim Wechsel der
  // Aufnahme ein Rest der alten in die neue.
  const tor = ctx.createGain();
  tor.gain.value = 0;
  knoten.connect(tor).connect(ziel);
  let anker = null;
  let gehalten = -1; // Kontextzeit des letzten Anhaltens

  return {
    // `kanaele`: Float32Array je Kanal in der Abtastrate des Kontexts. Sie werden
    // ÜBERGEBEN, nicht kopiert — danach sind sie beim Aufrufer leer. Bei zehn Minuten
    // Stereo spart das gut 200 MB.
    async lade(kanaele) {
      if (anker) this.halte();
      const rest = AUSKLANG - (ctx.currentTime - gehalten);
      if (gehalten >= 0 && rest > 0) await new Promise((weiter) => setTimeout(weiter, rest * 1000));
      await knoten.dropBuffers();
      await knoten.addBuffers(kanaele, kanaele.map((k) => k.buffer));
    },
    // Startet oder ändert die Wiedergabe. Ohne `stelle` läuft sie an der Stelle weiter,
    // an der sie beim Greifen der Änderung ohnehin wäre.
    spiele({ stelle, rate, halbtoene, von = 0, bis = 0 }) {
      const zeit = ctx.currentTime + vorlauf;
      if (!anker) tor.gain.setTargetAtTime(1, zeit, 0.002);
      const ab = stelle ?? (anker ? stelleBei(anker, zeit) : von);
      anker = { zeit, stelle: ab, rate, von, bis };
      knoten.schedule({
        active: true, input: ab, rate, semitones: halbtoene, loopStart: von, loopEnd: bis, outputTime: zeit, output: zeit,
      });
    },
    halte() {
      anker = null;
      gehalten = ctx.currentTime;
      tor.gain.cancelScheduledValues(ctx.currentTime);
      tor.gain.setTargetAtTime(0, ctx.currentTime, 0.005);
      knoten.schedule({ active: false });
    },
    laeuft: () => !!anker,
    stelle: () => (anker ? stelleBei(anker, ctx.currentTime) : null),
  };
}
