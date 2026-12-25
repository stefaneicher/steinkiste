/** Live: Kamerabild mit Markierungen direkt auf den Teilen. Zum Zählen oder um bestimmte Teile zu suchen. */
import { el, Z, rechne, melde, teilbild } from './hilf.js';
import { umkehr, abb, mal } from '../kern/bild.js';
const KLEIN = 640; let an = null;

async function kamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Die Live-Kamera geht hier nicht. Nimm stattdessen ein Foto oder Video auf.');
  try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch (e) { throw new Error(/NotAllowed|Security/.test(e.name) ? 'Die App darf die Kamera nicht benutzen. Erlaube es in den Einstellungen, oder nimm ein Foto auf.' : /NotFound|Overconstrained/.test(e.name) ? 'Ich finde keine Kamera.' : 'Die Kamera startet nicht. Benutzt sie gerade eine andere App?'); }
}
/** gesucht: [{form, farbe, n}] zum Suchen, sonst wird gezählt. fertig(ergebnis) bekommt die Zählung. */
export async function live({ gesucht = null, titel = '', fertig = null } = {}) {
  if (an) return; const L = (an = { aus: false, H: null, teile: [], gewaehlt: null, laedt: true, naechstes: 0 });
  const video = el('video', { playsinline: true, muted: true, autoplay: true }), c = el('canvas', { 'aria-hidden': 'true' }), text = el('p', { role: 'status' }, 'Kamera startet'), unten = el('div', { class: 'l-unten' }), kopf = el('div', { class: 'l-kopf' }, text, el('button', { onclick: () => zurueck() }, 'Schliessen')), buehne = el('div', { id: 'live', role: 'dialog', 'aria-modal': 'true', 'aria-label': gesucht ? 'Teile suchen' : 'Live zählen' }, video, c, kopf, unten); video.muted = true;
  const schirm = document.createElement('canvas'), vorher = document.activeElement; document.body.append(buehne); document.body.style.overflow = 'hidden'; kopf.querySelector('button').focus(); history.pushState({ live: 1 }, '');
  const zurueck = () => { if (history.state?.live) history.back(); else ende(); }, taste = (e) => { if (e.key === 'Escape') zurueck(); }, versteckt = () => { if (document.hidden) zurueck(); };
  const ende = (zaehlen = false) => { if (L.aus) return; L.aus = true; an = null; L.strom?.getTracks().forEach((t) => t.stop()); L.wach?.release?.().catch(() => {}); removeEventListener('popstate', beiZurueck); removeEventListener('keydown', taste); document.removeEventListener('visibilitychange', versteckt); buehne.remove(); document.body.style.overflow = ''; vorher?.focus?.(); if (!zaehlen) rechne('liveende', { zaehlen: false }).catch(() => {}); };
  const beiZurueck = () => ende(); addEventListener('popstate', beiZurueck); addEventListener('keydown', taste); document.addEventListener('visibilitychange', versteckt);
  const hinweis = (t) => { if (text.textContent !== t) text.textContent = t; };
  const leiste = () => {
    const T = L.teile;
    if (gesucht) unten.replaceChildren(el('div', { class: 'l-reihe' }, gesucht.map((g, i) => { const n = T.filter((t) => t.treffer?.i === i && t.treffer.sicher).length, v = T.filter((t) => t.treffer?.i === i && !t.treffer.sicher).length; return el('div', { class: 'l-teil' + (n >= g.n ? ' da' : '') }, teilbild(g.form, g.farbe ?? 0), el('span', {}, el('b', {}, `${n} von ${g.n}`), v ? el('small', {}, `${v} vielleicht`) : null)); })));
    else {
      const n = T.filter((t) => !t.gruppe).length, u = T.filter((t) => !t.gruppe && !t.sicher).length, w = T.find((t) => t.nr === L.gewaehlt);
      unten.replaceChildren(w ? el('div', { class: 'l-teil' }, teilbild(w.form, w.farbe), el('span', {}, el('b', {}, w.gruppe ? 'Zusammengesteckt' : Z.kat.form(w.form).name), el('small', {}, w.gruppe ? 'Bitte trennen, sonst zählt es nicht.' : Z.kat.farbe(w.farbe).name + (w.sicher ? '' : ', noch unsicher')))) : '', el('div', { class: 'l-zahl' }, el('span', {}, el('b', {}, n === 1 ? '1 Teil' : n + ' Teile'), u ? el('small', {}, `${u} noch unsicher`) : null), el('button', { class: 'haupt', disabled: !n, onclick: async () => {
        L.halt = true; hinweis('Einen Moment'); try { await L.arbeit; const r = await rechne('liveende', { zaehlen: true }); ende(true); if (history.state?.live) history.back(); fertig?.(r); } catch (e) { melde(e.message); zurueck(); }
      } }, 'Übernehmen')));
    }
  };
  /** Bild → Bildschirm: das Video füllt die Fläche, Ränder sind abgeschnitten. */
  const lage = () => { const W = c.clientWidth, H = c.clientHeight, f = Math.max(W / video.videoWidth, H / video.videoHeight); return { W, H, f: (f * video.videoWidth) / L.kw, dx: (W - video.videoWidth * f) / 2, dy: (H - video.videoHeight * f) / 2 }; };
  const male = () => {
    const d = Math.min(devicePixelRatio || 1, 2), q = lage(); if (c.width !== Math.round(q.W * d) || c.height !== Math.round(q.H * d)) { c.width = Math.round(q.W * d); c.height = Math.round(q.H * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, q.W, q.H); L.felder = []; if (!L.H) return; g.drawImage(schirm, q.dx, q.dy, L.kw * q.f, L.kh * q.f); // genau das Bild, zu dem die Markierungen gehören
    const Hi = umkehr(L.H), auf = (x, y) => { const p = abb(Hi, x, y); return [p[0] * q.f + q.dx, p[1] * q.f + q.dy]; }, F = [];
    for (const t of L.teile) { const a = 2, e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => auf(t.x + u * (t.w / 2 + a), t.y + v * (t.h / 2 + a))); F.push({ t, e, m: auf(t.x, t.y) }); } L.felder = F;
    const pfad = (e) => { g.moveTo(...e[0]); for (const p of e.slice(1)) g.lineTo(...p); g.closePath(); }, puls = 0.5 + 0.5 * Math.sin(performance.now() / 220);
    if (gesucht) {
      const T = F.filter((f) => f.t.treffer); if (T.length) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.rect(0, 0, q.W, q.H); for (const f of T) pfad(f.e); g.fill('evenodd'); }
      for (const f of T) {
        const s = f.t.treffer.sicher, drin = f.m[0] > 24 && f.m[1] > 80 && f.m[0] < q.W - 24 && f.m[1] < q.H - 120;
        if (drin) { const r = Math.max(26, ...f.e.map((p) => Math.hypot(p[0] - f.m[0], p[1] - f.m[1]) + 8)); g.lineWidth = s ? 5 : 3; g.setLineDash(s ? [] : [8, 7]); g.strokeStyle = '#17150f'; g.beginPath(); g.arc(...f.m, r + 2, 0, 7); g.stroke(); g.strokeStyle = '#ffcf1a'; g.beginPath(); g.arc(...f.m, r + (s ? 3 * puls : 0), 0, 7); g.stroke(); g.setLineDash([]); }
        else if (s) { const mx = q.W / 2, my = q.H / 2, w = Math.atan2(f.m[1] - my, f.m[0] - mx), k = Math.min((mx - 34) / Math.abs(Math.cos(w) || 1e-6), (my - 130) / Math.abs(Math.sin(w) || 1e-6)); g.save(); g.translate(mx + Math.cos(w) * k, my + Math.sin(w) * k); g.rotate(w); g.beginPath(); g.moveTo(22, 0); g.lineTo(-12, -16); g.lineTo(-5, 0); g.lineTo(-12, 16); g.closePath(); g.fillStyle = '#ffcf1a'; g.strokeStyle = '#17150f'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); } // Pfeil: dort drüben liegt eins
      }
    } else for (const f of F) { const w = f.t.nr === L.gewaehlt; g.beginPath(); pfad(f.e); g.lineWidth = w ? 5 : 3.5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(); g.lineWidth = w ? 4 : 2; g.strokeStyle = f.t.gruppe ? '#ff4fae' : f.t.sicher ? '#3ddc84' : '#ffcf1a'; g.stroke(); if (w) { g.fillStyle = 'rgba(255,207,26,.25)'; g.fill(); } }
  };
  c.onclick = (e) => { if (gesucht || !L.felder) return; const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, f = L.felder.map((k) => [Math.hypot(k.m[0] - x, k.m[1] - y), k]).sort((a, b) => a[0] - b[0])[0]; L.gewaehlt = f && f[0] < 50 ? f[1].t.nr : null; leiste(); };
  const zeichne = () => { if (L.aus) return; if (L.kw) male(); requestAnimationFrame(zeichne); };
  try {
    leiste(); [L.strom] = await Promise.all([kamera()]); if (L.aus) { L.strom.getTracks().forEach((t) => t.stop()); return; }
    video.srcObject = L.strom; await video.play(); navigator.wakeLock?.request('screen').then((w) => { if (L.aus) w.release(); else L.wach = w; }, () => {});
    rechne('livestart', { gesucht }, (t, w) => { if (L.laedt) hinweis(`${t}: ${Math.round(w * 100)} %`); }).then(() => { L.laedt = false; }, (e) => { if (!L.aus) { zurueck(); melde(e.message); } });
    await rechne('folgestart', {}, null, [], 1);
    const gross = document.createElement('canvas'), klein = document.createElement('canvas'), gg = gross.getContext('2d', { willReadFrequently: true }), kg = klein.getContext('2d', { willReadFrequently: true }); zeichne();
    while (!L.aus && !L.halt) {
      if (!video.videoWidth) { await new Promise((g) => setTimeout(g, 60)); continue; }
      const f = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight)), W = Math.round(video.videoWidth * f), H = Math.round(video.videoHeight * f), k = KLEIN / Math.max(W, H); if (gross.width !== W || gross.height !== H) { gross.width = W; gross.height = H; klein.width = Math.round(W * k); klein.height = Math.round(H * k); } L.kw = klein.width; L.kh = klein.height;
      gg.drawImage(video, 0, 0, W, H); kg.drawImage(gross, 0, 0, klein.width, klein.height); const kd = kg.getImageData(0, 0, klein.width, klein.height).data, r = await rechne('folge', { bild: { w: klein.width, h: klein.height, d: kd } }, null, [kd.buffer], 1); if (L.aus) break; if (schirm.width !== W || schirm.height !== H) { schirm.width = W; schirm.height = H; } schirm.getContext('2d').drawImage(gross, 0, 0); L.H = r.H;
      if (!L.laedt) hinweis(!r.H ? (L.teile.length ? 'Stelle verloren. Zeig mir kurz das A4-Blatt.' : 'Halte das A4-Blatt ins Bild.') : gesucht ? (L.teile.some((t) => t.treffer?.sicher) ? titel || 'Hier liegt es.' : L.teile.some((t) => t.treffer) ? 'Das könnte es sein. Geh näher heran.' : 'Ich suche. Fahr langsam über die Teile.') : 'Fahr langsam über alle Teile.');
      if (r.H && r.ruhig && !L.laedt && !L.belegt && !L.halt) {
        L.belegt = true; const d = gg.getImageData(0, 0, W, H).data, s = klein.width / W;
        L.arbeit = rechne('liveschau', { bild: { w: W, h: H, d }, H: mal(r.H, [s, 0, 0, 0, s, 0, 0, 0, 1]), gain: r.gain, merken: !gesucht }, null, [d.buffer]).then((t) => { L.teile = t; if (!L.aus && !L.halt) leiste(); }, (e) => { if (!L.aus) { zurueck(); melde(e.message); } }).finally(() => { L.belegt = false; });
      }
      await new Promise((g) => (video.requestVideoFrameCallback ? Promise.race([new Promise((x) => video.requestVideoFrameCallback(x)), new Promise((x) => setTimeout(x, 200))]).then(g) : setTimeout(g, 30)));
    }
  } catch (e) { if (!L.aus) { zurueck(); melde(e.message); } }
}
