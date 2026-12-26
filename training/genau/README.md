# Messungen zur Seite `web/genau/`

Die Skripte laufen in einem Arbeitsordner mit den erzeugten Zwischendaten (`data/`, siehe `training/klassen.py`), nicht im Repo.

| Skript | Was es macht |
| --- | --- |
| `pruefbilder.py` | Rund 40 neue Prüfbilder je Teil, mit Seeds, die das Training nicht benutzt |
| `umstand.py` | Prüfbilder mit gemerktem Licht, Winkel, Abstand und Schärfe |
| `blickwinkel.py` | Dieselben Teile aus acht Blickwinkeln |
| `antworten.py`, `deute.mjs`, `lesen.py` | Antworten der ausgelieferten Netze, gedeutet mit dem Code der App |
| `fotos.mjs` | Die acht Testfotos durch die App, mit Lösung |
| `film.py`, `film_live.mjs`, `film_seite.py` | Künstliches Video, Live-Betrieb der App darüber, Ausgabe für die Seite |
| `formen3d.py` | 3D-Formen für die Ansicht im Browser |
| `auswerten.py`, `bilder.py`, `seite.py` | Zahlen, Bilder und Texte der Seite |
