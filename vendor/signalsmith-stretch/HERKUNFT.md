# vendor/signalsmith-stretch

Ändert Tempo und Tonhöhe einer Aufnahme unabhängig voneinander (Werkzeug
`#/werkzeug/zeitlupe`).

- **Quelle:** https://signalsmith-audio.co.uk/code/stretch.git (Spiegel:
  https://github.com/Signalsmith-Audio/signalsmith-stretch), npm-Paket
  `signalsmith-stretch`
- **Version:** 1.3.2
- **Datei:** `signalsmith-stretch.js` ist unverändert `SignalsmithStretch.mjs` aus dem
  npm-Paket (SHA-256 `97530b11d5bc01015af4cde40d6aa55ff10c40aa1294ca4c8c5762027d517a46`),
  nur mit der Endung `.js`, die jeder Server als JavaScript ausliefert. Dieselbe Datei
  liegt im Quell-Repo unter `web/release/`.
- **Lizenz:** MIT (© 2022 Geraint Luff / Signalsmith Audio Ltd.), `LICENSE` ist die
  `LICENSE.txt` aus dem Quell-Repo.

Eine Datei, WASM eingebettet, keine Netzzugriffe: Das AudioWorklet baut sie aus ihrem
eigenen Quelltext (Blob-URL). Geladen wird sie per `import()` erst mit der ersten
Aufnahme, steht aber in der `SHELL` von `sw.js`, damit es offline geht.

**Aktualisieren:** Datei aus dem npm-Paket kopieren, Version und Prüfsumme oben
nachziehen, `node scripts/pruefe_zeitlupe.mjs` laufen lassen (misst Tonhöhe, Tempo und
Schleife mit dem echten WASM), `CACHE` in `sw.js` erhöhen.
