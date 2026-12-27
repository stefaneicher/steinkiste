/** Verteilt die Netze auf mehrere Arbeiter. Jedes Netz sieht für den Kern aus wie eine gewöhnliche Sitzung mit run(). */
export function kerne() { const k = navigator.hardwareConcurrency || 2, gb = navigator.deviceMemory || 8; return Math.max(1, Math.min(4, k >> 1, gb <= 2 ? 1 : gb <= 4 ? 2 : 4)); } // die Hälfte bleibt für Kamera, Oberfläche und das Gerät selbst
export class Netze {
  /** Startet n Arbeiter; wirft, wenn das Gerät keine Arbeiter im Arbeiter kann. */
  static async starte(n, wasm) { const v = new Netze(); v.nr = 0; v.offen = new Map(); v.arb = Array.from({ length: n }, () => v.neu()); try { await v.alle({ was: 'start', wasm }); } catch (e) { v.ende(); throw e; } return v; }
  neu() {
    const a = { w: new Worker(new URL('netzarbeiter.js', import.meta.url), { type: 'module' }), last: 0 };
    a.w.onmessage = ({ data }) => { const o = this.offen.get(data.nr); if (!o) return; this.offen.delete(data.nr); a.last--; if (data.fehler) o.schlecht(new Error(data.fehler)); else o.gut(data.aus); };
    a.w.onerror = (e) => { for (const [nr, o] of this.offen) if (o.a === a) { this.offen.delete(nr); o.schlecht(new Error(e.message || 'Ein Rechenteil konnte nicht starten.')); } a.last = 0; }; return a;
  }
  sende(a, x) { return new Promise((gut, schlecht) => { const nr = ++this.nr; this.offen.set(nr, { gut, schlecht, a }); a.last++; a.w.postMessage({ nr, ...x }); }); }
  alle(x) { return Promise.all(this.arb.map((a) => this.sende(a, x))); }
  async lade(name, datei) {
    await this.alle({ was: 'lade', name, datei });
    return { breite: this.arb.length, run: (f) => { const ein = {}; for (const k in f) ein[k] = { data: f[k].data, dims: [...f[k].dims] }; return this.sende(this.arb.reduce((a, b) => (b.last < a.last ? b : a)), { name, ein }); } };
  }
  ende() { for (const a of this.arb) a.w.terminate(); }
}
