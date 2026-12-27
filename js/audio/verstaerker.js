// Verstärker (themenneutral, DOM-frei): neuronale Aufnahmen echter Verstärker, live
// gerechnet im AudioWorklet von vendor/neural-amp-modeler-wasm.
//
// Anders als die Kennlinien im Zerr-Labor hat ein Modell ein Gedächtnis: Es reagiert
// auf das, was kurz vorher gespielt wurde. Daher kommen Nachgeben und Straffheit.
//
// Drei Eigenheiten, die man kennen muss:
//   - Die Modelle sind für 48 kHz trainiert, und die Bibliothek rechnet nicht um. Bei
//     44,1 kHz liegt alles, was der Verstärker am Klang formt, 8 % tiefer. Dafür lohnt
//     kein zweiter AudioContext.
//   - Jede Datei enthält eine große und eine kleine Fassung. `sparsam` nimmt die kleine
//     (ein Siebtel der Rechenzeit) — für Telefone.
//   - Ein Knoten rechnet auch unbenutzt weiter. Wer fertig ist, ruft `trenne()`.

let laden = null;

// Ein Fehlschlag wird nicht gemerkt, damit ein zweiter Versuch (wieder online) klappt.
function ladeBibliothek() {
  laden ||= import('../../vendor/neural-amp-modeler-wasm/index.js').catch((fehler) => {
    laden = null;
    throw fehler;
  });
  return laden;
}

export async function baueVerstaerker(ctx, { sparsam = false } = {}) {
  if (!ctx.audioWorklet) throw new Error('kein-audioworklet'); // http statt https
  const { NamEngine, fetchModel } = await ladeBibliothek();
  const maschine = await NamEngine.attach(ctx);
  const knoten = await maschine.createNode();
  return {
    eingang: knoten,
    ausgang: knoten,
    // null = Direktsignal: Der Knoten reicht dann unverändert durch.
    async lade(datei) {
      if (datei) await knoten.loadModel(await fetchModel(datei), { slimSize: sparsam ? 0 : 1 });
      else await knoten.unloadModel();
    },
    // Vor dem Modell, also wie weit der Verstärker aufgerissen ist — nicht die Lautstärke.
    setzeGain(db) {
      knoten.inputGain.setTargetAtTime(10 ** (db / 20), ctx.currentTime, 0.01);
    },
    setzePegel(faktor) {
      knoten.outputGain.setTargetAtTime(faktor, ctx.currentTime, 0.01);
    },
    trenne() {
      knoten.disconnect();
      knoten.dispose().catch(() => {});
    },
  };
}
