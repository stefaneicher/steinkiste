/** Kleiner 3D-Betrachter für Teileformen, ohne Bibliothek. Liest die Dateien aus 3d/ (siehe training/genau/formen3d.py). */
const VS = `#version 300 es
in vec3 p; uniform mat3 R; uniform vec3 v; uniform float vor; out vec3 q;
void main(){ vec3 a = R * p; q = a; vec2 s = (a.xy * v.z + v.xy) ; float t = 1. / (1. - a.z * .55); gl_Position = vec4(s * t, -a.z * .45 * t - vor, 1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 q; uniform vec3 farbe; uniform float linie, durch; out vec4 o;
void main(){ if (linie > .5) { o = vec4(farbe, 1.); return; } vec3 n = normalize(cross(dFdx(q), dFdy(q))); if (n.z < 0.) n = -n;
 float d = max(dot(n, normalize(vec3(-.35, .7, .75))), 0.), g = pow(max(dot(n, normalize(vec3(-.2, .4, 1.))), 0.), 40.);
 o = vec4(farbe * (.5 + .58 * d) + .1 * g, durch); }`;
const mal = (A, B) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o.push(A[r] * B[c * 3] + A[r + 3] * B[c * 3 + 1] + A[r + 6] * B[c * 3 + 2]); return o; }; // spaltenweise
const drehX = (a) => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)], drehZ = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
async function lade(url) {
  const a = await fetch(url); if (!a.ok) throw new Error('fehlt'); const b = await new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), [nv, nt, nk, np] = new Uint32Array(b, 0, 4); let o = 20;
  const lagen = []; for (let i = 0; i < np; i++, o += 40) { const f = new Float32Array(b.slice(o, o + 40)); lagen.push({ F: [...f.slice(0, 9)], w: f[9] }); }
  const V = new Int16Array(b, o, nv * 3); o += Math.ceil((nv * 6) / 4) * 4; const T = new Uint16Array(b, o, nt * 3); o += nt * 6; const K = new Uint16Array(b, o, nk * 2); o += nk * 4; const fest = new Uint8Array(b, o, nt);
  let m = 1; const P = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const x = V[i], y = V[nv + i], z = V[2 * nv + i]; m = Math.max(m, Math.hypot(x, y, z)); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; } for (let i = 0; i < P.length; i++) P[i] /= m;
  const haupt = [], neben = []; for (let i = 0; i < nt; i++) (fest[i] ? neben : haupt).push(T[i], T[nt + i], T[2 * nt + i]); const L = new Uint16Array(nk * 2); for (let i = 0; i < nk; i++) { L[i * 2] = K[i]; L[i * 2 + 1] = K[nk + i]; }
  return { P, haupt: new Uint16Array(haupt), neben: new Uint16Array(neben), L, lagen };
}
export class Dreher {
  constructor(leinwand) {
    this.c = leinwand; const g = this.g = leinwand.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false }); if (!g) return;
    const s = (t, q) => { const x = g.createShader(t); g.shaderSource(x, q); g.compileShader(x); return x; }, p = this.p = g.createProgram(); g.attachShader(p, s(g.VERTEX_SHADER, VS)); g.attachShader(p, s(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
    this.u = Object.fromEntries(['R', 'v', 'vor', 'farbe', 'linie', 'durch'].map((n) => [n, g.getUniformLocation(p, n)])); this.a = g.getAttribLocation(p, 'p'); g.enable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA);
    this.puffer = [g.createBuffer(), g.createBuffer(), g.createBuffer(), g.createBuffer()]; this.az = 0.6; this.ho = -0.95; this.zoom = 1; this.lage = [1, 0, 0, 0, 1, 0, 0, 0, 1]; this.farbe = [0.78, 0.11, 0.07]; this.durch = 1; this.finger = new Map();
    leinwand.addEventListener('pointerdown', (e) => { leinwand.setPointerCapture(e.pointerId); this.finger.set(e.pointerId, [e.clientX, e.clientY]); this.selbst = false; });
    leinwand.addEventListener('pointermove', (e) => { const f = this.finger.get(e.pointerId); if (!f) return; const vor = this.weite(); this.finger.set(e.pointerId, [e.clientX, e.clientY]); if (this.finger.size === 1) { this.az += (e.clientX - f[0]) * 0.011; this.ho = Math.max(-3.1, Math.min(0, this.ho + (e.clientY - f[1]) * 0.011)); } else if (vor) this.nah(this.weite() / vor); this.zeige(); });
    for (const n of ['pointerup', 'pointercancel']) leinwand.addEventListener(n, (e) => this.finger.delete(e.pointerId));
    leinwand.addEventListener('wheel', (e) => { if (!e.ctrlKey && document.activeElement !== leinwand) return; e.preventDefault(); this.nah(Math.exp(-e.deltaY * 0.002)); this.zeige(); }, { passive: false });
    leinwand.addEventListener('keydown', (e) => { const t = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key]; if (t) { this.az += t[0]; this.ho = Math.max(-3.1, Math.min(0, this.ho + t[1])); } else if (e.key === '+') this.nah(1.15); else if (e.key === '-') this.nah(1 / 1.15); else return; e.preventDefault(); this.zeige(); });
    new ResizeObserver(() => this.zeige()).observe(leinwand);
  }
  weite() { const [a, b] = [...this.finger.values()]; return b && Math.hypot(a[0] - b[0], a[1] - b[1]); }
  nah(f) { this.zoom = Math.max(0.5, Math.min(5, this.zoom * f)); }
  async form(url) {
    if (!this.g) throw new Error('kein WebGL'); this.d = null; this.zeige(); const jetzt = this.nr = (this.nr || 0) + 1, d = await lade(url); if (jetzt !== this.nr) return null; const g = this.g;
    g.bindBuffer(g.ARRAY_BUFFER, this.puffer[0]); g.bufferData(g.ARRAY_BUFFER, d.P, g.STATIC_DRAW); g.enableVertexAttribArray(this.a); g.vertexAttribPointer(this.a, 3, g.FLOAT, false, 0, 0);
    [d.haupt, d.neben, d.L].forEach((x, i) => { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.puffer[i + 1]); g.bufferData(g.ELEMENT_ARRAY_BUFFER, x, g.STATIC_DRAW); }); this.d = d; this.zoom = 1; this.az = 0.6; this.ho = -0.95; this.setzeLage(-1); return d.lagen;
  }
  /** -1: aufrecht wie im Katalog, sonst eine Liegeposition */
  setzeLage(i) { const F = i < 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : this.d.lagen[i].F; this.lage = [F[0], F[3], F[6], F[1], F[4], F[7], F[2], F[5], F[8]]; this.zeige(); }
  vonOben() { this.ho = 0; this.az = 0; this.zeige(); }
  setzeFarbe(hex, durch) { this.farbe = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); this.durch = durch ? 0.6 : 1; this.zeige(); }
  zeige() {
    if (!this.g || this.wartet) return; this.wartet = true; requestAnimationFrame(() => {
      this.wartet = false; const g = this.g, c = this.c, r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); if (!this.d) return;
      const u = this.u, k = this.zoom * 0.82, R = mal(drehX(this.ho), mal(drehZ(this.az), this.lage)); g.uniformMatrix3fv(u.R, false, R); g.uniform3f(u.v, 0, 0, k);
      // Seitenverhältnis über das Sichtfenster, damit der Schattierer einfach bleibt
      const s = Math.min(w, h); g.viewport(Math.round((w - s) / 2), Math.round((h - s) / 2), s, s);
      const male = (i, n, art, f, linie, vor, durch) => { if (!n) return; g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.puffer[i]); g.uniform3fv(u.farbe, f); g.uniform1f(u.linie, linie); g.uniform1f(u.vor, vor); g.uniform1f(u.durch, durch); g.drawElements(art, n, g.UNSIGNED_SHORT, 0); };
      const f = this.farbe, hell = f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11, kante = hell > 0.22 ? f.map((v) => v * 0.42) : f.map((v) => v * 0.6 + 0.3);
      g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1, 1); male(1, this.d.haupt.length, g.TRIANGLES, f, 0, 0, this.durch); male(2, this.d.neben.length, g.TRIANGLES, [0.3, 0.3, 0.3], 0, 0, 1); male(3, this.d.L.length, g.LINES, kante, 1, 0.0012, 1);
    });
  }
}
