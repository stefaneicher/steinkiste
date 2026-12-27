# Steinkiste

Klemmbausteine auf dem Boden ausbreiten, fotografieren oder filmen, und die App weiss, was da ist. Danach sagst du, was du bauen willst, und bekommst einen Bauplan aus genau diesen Steinen.

**[Zum Konzept](https://stefaneicher.github.io/steinkiste/konzept/):** was die App macht, wie die Erkennung funktioniert, wie gut sie heute ist und was als Nächstes kommt.

**[Zur Architektur](https://stefaneicher.github.io/steinkiste/architektur/):** Schichten, Ablauf vom Foto zur Kiste, die vier Netze, Training und Auslieferung.

Die Seiten liegen in `web/konzept/` und `web/architektur/`. Dieses README beschreibt nur, wie man die App startet, benutzt und baut.

Web-App und Android-App benutzen denselben Kern. Erkannt und geplant wird auf dem Gerät, Fotos verlassen es nie.

## Ausprobieren

**Im Browser, lokal:** `npm start`, dann http://localhost:8080 öffnen. Es braucht nur Node 22, keine Installation.

**Android:** Die APK-Datei der neusten [Version](https://github.com/stefaneicher/steinkiste/releases) laden und installieren. Zwischenstände liegen unter *Actions* beim neusten grünen Lauf «Bauen» als `steinkiste-android`.

**Im Netz:** https://stefaneicher.github.io/steinkiste/ öffnen und auf dem Handy zum Startbildschirm hinzufügen. Danach funktioniert die App auch ohne Netz. Jeder Stand auf `main`, der die Prüfungen besteht, wird dort automatisch veröffentlicht.

## So erfasst man gut

1. Teile auslegen, ohne dass sie sich berühren. Zusammengesteckte Teile trennen.
2. Ein weisses A4-Blatt dazulegen. Daraus liest die App die echte Grösse und die Farbe des Lichts. Bei Fotos geht es auch ohne Blatt, dann schätzt sie beides aus den Teilen.
3. Aus etwa einem Meter Höhe fotografieren, oder langsam darüber filmen. Das Blatt soll im Video mindestens eine Sekunde ganz zu sehen sein, wann ist egal. Alles, was von dort aus ohne schnellen Schwenk erreichbar ist, wird vermessen. Liegen Teile in einem anderen Zimmer oder in einer Kiste weiter weg, leg das Blatt dazu und film sie einzeln.
4. Unsichere Teile zeigt die App zuerst. Ein Tipp bestätigt oder ändert sie.

## Live mit der Kamera

«Live zählen» rahmt Teile direkt im Kamerabild ein und zählt mit. Fang beim A4-Blatt an und schwenk langsam über den Boden. In der Kiste und in jedem Bauschritt kannst du ein bestimmtes Teil auf dem Boden suchen lassen. Es leuchtet dann im Bild auf.

## Wie gut das klappt

Auf künstlichen Testfotos findet die App 92 % der Teile, und bei 80 % davon stimmt der erste Vorschlag für die Form. Auf echten Aufnahmen findet sie einzeln liegende Teile fast immer, die Form stimmt aber nur bei rund zwei Dritteln auf Anhieb. Alle Messwerte und Grenzen stehen im [Konzept](https://stefaneicher.github.io/steinkiste/konzept/#echt).

## Aufbau

| Ordner | Inhalt |
|---|---|
| `web/kern/` | Der gemeinsame Kern, reines JavaScript ohne Oberfläche: Katalog, Bestand, Bildrechnung, Videoverfolgung, Erkennung, Bauplaner, Modelle, Wunschtext |
| `web/app/` | Oberfläche und Hintergrundarbeiter |
| `web/daten/` | Katalog mit 1000 Teileformen und 48 Farben |
| `web/netze/` | Die vier trainierten Netze: Finder (wo liegt ein Teil?), Rahmennetz (wo genau?), Namensnetz (welches?) und Massnetz (wie gross, wenn kein Blatt da ist?) |
| `android/` | Hülle für Android: Kamera, Spracheingabe, Speichern |
| `web/konzept/` | Das Konzept als Webseite, mit allen Messwerten |
| `web/architektur/` | Die Beschreibung der Architektur als Webseite |
| `web/genau/` | Die [Seite zur Genauigkeit](https://stefaneicher.github.io/steinkiste/genau/): alle 1000 Teile mit Trefferquote, Prüfbildern, 3D-Ansicht und Testvideo |
| `training/` | Alles, um die Netze neu zu trainieren. In `messung/` liegen die Skripte zu den Zahlen im Konzept, in `genau/` die zur Seite über die Genauigkeit |
| `test/` | Prüfungen, `npm test` |

Der **Bauplaner** füllt eine Form Lage um Lage mit Steinen aus dem Bestand, prüft, ob alles zusammenhält und steht, und bessert schwache Stellen nach. Es gibt 18 Vorlagen in stufenloser Grösse.

**Freie Entwürfe** für alles andere macht auf Wunsch Claude. Dazu trägt man in der App einen eigenen API-Schlüssel ein. Er bleibt auf dem Gerät. Verschickt werden nur der Wunschtext und eine Zusammenfassung der Steine.

## Netze neu trainieren

Gelernt wird nur an künstlichen Bildern: echte Teileformen, zufällig hingelegt, mit Licht, Schatten und Kamerafehlern gezeichnet. Dazu kommen Dinge, die keine Steine sind, etwa Stoff, Papier und Schnüre (`stoer.py`). In einem Arbeitsordner mit `rb/` (CSV-Dateien von Rebrickable) und `ld/` (LDraw-Bibliothek):

```sh
cc -O3 -march=native -shared -fPIC -o training/sz.so training/sz.c -lm
python training/klassen.py            # Katalog und 3D-Formen
python training/mkdata.py s 2500      # Szenen für Finder und Rahmennetz, je Prozess, vier Prozesse
python training/mkdata.py c 90000     # Ausschnitte für das Namensnetz, ebenso
python training/finder.py 4500 - 0.0015  # Schritte, Startgewichte oder -, Lernrate
python training/namen.py 20000 0.001     # Schritte, Lernrate; danach optional Startgewichte
python training/rahmen.py 6000 0.0012 namen.pt  # startet mit den Gewichten des Namensnetzes, schreibt rahmen_neu.pt
python training/massstab.py 14 0.0015  # Minuten, Lernrate; startet mit den Gewichten des Namensgebers
python training/ausgabe.py web/netze finder rahmen namen mass  # liest finder.pt, rahmen.pt, namen.pt, mass.pt
```

## Lizenz

Alle Rechte vorbehalten, siehe [LICENSE](LICENSE). Der Quelltext ist einsehbar, darf aber ohne Erlaubnis nicht kopiert oder weiterverwendet werden. Für Bestandteile von Dritten gelten deren Lizenzen, siehe [FREMDLIZENZEN.md](FREMDLIZENZEN.md).

Steinkiste ist ein privates Projekt und gehört nicht zur LEGO Gruppe. LEGO® ist eine Marke der LEGO Gruppe.
