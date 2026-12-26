# Film kodieren und Antworten mit Loesung verknuepfen: filmbau.py <ordner> <fps>
WEB=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../../web/')
import json,sys,subprocess,numpy as np,cv2,imageio_ffmpeg
o,fps=sys.argv[1],int(sys.argv[2]);Z=WEB+'genau';F=json.load(open(o+'/live.json'));T=json.load(open(o+'/wahr.json'));ff=imageio_ffmpeg.get_ffmpeg_exe()
ein=[ff,'-y','-loglevel','error','-framerate',str(fps),'-i',o+'/%03d.jpg'];subprocess.run(ein+['-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',Z+'/film.mp4'],check=True);subprocess.run(ein+['-c:v','libvpx-vp9','-crf','38','-b:v','0','-row-mt','1','-cpu-used','3',Z+'/film.webm'],check=True)
cv2.imwrite(Z+'/film.webp',cv2.imread(o+'/000.jpg'),[cv2.IMWRITE_WEBP_QUALITY,70])
E=F[-1]['l'];di=lambda l:sum(min((np.hypot(p['x']-l(t)[0],p['y']-l(t)[1]) for p in E),default=99)<10 for t in T);l0,l1=(lambda t:(t['x'],t['y'])),(lambda t:(210-t['x'],297-t['y']));la=l1 if di(l1)>di(l0) else l0
li=[];wo={};B=[]
for f in F:
    a=[]
    for p in f['l']:
        d=[np.hypot(p['x']-la(t)[0],p['y']-la(t)[1]) for t in T];j=int(np.argmin(d));t=T[j] if d[j]<12 else None;k=2 if t is None else 2-int(p['form']==t['form'])-int(p['farbe']==t['farbe']);a.append([round(p['x'],1),round(p['y'],1),round(p['w'],1),round(p['h'],1),p['form'],p['farbe'],k])
    s=json.dumps(a)
    if s not in wo:wo[s]=len(li);li.append(a)
    H=None
    if f['H']:H=np.linalg.inv(np.array(f['H']).reshape(3,3));H=[float(f'{v:.6g}') for v in (H/H[2,2]).ravel()]
    B.append([H,wo[s]])
json.dump(dict(fps=fps,bilder=B,listen=li),open(Z+'/film.json','w'),separators=(',',':'));e=li[-1];print(len(T),'Teile im Film, am Ende',len(e),[sum(x[6]==k for x in e) for k in(0,1,2)])
