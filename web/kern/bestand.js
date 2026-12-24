/** Bestand: welche Teile in welcher Farbe vorhanden, reserviert oder frei sind. */
const key = (form, farbe) => form + '|' + farbe;
export class Bestand {
  constructor(d) { this.teile = { ...(d?.teile || {}) }; this.modelle = [...(d?.modelle || [])]; this.sets = [...(d?.sets || [])]; this.verlauf = [...(d?.verlauf || [])]; }
  daten() { return { v: 1, teile: this.teile, modelle: this.modelle, sets: this.sets, verlauf: this.verlauf.slice(-40) }; }
  anzahl(form, farbe) { return this.teile[key(form, farbe)] || 0; }
  setze(form, farbe, n) { const k = key(form, farbe); n = Math.max(0, Math.min(99999, Math.round(+n) || 0)); if (n) this.teile[k] = n; else delete this.teile[k]; }
  dazu(form, farbe, n = 1) { this.setze(form, farbe, this.anzahl(form, farbe) + n); }
  /** Bucht eine Liste [{form,farbe,n}] als einen rücknehmbaren Schritt. */
  buche(liste, titel) {
    const echt = [];
    for (const t of liste) { const vor = this.anzahl(t.form, t.farbe); this.dazu(t.form, t.farbe, t.n); const d = this.anzahl(t.form, t.farbe) - vor; if (d) echt.push([t.form, t.farbe, d]); }
    this.verlauf.push({ titel, zeit: Date.now(), liste: echt });
    return echt.length;
  }
  zurueck() { const v = this.verlauf.pop(); if (v) for (const [f, c, n] of v.liste) this.dazu(f, c, -n); return v; }
  summe() { let s = 0; for (const k in this.teile) s += this.teile[k]; return s; }
  liste() { return Object.entries(this.teile).map(([k, n]) => { const [a, b] = k.split('|').map(Number); return { form: a, farbe: b, n }; }); }
  reserviert() { const r = {}; for (const m of this.modelle) for (const [f, c, n] of m.teile) r[key(f, c)] = (r[key(f, c)] || 0) + n; return r; }
  /** Freie Teile als Objekt «form|farbe» → Anzahl. */
  frei() { const r = this.reserviert(), o = {}; for (const k in this.teile) { const n = this.teile[k] - (r[k] || 0); if (n > 0) o[k] = n; } return o; }
  baue(name, teile, plan) { const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, teile, plan, zeit: Date.now() }; this.modelle.push(m); return m; }
  zerlege(id) { this.modelle = this.modelle.filter((m) => m.id !== id); }
}
/** Rebrickable-Format: Part,Color,Quantity. */
export function alsCSV(bestand, kat) {
  const z = ['Part,Color,Quantity,Name,Farbe'];
  for (const t of bestand.liste().sort((a, b) => a.form - b.form || a.farbe - b.farbe)) { const f = kat.form(t.form), c = kat.farbe(t.farbe); z.push([f.id, c.id, t.n, '"' + f.name.replace(/"/g, '""') + '"', c.name].join(',')); }
  return z.join('\n') + '\n';
}
export function ausCSV(text, kat) {
  const liste = [], unbekannt = [];
  const zeilen = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((z) => z.trim());
  if (!zeilen.length) return { liste, unbekannt };
  const tr = zeilen[0].includes(';') ? ';' : ',', kopf = zeilen[0].toLowerCase().split(tr).map((s) => s.replace(/"/g, '').trim());
  const finde = (...n) => kopf.findIndex((k) => n.includes(k));
  const P = finde('part', 'part_num', 'teil', 'blitemno'), C = finde('color', 'color_id', 'farb_id'), Q = finde('quantity', 'qty', 'anzahl');
  if (P < 0 || C < 0 || Q < 0) return { liste, unbekannt, fehler: 'Die Datei braucht die Spalten Part, Color und Quantity.' };
  for (const z of zeilen.slice(1)) {
    const s = z.split(tr).map((x) => x.replace(/^"|"$/g, '').trim()), f = kat.nachId.get(s[P]), c = kat.farbNachId.get(+s[C]), n = parseInt(s[Q], 10);
    if (f === undefined || c === undefined || !(n > 0)) unbekannt.push(s[P]); else liste.push({ form: f, farbe: c, n });
  }
  return { liste, unbekannt };
}
