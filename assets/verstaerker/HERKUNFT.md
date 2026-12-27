# Verstärker-Aufnahmen

Neuronale Aufnahmen („Captures“) echter Verstärker für `#/werkzeug/verstaerker`,
Format Neural Amp Modeler (A2, 48 kHz). Aufgenommen ohne Box, die kommt aus
`js/audio/box.js` dazu.

- **Quelle:** https://github.com/guitarlum/VoLum, Stand
  `fa43547c1726e33c1c4383dc74acacc9415c111e`. Aufnahmen dort laut README „by Lum“.
- **Lizenz:** MIT, `LICENSE` in diesem Ordner. Sie gilt dort für das ganze Repo; die
  Modelldateien selbst tragen keinen eigenen Vermerk.
- **Geändert:** Gewichte auf sechs geltende Ziffern gerundet, Endung `.json` statt
  `.nam` (`scripts/build_verstaerker.py`).

| Datei | Verstärker | Quelldatei unter `rigs/` | SHA-256 der Quelldatei |
| --- | --- | --- | --- |
| `modern.json` | Diezel Herbert Mk1 | `Diezel Herbert Mk1/AMP-Herb-3.nam` | `77eefcedf98e1985de5332d66494b45207b2ec494167776b8ffeff78f01d020f` |
| `bissig.json` | Lichtlaerm Prometheus | `Lichtlaerm Prometheus/AMP-Prom-3.nam` | `41da6e6440a391da9b34fd060bd0e93eff38d6da58c5f18d6177fa5a254e7c02` |
| `dunkel.json` | Soldano SLO100 | `Soldano SLO100/AMP-SLO1-3.nam` | `8d3750869a929356620d252240cdc59360d98e74623ef4f57e99c4add0e89f09` |
| `crunch.json` | Marshall 2204 (1982) | `Marshall 2204 1982/AMP-2204-4.nam` | `5e7a83118acdaa216a72f2e6caeab11f3d832c867baf73e648f073049dd5ed66` |
| `clean.json` | Sebago Texas Flood | `Sebago Texas Flood/AMP-Sbgo-1.nam` | `b39c9dcccf49b7154b3911ab4aa3c00e5771cf1c8619f2d3739695a4a2df7297` |

Die Markennamen gehören ihren Inhabern und stehen hier nur als Herkunftsangabe. Die App
nennt sie nicht.

**Nicht verwenden:** Downloads von tone3000.com (die Nutzungsbedingungen verbieten das
Weitergeben) und die Sammlung pelennor2170/NAM_models (GPL v3).
