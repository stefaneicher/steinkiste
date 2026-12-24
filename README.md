# Steinkiste

Klemmbausteine auf dem Boden ausbreiten, fotografieren oder filmen, und die App weiss, was da ist. Danach sagst du, was du bauen willst, und bekommst einen Bauplan aus genau diesen Steinen.

Web-App und Android-App benutzen denselben Kern. Erkannt und geplant wird auf dem Gerät, Fotos verlassen es nie.

## Ausprobieren

**Im Browser, lokal:** `npm start`, dann http://localhost:8080 öffnen. Es braucht nur Node 22, keine Installation.

**Android:** Auf GitHub unter *Actions* den neusten grünen Lauf «Bauen» öffnen und unten `steinkiste-android` laden. Darin liegt `app-debug.apk`.

**Im Netz:** Einmalig unter *Settings → Pages → Source* «GitHub Actions» wählen. Ab dem nächsten Lauf steht die Web-App unter https://stefaneicher.github.io/steinkiste/ und lässt sich auf dem Handy zum Startbildschirm hinzufügen. Sie funktioniert danach auch ohne Netz.

## So erfasst man gut

1. Teile auslegen, ohne dass sie sich berühren. Zusammengesteckte Teile trennen.
2. Ein weisses A4-Blatt dazulegen. Daraus liest die App die echte Grösse und die Farbe des Lichts.
3. Aus etwa einem Meter Höhe fotografieren, oder langsam darüber filmen und beim Blatt anfangen.
4. Unsichere Teile zeigt die App zuerst. Ein Tipp bestätigt oder ändert sie.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `web/kern/` | Der gemeinsame Kern, reines JavaScript ohne Oberfläche: Katalog, Bestand, Bildrechnung, Videoverfolgung, Erkennung, Bauplaner, Modelle, Wunschtext |
| `web/app/` | Oberfläche und Hintergrundarbeiter |
| `web/daten/` | Katalog mit 1000 Teileformen und 48 Farben |
| `web/netze/` | Die zwei trainierten Netze: Finder (wo liegt ein Teil?) und Namensgeber (welches?) |
| `android/` | Hülle für Android: Kamera, Spracheingabe, Speichern |
| `training/` | Alles, um die Netze neu zu trainieren |
| `test/` | Prüfungen, `npm test` |

Der **Bauplaner** füllt eine Form Lage um Lage mit Steinen aus dem Bestand, prüft, ob alles zusammenhält und steht, und bessert schwache Stellen nach. Es gibt 18 Vorlagen in stufenloser Grösse.

**Freie Entwürfe** für alles andere macht auf Wunsch Claude. Dazu trägt man in der App einen eigenen API-Schlüssel ein. Er bleibt auf dem Gerät. Verschickt werden nur der Wunschtext und eine Zusammenfassung der Steine.

## Netze neu trainieren

Gelernt wird nur an künstlichen Bildern: echte Teileformen, zufällig hingelegt, mit Licht, Schatten und Kamerafehlern gezeichnet. In einem Arbeitsordner mit `rb/` (CSV-Dateien von Rebrickable) und `ld/` (LDraw-Bibliothek):

```sh
cc -O3 -march=native -shared -fPIC -o training/sz.so training/sz.c -lm
python training/klassen.py            # Katalog und 3D-Formen
python training/mkdata.py s 2500      # Szenen für den Finder
python training/mkdata.py c 90000     # Ausschnitte für den Namensgeber
python training/finder.py 4 4
python training/namen.py 8 0.002
python training/ausgabe.py web/netze finder namen
```

## Quellen

Teileformen: [LDraw.org](https://www.ldraw.org), CC BY 4.0. Teile-, Farb- und Setdaten: [Rebrickable](https://rebrickable.com). Bodenbilder fürs Training: ambientCG, CC0. Startgewichte: timm, Apache 2.0. Laufzeit: ONNX Runtime Web, MIT. Schrift: Rubik, OFL. Freie Entwürfe: Anthropic SDK, MIT.

Steinkiste ist ein privates Projekt und gehört nicht zur LEGO Gruppe. LEGO® ist eine Marke der LEGO Gruppe.
