# Messung zum Teile-Index

Wegwerf-Skripte zum Kapitel «Teile-Index» im Entwurf, keine App-Bausteine.

- `load.py` liest die 3D-Teile aus [codepawl/ldraw-bricks-glb](https://huggingface.co/datasets/codepawl/ldraw-bricks-glb) (`data/train-*.parquet` als `data/t.parquet`)
- `r.c` zeichnet ein Teil von oben: `gcc -O3 -shared -fPIC -o ix/r.so ix/r.c -lm`
- `m.py` baut den Index und die Testaufnahmen, `match.py` vergleicht über alle Teile
- `cov.py` zählt Häufigkeiten aus den CSV-Dateien von Rebrickable, im Ordner `rb/` starten; `metadata.jsonl` liegt daneben als `meta.jsonl`
- `m2.py` misst nur die 500 häufigsten Formen, gewichtet nach Häufigkeit

Die Skripte liegen dafür in einem Ordner `ix/`, Daten in `data/`. Nötig sind numpy, scipy und pyarrow. Die Testaufnahmen sind gerendert, die Werte also eine Obergrenze.
