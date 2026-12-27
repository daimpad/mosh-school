// Zeichnet Schlagzeugnoten als SVG. Was wo steht und wie lang es dauert, rechnet
// js/schlagzeug-notation.js; hier geht es nur um Linien, Köpfe und Balken.
//
// Die Noten stehen immer UNTER dem Raster und ersetzen es nie: Das Raster ist die
// Textfassung für Screenreader (das SVG ist aria-hidden), und wer Noten lernen will,
// sieht so beides zum selben Beat. Alle Farben sind currentColor.
//
// Jeder Takt ist ein eigenes SVG, damit lange Beats auf schmalen Schirmen umbrechen.
// Der Laufbalken hängt an `[data-schritt]` — dieselbe Marke, die Raster und Loops tragen.

import { t } from '../i18n.js';
import { esc } from '../oberflaeche.js';

const H = 4; // halber Linienabstand: eine Tonstufe

// Lage in Stufen unter der obersten Linie (übliche Anordnung im Fünfliniensystem)
// und Kopfform. Becken tragen ein Kreuz, Trommeln einen vollen Kopf.
const LAGE = {
  china: [-4, 'kreuz-kreis'],
  splash: [-3, 'kreuz'],
  stack: [-3, 'raute'],
  crash: [-2, 'kreuz'],
  hihat_closed: [-1, 'kreuz'],
  hihat_open: [-1, 'kreuz', 'offen'],
  ride: [0, 'kreuz'],
  ride_bell: [0, 'raute'],
  tom_hi: [1, 'voll'],
  tom_mid: [2, 'voll'],
  snare: [3, 'voll'],
  tom_lo: [5, 'voll'],
  kick: [7, 'voll'],
  hihat_pedal: [9, 'kreuz'],
};
// Breite je Schritt nach Rasterdichte (Schritte je ganzer Note).
const SCHRITTBREITE = { 4: 44, 8: 27, 12: 21, 16: 17, 32: 11.5 };

const z = (n) => String(Math.round(n * 100) / 100);
const linie = (x1, y1, x2, y2, dick = 1.1) => `<path d="M${z(x1)} ${z(y1)}L${z(x2)} ${z(y2)}" stroke-width="${dick}"/>`;

function kopf(x, y, form, hohl) {
  if (form === 'voll') {
    return `<ellipse cx="${z(x)}" cy="${z(y)}" rx="4.7" ry="3.4" transform="rotate(-20 ${z(x)} ${z(y)})" ${hohl ? 'stroke-width="1.6"' : 'class="voll"'}/>`;
  }
  if (form === 'raute') return `<path ${hohl ? '' : 'class="voll" '}d="M${z(x - 4.4)} ${z(y)}L${z(x)} ${z(y - 4.4)}L${z(x + 4.4)} ${z(y)}L${z(x)} ${z(y + 4.4)}Z" stroke-width="1"/>`;
  const kreuz = `<path d="M${z(x - 3.6)} ${z(y - 3.4)}L${z(x + 3.6)} ${z(y + 3.4)}M${z(x + 3.6)} ${z(y - 3.4)}L${z(x - 3.6)} ${z(y + 3.4)}" stroke-width="1.7"/>`;
  return kreuz + (form === 'kreuz-kreis' || hohl ? `<circle cx="${z(x)}" cy="${z(y)}" r="5.6" stroke-width="1"/>` : '');
}

function hilfslinien(x, stufe) {
  let aus = '';
  for (let s = -2; s >= stufe; s -= 2) aus += linie(x - 7, s * H, x + 7, s * H);
  return aus;
}

function pause(x, stufe, wert) {
  const y = stufe * H;
  if (wert.name === 'halbe') return `<rect class="voll" x="${z(x - 5)}" y="${z(y - 4)}" width="10" height="4"/>`;
  if (wert.name === 'viertel') {
    return `<path class="voll" d="M${z(x - 2)} ${z(y - 11)}l5.2 7.2c-3 3-2.6 5 1.6 9.4c-4.6-1.8-6.4 1-2.6 5.6c-6.6-3.4-6.4-9-1-8.8l-4.4-5.6c3.2-3 3.4-5 1.2-7.8z"/>`;
  }
  let aus = '';
  for (let n = 0; n < wert.striche; n++) {
    const oben = y - 4 + n * 6;
    const kipp = n * -1.8;
    aus += `<circle class="voll" cx="${z(x - 3 + kipp)}" cy="${z(oben)}" r="1.9"/><path d="M${z(x - 3 + kipp)} ${z(oben + 1.4)}q4 1.6 7-2.4" stroke-width="1.2"/>`;
  }
  return aus + linie(x + 4, y - 5, x + 4 - 1.8 * wert.striche - 1, y + 2 + wert.striche * 5, 1.4);
}

// Eine Stimme eines Taktes. `ri` = -1: Hälse nach oben (Hände), +1: nach unten (Füße).
function stimmeSvg(stimme, ri, xVon, balkenY) {
  let aus = '';
  const halsX = (x) => x - ri * 4.3;
  for (const gruppe of stimme.gruppen) {
    const noten = gruppe.teile.filter((n) => !n.pause);
    for (const teil of gruppe.teile) {
      const x = xVon(teil.schritt);
      if (teil.pause) {
        aus += pause(teil.name === 'halbe' ? x + 6 : x, ri < 0 ? 2 : 9 + (teil.name === 'halbe' ? 1 : 0), teil);
        continue;
      }
      const stufen = teil.koepfe.map((k) => LAGE[k.instrument][0]);
      const fern = ri < 0 ? Math.max(...stufen) : Math.min(...stufen); // der vom Balken entfernteste Kopf
      aus += hilfslinien(x, Math.min(...stufen));
      for (const k of teil.koepfe) {
        const [stufe, form, zusatz] = LAGE[k.instrument];
        aus += kopf(x, stufe * H, form, teil.name === 'halbe');
        if (k.betonung === -1) {
          aus += `<path d="M${z(x - 6.6)} ${z(stufe * H - 5)}q-3.4 5 0 10M${z(x + 6.6)} ${z(stufe * H - 5)}q3.4 5 0 10" stroke-width="1.2"/>`;
        }
        if (zusatz === 'offen') aus += `<circle cx="${z(x)}" cy="${z(balkenY - 7)}" r="2.6" stroke-width="1.1"/>`;
        if (teil.punkt) aus += `<circle class="voll" cx="${z(x + 8.4)}" cy="${z((stufe % 2 === 0 ? stufe - 1 : stufe) * H)}" r="1.4"/>`;
      }
      aus += linie(halsX(x), fern * H, halsX(x), balkenY, 1.2);
      if (teil.koepfe.some((k) => k.betonung === 1)) {
        const y = balkenY + ri * (gruppe.triole ? 19 : 8);
        aus += `<path d="M${z(x - 4)} ${z(y - 3)}l8 3l-8 3" stroke-width="1.4"/>`;
      }
    }

    const amBalken = noten.filter((n) => n.striche > 0);
    if (amBalken.length === 1) {
      const x = halsX(xVon(amBalken[0].schritt));
      for (let n = 0; n < amBalken[0].striche; n++) {
        aus += `<path d="M${z(x)} ${z(balkenY - ri * n * 5)}q1 ${z(-ri * 6)} 6 ${z(-ri * 9)}q1.4 ${z(-ri * 3)} -0.6 ${z(-ri * 6)}" stroke-width="1.5"/>`;
      }
    }
    if (amBalken.length > 1) {
      const xs = amBalken.map((n) => halsX(xVon(n.schritt)));
      const balken = (a, b, ebene) => {
        const y = balkenY - ri * (ebene - 1) * 5;
        aus += `<path class="voll" d="M${z(a - 0.6)} ${z(y - 1.6)}H${z(b + 0.6)}V${z(y + 1.6)}H${z(a - 0.6)}Z"/>`;
      };
      balken(xs[0], xs.at(-1), 1);
      for (let ebene = 2; ebene <= 3; ebene++) {
        amBalken.forEach((n, i) => {
          if (n.striche < ebene) return;
          // Verbunden wird nur, was lückenlos aufeinander folgt; eine einzelne kurze
          // Note bekommt ein Stück Balken zu ihrem Nachbarn hin.
          const an = (a, b) => a && b && a.striche >= ebene && b.striche >= ebene && a.schritt + a.dauer === b.schritt;
          if (an(n, amBalken[i + 1])) balken(xs[i], xs[i + 1], ebene);
          else if (!an(amBalken[i - 1], n)) balken(i ? xs[i] - 5.5 : xs[i], i ? xs[i] : xs[i] + 5.5, ebene);
        });
      }
    }
    if (gruppe.triole) {
      const a = xVon(gruppe.ab) - 4;
      const b = xVon(gruppe.ab + gruppe.laenge - 1) + 4;
      const y = balkenY + ri * 8;
      aus += `<text x="${z((a + b) / 2)}" y="${z(y + 3.8)}" class="noten-triole">3</text>`;
      if (amBalken.length < 3) {
        aus += `<path d="M${z(a)} ${z(y - ri * 4)}V${z(y)}H${z((a + b) / 2 - 6)}M${z((a + b) / 2 + 6)} ${z(y)}H${z(b)}V${z(y - ri * 4)}" stroke-width="1"/>`;
      }
    }
  }
  return aus;
}

function systemLinien(breite) {
  return [0, 2, 4, 6, 8].map((s) => linie(0, s * H, breite, s * H, 0.8)).join('');
}

export function schlagzeugnotenHtml(notation) {
  const { ganze, takte, instrumente } = notation;
  const schritt = SCHRITTBREITE[ganze];
  const stufen = instrumente.map((i) => LAGE[i][0]);
  const oben = (Math.min(...stufen, 0) - 7) * H;
  const unten = (Math.max(...stufen, 7) + 6.5) * H;
  const yVon = oben - 26;
  const hoehe = unten + 26 - yVon;

  const bilder = takte.map((takt, nr) => {
    const vorher = takte[nr - 1];
    const taktart = !vorher || vorher.zaehler !== takt.zaehler || vorher.nenner !== takt.nenner;
    const rand = 11 + (nr === 0 ? 16 : 0) + (taktart ? 17 : 0);
    const xVon = (i) => rand + (i - takt.ab) * schritt;
    const breite = rand + takt.laenge * schritt + 2;
    let g = systemLinien(breite);
    if (nr === 0) g += linie(8, 2 * H, 8, 6 * H, 3) + linie(13, 2 * H, 13, 6 * H, 3);
    if (taktart) {
      const x = rand - 15;
      g += `<text x="${x}" y="${3.6 * H}" class="noten-takt">${takt.zaehler}</text><text x="${x}" y="${7.6 * H}" class="noten-takt">${takt.nenner}</text>`;
    }
    for (let i = takt.ab; i < takt.ab + takt.laenge; i++) {
      g += `<rect class="noten-lauf" data-schritt="${i}" x="${z(xVon(i) - schritt / 2)}" y="${z(yVon + 4)}" width="${schritt}" height="${z(hoehe - 8)}"/>`;
    }
    const spielt = [takt.oben, takt.unten].filter((s) => s && !s.leer);
    if (!spielt.length) g += `<rect class="voll" x="${z(xVon(takt.ab + takt.laenge / 2) - 6)}" y="${2 * H}" width="12" height="4"/>`;
    if (takt.oben && !takt.oben.leer) g += stimmeSvg(takt.oben, -1, xVon, oben);
    if (takt.unten && !takt.unten.leer) g += stimmeSvg(takt.unten, 1, xVon, unten);
    if (nr === takte.length - 1) g += linie(breite - 5.5, 0, breite - 5.5, 8 * H) + linie(breite - 1.5, 0, breite - 1.5, 8 * H, 3);
    else g += linie(breite - 0.6, 0, breite - 0.6, 8 * H);
    return `<svg viewBox="0 ${z(yVon)} ${z(breite)} ${z(hoehe)}" width="${z(breite)}" height="${z(hoehe)}" focusable="false">${g}</svg>`;
  }).join('');

  const betonungen = new Set(takte.flatMap((x) => [x.oben, x.unten]).filter(Boolean)
    .flatMap((s) => s.gruppen).flatMap((g) => g.teile).flatMap((n) => (n.koepfe || []).map((k) => k.betonung)));
  const zeichen = [...instrumente]
    .sort((a, b) => LAGE[a][0] - LAGE[b][0])
    .map((i) => [LAGE[i], t('demo_instr_' + i)]);
  const muster = ([stufe, form, zusatz], extra = '') => `<svg viewBox="0 -25 28 68" width="28" height="68" focusable="false" aria-hidden="true">${systemLinien(28)}${hilfslinien(14, stufe)}${kopf(14, stufe * H, form)}${zusatz === 'offen' ? `<circle cx="14" cy="${stufe * H - 11}" r="2.6" stroke-width="1.1"/>` : ''}${extra}</svg>`;
  const posten = zeichen.map(([lage, name]) => `<li>${muster(lage)}<span>${esc(name)}</span></li>`);
  if (betonungen.has(1)) posten.push(`<li>${muster([3, 'voll'], '<path d="M10 -9l8 3l-8 3" stroke-width="1.4"/>')}<span>${esc(t('noten_betont'))}</span></li>`);
  if (betonungen.has(-1)) posten.push(`<li>${muster([3, 'voll'], '<path d="M7.4 7q-3.4 5 0 10M20.6 7q3.4 5 0 10" stroke-width="1.2"/>')}<span>${esc(t('noten_geist'))}</span></li>`);

  return `
    <div class="schlagzeugnoten">
      <p class="schlagzeugnoten-titel">${esc(t('noten_schlagzeug_titel'))}</p>
      <div class="schlagzeugnoten-blatt" aria-hidden="true">${bilder}</div>
      <details class="schlagzeugnoten-legende">
        <summary>${esc(t('noten_legende_titel'))}</summary>
        <ul>${posten.join('')}</ul>
        <p class="leise">${esc(t('noten_legende_text'))}</p>
      </details>
    </div>`;
}
