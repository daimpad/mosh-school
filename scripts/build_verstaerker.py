#!/usr/bin/env python3
"""Bereitet die Verstärker-Aufnahmen für den Verstärker-Simulator auf.

Eingabe ist ein Klon von https://github.com/guitarlum/VoLum (MIT), Ausgabe sind die
Dateien in assets/verstaerker/. Die Gewichte werden auf sechs geltende Ziffern gerundet
(halbe Größe, der Unterschied liegt unter -90 dB), sonst bleibt alles, wie es ist. Endung
.json statt .nam, damit die Server die Dateien komprimiert ausliefern.

    git clone https://github.com/guitarlum/VoLum <ordner>
    python3 -I scripts/build_verstaerker.py <ordner>

Läuft nicht in der CI: Der Rohbestand ist nicht eingecheckt. Dort prüft validate.py, dass
jede Datei aus data/verstaerker.json da ist und zur Herkunftsliste passt.
"""
import json
import os
import sys

ZIEL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'verstaerker')
QUELLEN = {
    'modern': 'rigs/Diezel Herbert Mk1/AMP-Herb-3.nam',
    'bissig': 'rigs/Lichtlaerm Prometheus/AMP-Prom-3.nam',
    'dunkel': 'rigs/Soldano SLO100/AMP-SLO1-3.nam',
    'crunch': 'rigs/Marshall 2204 1982/AMP-2204-4.nam',
    'clean': 'rigs/Sebago Texas Flood/AMP-Sbgo-1.nam',
}


def runde(x):
    if isinstance(x, float):
        return float('%.6g' % x)
    if isinstance(x, list):
        return [runde(y) for y in x]
    if isinstance(x, dict):
        return {k: runde(v) for k, v in x.items()}
    return x


if len(sys.argv) != 2:
    sys.exit(__doc__)
os.makedirs(ZIEL, exist_ok=True)
for name, quelle in QUELLEN.items():
    with open(os.path.join(sys.argv[1], quelle), encoding='utf-8') as f:
        modell = json.load(f)
    pfad = os.path.join(ZIEL, name + '.json')
    with open(pfad, 'w', encoding='utf-8') as f:
        json.dump(runde(modell), f, separators=(',', ':'))
    print(f'{pfad}: {os.path.getsize(pfad) // 1024} KB, {modell["architecture"]}, {modell.get("sample_rate")} Hz')
