# Messungen zum Konzept

Skripte zu den Zahlen im Konzept (`web/konzept/`), keine App-Bausteine.

## Set finden

`setsuche.py` prüft, wie viele erkannte Steine es braucht, um ein Set zu finden: `python3 training/messung/setsuche.py web/daten/sets`. Nötig sind numpy, scipy und die Setlisten aus `training/sets.py`. Dauert etwa eine Minute.

## Teile-Index

- `load.py` liest die 3D-Teile aus [codepawl/ldraw-bricks-glb](https://huggingface.co/datasets/codepawl/ldraw-bricks-glb) (`data/train-*.parquet` als `data/t.parquet`)
- `r.c` zeichnet ein Teil von oben: `gcc -O3 -shared -fPIC -o ix/r.so ix/r.c -lm`
- `m.py` baut den Index und die Testaufnahmen, `match.py` vergleicht über alle Teile
- `cov.py` zählt Häufigkeiten aus den CSV-Dateien von Rebrickable, im Ordner `rb/` starten; `metadata.jsonl` liegt daneben als `meta.jsonl`
- `m2.py` misst nur die 500 häufigsten Formen, gewichtet nach Häufigkeit

Die Skripte liegen dafür in einem Ordner `ix/`, Daten in `data/`. Nötig sind numpy, scipy und pyarrow. Die Testaufnahmen sind gerendert, die Werte also eine Obergrenze.
