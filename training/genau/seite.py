# Texte und Zahlen zu web/genau/daten.json zusammensetzen: seite.py (nach auswerten.py und film_seite.py)
WEB=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../web/')
import json
Z=WEB+'genau';z=json.load(open('zahlen.json'));F=json.load(open('filme.json'))
p=lambda v:f'{100*v:.0f} %';g=z['ges'];k1,k8=(k['p'] for k in z['kurven']);e1,e8=k1[-1][1],k8[-1][1]
for k in z['kurven']:k['p']=[q for q in k['p'] if q[0]>=.05]
t=dict(weg=[f'Davon ist die App noch weit weg. Bei einem einzelnen Bild stimmen Form und Farbe heute bei {p(g["beide"])} der Teile. Das richtige Teil ist aber in {p(g["fuenf"])} der Fälle unter ihren ersten fünf Vorschlägen.',
 f'Mehr Blickwinkel helfen deutlich: Sieht sie dasselbe Teil aus acht Winkeln, stimmt beides bei {p(e8)} statt {p(e1)}. Bis 99 % reicht auch das nicht.',
 'Darum gibt es zwei Ziele. Was sie ohne Frage einträgt, soll zu 99 % stimmen. Und sie soll immer seltener fragen müssen.'],
 schritte=[['Farben besser lernen.','Das ist die grösste Lücke. Hellgrau, Silber und helle Pastelltöne verwechselt sie oft, seltene Farben wie Hellaqua trifft sie fast nie.'],
 ['Ähnliche Teile gezielt üben.','Sogar der bekannte Stein 2×4 ist schwach: Die Form stimmt nur bei 18 von 40 Bildern. Meist hält sie ihn für eine Platte 2×4 oder einen Stein 1×4. Solche Paare kommen häufiger ins Training.'],
 ['Fehlende Situationen ergänzen.','Noch nicht dabei sind echte Spiegelungen, mehrere Lampen, Teppich, Staub und Kratzer.'],
 ['Im Video mehr finden.','Beim Filmen sieht die App jedes Teil mehrmals und fasst die Antworten zusammen. Heute übersieht sie dabei aber noch vier von zehn Teilen.'],
 ['Echte Bilder dazunehmen.','Bisher hat sie nur an künstlichen Bildern gelernt. Jede bestätigte Antwort aus echten Fotos wäre bestes Lernmaterial.'],
 ['Ehrlicher zweifeln.','Heute stimmen Form und Farbe nur bei 84 % der Teile, bei denen sie sich sicher fühlt. Sie muss früher nachfragen.']],
 messung=[f'Für jedes Teil hat der Computer rund 40 neue Bilder gezeichnet, zusammen {g["n"]//1000}’{g["n"]%1000:03d}. Das Training hat sie nicht gesehen. Lage, Farbe, Boden, Licht und Kamera sind zufällig.',
 'Die Prüfbilder sind strenger als die Testfotos im Konzept, weil seltene Farben hier viel häufiger vorkommen. Darum sind die Werte tiefer.',
 'Bei 40 Bildern pro Teil bleibt Zufall drin. Zeigt ein Teil 80 %, liegt der wahre Wert etwa zwischen 65 und 90 %. Auch 40 von 40 beweisen noch keine 99 %.',
 'Gemessen ist hier nur das Benennen. Ob die App ein Teil überhaupt findet, zeigen die Testfotos und das Video.',
 'Echte Aufnahmen gibt es erst von einem Boden. Auf dem Foto stimmte die Form bei 15 von 20 Teilen, im Video bei 12 von 20. Das sind zu wenige Teile für eine sichere Aussage.',
 'Die Prüfbilder bei jedem Teil sind zufällig gewählt, nicht die schönsten.'],
 fremd=['Minifiguren, also Köpfe, Körper und Beine. Einen Teil des Zubehörs kennt sie.','Duplo','Drucke und Aufkleber. Ein bedruckter Stein zählt als gewöhnlicher Stein.','Seltene Formen. Die 1000 häufigsten machen 98 % aller Steine aus.','Vier Teile aus der Liste sind zu gross oder zu lang für das Training: die Platte 16×16, zwei Schläuche und die Seilbahn-Leine.','Zusammengebaute Modelle. Sie erkennt nur einzelne Teile.'],
 film=F['text'])
json.dump(dict(stand='26. Dezember 2026',gesamt=dict(form=g['form'],fuenf=g['fuenf'],farbe=g['farbe'],beide=g['beide'],n=g['n']),kurven=z['kurven'],umstand=z['umstand'],farben=z['farben'],teile=z['teile'],fotos=[401,402,404,405,406,407,408,409],text=t),open(Z+'/daten.json','w'),ensure_ascii=False,separators=(',',':'))
