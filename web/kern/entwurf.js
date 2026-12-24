/** Freie Entwürfe: ein Sprachmodell liefert Kästen, der Kernel prüft sie und baut nur mit vorhandenen Steinen. */
import { Form, U, K } from './bau.js';
export const ZONEN = ['haupt', 'zweit', 'akzent', 'glas', 'dunkel', 'augen'];
/** JSON-Schema der erwarteten Antwort. */
export const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['name', 'farben', 'kaesten'],
  properties: {
    name: { type: 'string', description: 'Kurzer deutscher Name des Modells' },
    farben: { type: 'object', additionalProperties: false, required: ['haupt', 'zweit', 'akzent'], properties: { haupt: { type: 'string' }, zweit: { type: 'string' }, akzent: { type: 'string' } } },
    kaesten: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['x0', 'x1', 'y0', 'y1', 'z0', 'h', 'zone'], properties: { x0: { type: 'integer' }, x1: { type: 'integer' }, y0: { type: 'integer' }, y1: { type: 'integer' }, z0: { type: 'integer' }, h: { type: 'integer' }, zone: { type: 'string', enum: [...ZONEN, 'leer'] } } } },
  },
};
export function auftrag(wunsch, cm, kat, frei) {
  const farben = {}, groessen = {}; let zellen = 0; const bau = new Map(kat.bau.map((b) => [b.i, b]));
  for (const k in frei) { const [f, c] = k.split('|').map(Number), b = bau.get(f); if (!b) continue; const z = b.a * b.b * b.h * frei[k]; zellen += z; const n = kat.farbe(c).name; farben[n] = (farben[n] || 0) + z; const g = (b.h === 3 ? 'Stein ' : 'Platte ') + b.a + 'x' + b.b; groessen[g] = (groessen[g] || 0) + frei[k]; }
  const L = Math.round(cm / 0.8);
  return {
    system: `Du entwirfst Modelle aus Klemmbausteinen auf einem Raster. Du beschreibst nur die Form als Kästen, das Belegen mit echten Steinen macht ein Programm.
Raster: x von vorn (kleine Werte) nach hinten, y quer, z Höhe. Eine Einheit in x und y ist eine Noppe (8 mm), eine Einheit in z ist eine Platte (3.2 mm). Ein Stein ist 3 Platten hoch. Alle Grenzen sind einschliesslich: ein Kasten belegt x0 bis x1, y0 bis y1 und z0 bis z0+h-1.
Spätere Kästen überschreiben frühere. Die Zone "leer" schneidet Material weg.
Regeln, damit das Modell hält:
- Es beginnt bei z0 = 0 und steht auf einer genügend breiten Fläche, der Schwerpunkt liegt darüber.
- Jeder Teil hängt über eine Fläche von oben oder unten am Rest. Seitliches Berühren allein hält nicht. Überstände brauchen eine durchgehende Lage, die ins Innere greift.
- Wände und tragende Teile sind möglichst 2 Noppen dick, dünne Lagen möglichst 2 Platten hoch.
- Benutze für die meisten Kästen h = 3 oder ein Vielfaches davon. Runde Formen als Treppe aus mehreren Kästen.
- Grosse Körper innen hohl machen, das spart Steine.
Zonen: haupt, zweit und akzent sind Farbflächen, glas für Scheiben, dunkel für Räder und Düsen, augen für kleine Augen.
Das Modell soll auf den ersten Blick erkennbar sein: übertreibe die typischen Merkmale.`,
    text: `Wunsch: ${wunsch}
Grösste Ausdehnung: etwa ${cm} cm, also rund ${L} Noppen waagrecht oder ${Math.round(cm / 0.32)} Platten senkrecht.
Vorrat: ${Math.round(zellen)} Rasterzellen insgesamt. Brauche höchstens ${Math.round(zellen * 0.5)} Zellen.
Zellen je Farbe: ${JSON.stringify(Object.fromEntries(Object.entries(farben).sort((a, b) => b[1] - a[1]).slice(0, 16)))}
Steine je Grösse: ${JSON.stringify(groessen)}
Wähle die Farben nur aus dieser Liste und so, dass der Vorrat reicht.`,
  };
}
/** Prüft und bereinigt die Antwort; wirft mit verständlichem Grund. */
export function formAusEntwurf(e) {
  if (!e || !Array.isArray(e.kaesten) || !e.kaesten.length) throw new Error('Der Entwurf ist leer.');
  const f = new Form();
  for (const k of e.kaesten.slice(0, 600)) {
    const z = [k.x0, k.x1, k.y0, k.y1, k.z0, k.h]; if (!z.every(Number.isInteger) || !(ZONEN.includes(k.zone) || k.zone === 'leer')) continue;
    const kl = (v) => Math.max(-60, Math.min(60, v)), h = Math.min(200, k.h); if (h < 1 || k.z0 < 0 || k.z0 > 200) continue;
    f.kasten(kl(Math.min(k.x0, k.x1)), kl(Math.max(k.x0, k.x1)), kl(Math.min(k.y0, k.y1)), kl(Math.max(k.y0, k.y1)), k.z0, h, k.zone === 'leer' ? null : k.zone);
  }
  if (f.m.size < 8) throw new Error('Der Entwurf ist zu klein.'); if (f.m.size > 40000) throw new Error('Der Entwurf ist zu gross.');
  // Nur das grösste zusammenhängende Stück behalten: senkrecht verbunden über Lagen
  const L = new Map(); let best = [], n = 0;
  for (const s of f.m.keys()) { if (L.has(s)) continue; const q = [s]; L.set(s, ++n); for (let i = 0; i < q.length; i++) { const [x, y, z] = U(q[i]); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const k = K(x + a, y + b, z + c); if (f.m.has(k) && !L.has(k)) { L.set(k, n); q.push(k); } } } if (q.length > best.length) best = q; }
  if (best.length < f.m.size) f.m = new Map(best.map((k) => [k, f.m.get(k)]));
  return f.mitte();
}
