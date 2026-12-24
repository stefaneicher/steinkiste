"""data/klassen.json -> web/daten/katalog.json (kleiner Teilekatalog der App)."""
import json,sys
K=json.load(open(sys.argv[1]));o=[]
for k in K['klassen']:
    o.append({'id':k['id'],'name':k['name'],'kat':k['kat'],'n':k['n'],'formen':k['formen'],'farben':[c for c,_ in k['farben'][:40]],'masse':[round(x,1) for x in k['masse']]})
json.dump({'quelle':'Teileliste und Farben: Rebrickable.com. Masse: LDraw.org-Teile, CC BY 4.0.','klassen':o,'farben':K['farben']},open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
