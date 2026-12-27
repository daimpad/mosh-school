// Schlagzeug-Notation (themenneutral, DOM-frei): macht aus einem Schlagraster
// (0/1 je Schritt) Notenwerte, Pausen und Balkengruppen. Gezeichnet wird in
// js/ansichten/schlagzeugnoten.js.
//
// Zwei Stimmen wie in Schlagzeugnoten üblich: Hände mit Hals nach oben, Füße nach
// unten. Ein Raster kennt keine Notenlängen, nur Einsätze — eine Note gilt deshalb
// bis zum nächsten Einsatz derselben Stimme, höchstens bis zum Ende ihrer Zählzeit.
// So bleibt jede Zählzeit auf einen Blick lesbar, und es braucht keine Haltebögen.
//
// `ganze` = Schritte je ganzer Note (8 = Achtelraster, 16 = Sechzehntel, 12 = Triolen).

const FUESSE = new Set(['kick', 'hihat_pedal']);

// Darstellbare Werte als Anteil der ganzen Note, größter zuerst. `striche` = Zahl der
// Balken bzw. Fähnchen.
const WERTE = [
  { teil: 1 / 2, name: 'halbe', striche: 0 },
  { teil: 3 / 8, name: 'viertel', striche: 0, punkt: true },
  { teil: 1 / 4, name: 'viertel', striche: 0 },
  { teil: 3 / 16, name: 'achtel', striche: 1, punkt: true },
  { teil: 1 / 8, name: 'achtel', striche: 1 },
  { teil: 3 / 32, name: 'sechzehntel', striche: 2, punkt: true },
  { teil: 1 / 16, name: 'sechzehntel', striche: 2 },
  { teil: 1 / 32, name: 'zweiunddreissigstel', striche: 3 },
];
const PAUSEN = WERTE.filter((w) => !w.punkt);

function groessterWert(dauer, ganze, werte) {
  const w = werte.find((x) => x.teil * ganze <= dauer + 1e-9);
  if (!w) throw new Error(`Notenwert ${dauer}/${ganze} nicht darstellbar`);
  return { ...w, dauer: Math.round(w.teil * ganze) };
}

function pausen(ab, dauer, ganze) {
  const liste = [];
  for (let rest = dauer, pos = ab; rest > 0; ) {
    const w = groessterWert(rest, ganze, PAUSEN);
    liste.push({ pause: true, schritt: pos, ...w });
    pos += w.dauer;
    rest -= w.dauer;
  }
  return liste;
}

// Eine Zählzeit einer Stimme → { triole, teile[] }. `koepfe(i)` liefert die Schläge
// im Schritt i.
function zaehlzeit(koepfe, ab, laenge, ganze) {
  const einsaetze = [];
  for (let i = ab; i < ab + laenge; i++) if (koepfe(i).length) einsaetze.push(i);
  // Im Zwölferraster dauert eine Zählzeit drei Schritte: Alles, was sie unterteilt,
  // ist eine Triole und wird wie im Achtelraster geschrieben (drei Achtel statt zwei).
  const triole = ganze % 3 === 0 && einsaetze.length > 0 && !(einsaetze.length === 1 && einsaetze[0] === ab);
  const g = triole ? (ganze * 2) / 3 : ganze;
  const teile = [];
  const erster = einsaetze[0] ?? ab + laenge;
  if (erster > ab) teile.push(...pausen(ab, erster - ab, g));
  einsaetze.forEach((pos, n) => {
    const platz = (einsaetze[n + 1] ?? ab + laenge) - pos;
    const wert = groessterWert(platz, g, WERTE);
    teile.push({ schritt: pos, koepfe: koepfe(pos), ...wert });
    if (platz > wert.dauer) teile.push(...pausen(pos + wert.dauer, platz - wert.dauer, g));
  });
  return { ab, laenge, triole, teile };
}

function stimme(koepfe, takt, ganze) {
  const gruppen = [];
  let ab = takt.ab;
  for (const laenge of takt.gruppen) {
    gruppen.push(zaehlzeit(koepfe, ab, laenge, ganze));
    ab += laenge;
  }
  if (!gruppen.some((g) => g.teile.some((x) => !x.pause))) return { leer: true, gruppen: [] };
  // Zwei leere Viertel, die zusammen eine Takthälfte füllen, werden eine halbe Pause.
  if (takt.zaehler === 4 && takt.nenner === 4) {
    for (const i of [0, 2]) {
      const [a, b] = [gruppen[i], gruppen[i + 1]];
      if (a.teile[0].dauer === a.laenge && a.teile[0].pause && b.teile[0].dauer === b.laenge && b.teile[0].pause) {
        a.teile = pausen(a.ab, a.laenge + b.laenge, ganze);
        b.teile = [];
      }
    }
  }
  return { leer: false, gruppen };
}

// Baut das Notenbild. `takte`: [{ zaehler, nenner, gruppen: [Schritte je Zählzeit] }].
export function baueNotation({ spuren, ganze, takte }) {
  const belegt = spuren.filter((s) => s.schritte.some(Boolean));
  const koepfeFuer = (teil) => (i) => teil
    .filter((s) => s.schritte[i])
    .map((s) => ({ instrument: s.instrument, betonung: s.betonung?.[i] || 0 }));
  const haende = belegt.filter((s) => !FUESSE.has(s.instrument));
  const fuesse = belegt.filter((s) => FUESSE.has(s.instrument));
  let ab = 0;
  const fertig = takte.map((roh) => {
    const takt = { ...roh, ab, laenge: roh.gruppen.reduce((a, b) => a + b, 0) };
    ab += takt.laenge;
    return {
      ...takt,
      oben: haende.length ? stimme(koepfeFuer(haende), takt, ganze) : null,
      unten: fuesse.length ? stimme(koepfeFuer(fuesse), takt, ganze) : null,
    };
  });
  return { ganze, takte: fertig, instrumente: belegt.map((s) => s.instrument), schritte: ab };
}

const vierViertel = (ganze) => ({ zaehler: 4, nenner: 4, gruppen: new Array(4).fill(ganze / 4) });

// Baustein-Feld `demonstration` (typ pattern). Bei /8-Takten ist ein Schritt eine
// Achtel und `gruppierung` nennt die Zählzeiten, auch über mehrere Takte hinweg
// („5/8+7/8“ mit 2-3-2-2-3).
export function ausDemonstration(demo) {
  const laenge = demo.spuren[0].schritte.length;
  const takte = [];
  if (demo.taktart === '4/4') {
    for (let i = 0; i < laenge; i += demo.aufloesung) takte.push(vierViertel(demo.aufloesung));
    return baueNotation({ spuren: demo.spuren, ganze: demo.aufloesung, takte });
  }
  const rest = [...demo.gruppierung];
  for (const art of demo.taktart.split('+')) {
    const [zaehler, nenner] = art.split('/').map(Number);
    const gruppen = [];
    for (let n = 0; n < zaehler; ) {
      n += rest[0];
      gruppen.push(rest.shift());
    }
    takte.push({ zaehler, nenner, gruppen });
  }
  return baueNotation({ spuren: demo.spuren, ganze: 8, takte });
}

// Eintrag aus data/patterns.json bzw. ein Play-along-Beat: `spuren` als Objekt, ein
// Schritt ist ohne `aufloesung` eine Achtel. Sieben Achtel sind ein 7/8 als 2+2+3.
export function ausSpuren(spuren, ganze = 8) {
  const liste = Object.entries(spuren).map(([name, schritte]) => ({ instrument: name === 'hihat' ? 'hihat_closed' : name, schritte }));
  const laenge = Math.max(...liste.map((s) => s.schritte.length));
  const takte = laenge === 7 && ganze === 8
    ? [{ zaehler: 7, nenner: 8, gruppen: [2, 2, 3] }]
    : Array.from({ length: laenge / ganze }, () => vierViertel(ganze));
  return baueNotation({ spuren: liste, ganze, takte });
}
