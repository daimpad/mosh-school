# vendor/fretzee

Zeichnet das Griffbrett als SVG (Werkzeug `#/werkzeug/griffbrett`).

- **Quelle:** https://github.com/sebastienferry/fretzee, npm-Paket `fretzee`
- **Version:** 0.3.6
- **Datei:** `fretzee.js` ist unverändert `dist/index.esm.js` aus dem npm-Paket
  (SHA-256 `808dcf44ee641e86df91c8e53782a2cf5d2ff3071f9463f08ba28f4fca50d9c2`).
- **Lizenz:** MIT, laut `package.json` und README des Projekts („MIT License
  © Sébastien Ferry“). Eine eigene Lizenzdatei liegt weder im Repo noch im Paket
  (Stand Dezember 2026); `LICENSE` hier ist der MIT-Standardtext mit dieser
  Urheberangabe.

Keine Abhängigkeiten, keine Netzzugriffe. Die Bibliothek setzt feste Farben als
SVG-Attribute; das Thema der App legt sich per CSS darüber (Klassen `.fretzee-*`
in `css/app.css`). Geladen wird sie erst beim Öffnen des Werkzeugs per
`import()`, steht aber in der `SHELL` von `sw.js`, damit es offline geht.

**Aktualisieren:** Datei aus dem npm-Paket kopieren, Version und Prüfsumme oben
nachziehen, die Klassennamen gegen `css/app.css` und
`js/ansichten/werkzeug-griffbrett.js` prüfen, `CACHE` in `sw.js` erhöhen.
