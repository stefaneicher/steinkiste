/** Teilekatalog: Formen, Farben, deutsche Namen. Reine Daten, keine Oberfläche. */
const WORT = [
  ['Technic Pin', 'Technic-Stift'], ['Technic Axle', 'Technic-Achse'], ['Technic Beam', 'Technic-Balken'], ['Technic Brick', 'Technic-Stein'], ['Technic Gear', 'Technic-Zahnrad'],
  ['Brick Curved', 'Bogenstein'], ['Brick Sloped Inverted', 'Schrägstein umgekehrt'], ['Brick Sloped', 'Schrägstein'], ['Brick Special', 'Sonderstein'], ['Brick Round', 'Rundstein'], ['Brick Arch', 'Bogen'],
  ['Plate Special', 'Sonderplatte'], ['Plate Round', 'Rundplatte'], ['Wedge Plate', 'Keilplatte'], ['Hinge Plate', 'Scharnierplatte'], ['Hinge Brick', 'Scharnierstein'], ['Tile Special', 'Sonderfliese'], ['Tile Round', 'Rundfliese'],
  ['Baseplate', 'Grundplatte'], ['Brick', 'Stein'], ['Plate', 'Platte'], ['Tile', 'Fliese'], ['Slope', 'Schrägstein'], ['Wheel', 'Rad'], ['Tyre', 'Reifen'], ['Tire', 'Reifen'], ['Windscreen', 'Scheibe'], ['Window', 'Fenster'], ['Door', 'Tür'], ['Panel', 'Wand'],
  ['Bracket', 'Winkel'], ['Hinge', 'Scharnier'], ['Wedge', 'Keil'], ['Bar', 'Stab'], ['Cone', 'Kegel'], ['Dish', 'Schüssel'], ['Fence', 'Zaun'], ['Plant', 'Pflanze'], ['Turntable', 'Drehscheibe'], ['Propeller', 'Propeller'], ['Minifig', 'Minifigur'],
  ['with Solid Stud', 'mit geschlossener Noppe'], ['with Open Stud', 'mit offener Noppe'], ['No Studs', 'ohne Noppen'], ['No', 'ohne'], ['with', 'mit'], ['without', 'ohne'], ['and', 'und'], ['without Friction Ridges', 'ohne Reibung'], ['with Friction Ridges Lengthwise', 'mit Reibung'], ['Cheese Slope', 'Käsestein'], ['Straight Tips', 'geraden Spitzen'], ['Bottom', 'unten'], ['Hole', 'Loch'], ['Holes', 'Löchern'], ['Studs', 'Noppen'], ['Stud', 'Noppe'], ['Groove', 'Rille'], ['Clip', 'Klemme'], ['Clips', 'Klemmen'], ['Left', 'links'], ['Right', 'rechts'], ['Corner', 'Ecke'], ['Double', 'doppelt'], ['Center', 'Mitte'], ['Side', 'Seite'], ['Sides', 'Seiten'], ['on', 'an'], ['Handle', 'Griff'], ['Solid', 'geschlossen'], ['Open', 'offen'], ['Curved', 'gebogen'], ['Inverted', 'umgekehrt'], ['Round', 'rund'], ['Thick', 'dick'], ['Thin', 'dünn'],
];
const FARBE = { Black: 'Schwarz', White: 'Weiss', Red: 'Rot', Blue: 'Blau', Yellow: 'Gelb', Green: 'Grün', Orange: 'Orange', Tan: 'Beige', Lime: 'Limette', Coral: 'Koralle', Magenta: 'Magenta', Lavender: 'Lavendel', 'Light Bluish Gray': 'Hellgrau', 'Dark Bluish Gray': 'Dunkelgrau', 'Reddish Brown': 'Braun', 'Dark Tan': 'Dunkelbeige', 'Dark Blue': 'Dunkelblau', 'Dark Red': 'Dunkelrot', 'Medium Nougat': 'Karamell', 'Medium Azure': 'Azurblau', 'Dark Azure': 'Dunkelazur', 'Bright Light Orange': 'Hellorange', 'Bright Light Yellow': 'Hellgelb', 'Bright Light Blue': 'Hellblau', 'Dark Green': 'Dunkelgrün', 'Dark Orange': 'Dunkelorange', 'Bright Green': 'Leuchtgrün', 'Dark Brown': 'Dunkelbraun', 'Dark Turquoise': 'Türkis', 'Sand Green': 'Sandgrün', 'Sand Blue': 'Sandblau', 'Bright Pink': 'Rosa', 'Dark Pink': 'Dunkelrosa', 'Dark Purple': 'Violett', 'Olive Green': 'Oliv', 'Medium Blue': 'Mittelblau', 'Light Aqua': 'Hellaqua', 'Medium Lavender': 'Mittellavendel', 'Light Nougat': 'Hautfarben', 'Pearl Gold': 'Gold', 'Flat Silver': 'Silber', 'Trans-Clear': 'Klar', 'Trans-Light Blue': 'Klar hellblau', 'Trans-Dark Blue': 'Klar blau', 'Trans-Red': 'Klar rot', 'Trans-Orange': 'Klar orange', 'Trans-Yellow': 'Klar gelb', 'Trans-Brown': 'Klar rauch' };

export function deutsch(name) {
  const m = name.match(/^(Brick|Plate|Tile|Baseplate) (\d+(?: \d\/\d)?) x (\d+)( x [\d\/ ]+)?(?: with(?:out)? Groove)?$/);
  if (m) return { Brick: 'Stein', Plate: 'Platte', Tile: 'Fliese', Baseplate: 'Grundplatte' }[m[1]] + ' ' + m[2] + '×' + m[3] + (m[4] || '').replace(' x ', '×');
  let s = ' ' + name.replace(/\[[^\]]*\]/g, '').replace(/ AKA .*/, '') + ' ';
  for (const [a, b] of WORT) s = s.replace(new RegExp('(?<=[ ,(])' + a + '(?=[ ,)])', 'g'), b);
  return s.replace(/(\d) x (?=\d)/g, '$1×').replace(/\s+/g, ' ').trim();
}

export class Katalog {
  constructor(roh) {
    this.farben = roh.farben.map((f, i) => ({ ...f, i, name: FARBE[f.name] || f.name, en: f.name, hex: '#' + f.rgb }));
    this.formen = roh.klassen.map((k, i) => ({ ...k, i, en: k.name, name: deutsch(k.name) }));
    this.nachId = new Map(this.formen.map((k) => [k.id, k.i]));
    for (const k of this.formen) for (const v of k.formen || []) if (!this.nachId.has(v)) this.nachId.set(v, k.i);
    this.farbNachId = new Map(this.farben.map((f) => [f.id, f.i]));
    // Rechteckige Grundsteine, aus denen der Baumeister baut
    this.bau = [];
    for (const k of this.formen) {
      const m = k.en.match(/^(Brick|Plate) (\d+) x (\d+)$/);
      if (m && +m[2] * +m[3] <= 64) this.bau.push({ i: k.i, a: Math.min(+m[2], +m[3]), b: Math.max(+m[2], +m[3]), h: m[1] === 'Brick' ? 3 : 1 });
    }
  }
  form(i) { return this.formen[i]; }
  farbe(i) { return this.farben[i]; }
  /** Sucht nach Namen, Nummer oder Grösse wie «2x4». */
  suche(text, max = 30) {
    const w = text.toLowerCase().replace(/(\d)\s*[x×]\s*(?=\d)/g, '$1×').split(/\s+/).filter(Boolean);
    const o = [];
    for (const k of this.formen) {
      const t = (k.name + ' ' + k.en.replace(/(\d) x (?=\d)/g, '$1×') + ' ' + k.id).toLowerCase();
      if (w.every((x) => t.includes(x))) o.push(k);
      if (o.length >= max) break;
    }
    return o;
  }
}
