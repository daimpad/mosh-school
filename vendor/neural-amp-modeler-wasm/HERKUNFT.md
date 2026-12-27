# vendor/neural-amp-modeler-wasm

Rechnet neuronale Verstärker-Aufnahmen im AudioWorklet (Werkzeug
`#/werkzeug/verstaerker`).

- **Quelle:** npm-Paket `neural-amp-modeler-wasm`,
  https://github.com/tone-3000/neural-amp-modeler-wasm
- **Version:** 4.1.0 (SHA-256 des npm-Archivs
  `2582ef2f89f372a5c36d5ce2c5e241be25a8320b68f416837e7482066009fae9`)
- **Dateien**, unverändert aus `dist/`:
  - `index.js` `ac7a79793103875e37209a424b2f6c1a09d18adf71dd1f4ae59a27daed74f294`
  - `nam-worklet.js` `fb1eb6be2f71a463431755a2edf9fe45b4a2440d6c071404cfdeab73c69e3e6c`
  - `nam-engine.wasm` `1b287eda16341998b39c17c060080c7d4c4a9cbdcbbab5c767b61581e5e626d1`
- **Lizenz:** MIT (© 2026 TONE3000), `LICENSE`.

`nam-engine.wasm` enthält außerdem, Lizenztexte in `LICENSES-WASM.txt`:

- NeuralAmpModelerCore, MIT, https://github.com/sdatkinson/NeuralAmpModelerCore
- nam-a2-engine, MIT, https://github.com/tone-3000/nam-a2-engine
- nlohmann/json, MIT, https://github.com/nlohmann/json
- Eigen, MPL 2.0, Quelltext: https://gitlab.com/libeigen/eigen

Die drei Dateien müssen nebeneinander liegen: `index.js` findet die anderen über
`import.meta.url`. Sie laden nichts von außen nach, brauchen keine besonderen
Server-Kopfzeilen und kein SharedArrayBuffer.

Sie stehen **nicht** in der `SHELL` von `sw.js` (500 KB bei jedem Release), sondern
kommen beim ersten Öffnen des Werkzeugs in den Cache.

**Aktualisieren:** Dateien aus dem npm-Paket kopieren, Version und Prüfsummen oben
nachziehen, das Werkzeug mit allen Verstärkern anhören, `CACHE` in `sw.js` erhöhen.
