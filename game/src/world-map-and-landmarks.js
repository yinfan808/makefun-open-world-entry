// The whole of Lantern Vale on one sheet: districts, landmarks, roads and the
// water that decides whether you travel on foot, by wind-cart or by sailboat.
// Coordinates are world pixels; the vale is 3800 x 2800, crossed in about
// four minutes on foot and half that under sail.

export const WORLD = { w: 3800, h: 2800 };

export const LANDMARKS = [
  { id: 'harbour', name: 'Lantern Harbour', icon: '⚓', x: 640, y: 2080, tint: '#ffd98a', blurb: 'Fishing boats, gulls and Mara the lamp-keeper.' },
  { id: 'market', name: 'Bramble Market', icon: '⌂', x: 1220, y: 1640, tint: '#ffb37a', blurb: 'Stalls, bunting and the wind-cart stable.' },
  { id: 'farm', name: 'Windmill Farm', icon: '✿', x: 2140, y: 2080, tint: '#ffe9a3', blurb: 'Wheat, pumpkins and a creaking sail mill.' },
  { id: 'tower', name: 'Pinewatch Tower', icon: '♜', x: 900, y: 760, tint: '#b7e3a8', blurb: 'The old watch bell over the pinewood.' },
  { id: 'grove', name: 'Moonmoth Grove', icon: '☾', x: 1620, y: 1080, tint: '#c9b8ff', blurb: 'Fireflies, mushrooms and shy deer.' },
  { id: 'peak', name: 'Ember Peak', icon: '▲', x: 1850, y: 380, tint: '#ff9d7a', blurb: 'A warm mountain that smokes politely.' },
  { id: 'crystal', name: 'Crystal Hollow', icon: '◆', x: 2480, y: 720, tint: '#9fe8ff', blurb: 'Singing crystals in a flooded quarry.' },
  { id: 'ruins', name: 'Sunken Bell Ruins', icon: '🔔', x: 3060, y: 1760, tint: '#ffe27a', blurb: 'A drowned chapel on an island in Mirror Lake.' },
  { id: 'lighthouse', name: 'Beacon Lighthouse', icon: '✦', x: 3380, y: 620, tint: '#fff3b0', blurb: 'The great beacon, dark since the bell sank.' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads are polylines the route ribbon follows; walking off them is allowed
// everywhere, they only make the way readable.
export const ROADS = [
  [[640, 2080], [900, 1960], [1220, 1760], [1220, 1640]],
  [[1220, 1640], [1600, 1820], [1900, 1980], [2140, 2080]],
  [[2140, 2080], [2400, 2220], [2620, 2320]],
  [[1220, 1640], [1120, 1280], [980, 980], [900, 760]],
  [[900, 760], [1240, 880], [1620, 1080], [1980, 920], [2480, 720]],
  [[2480, 720], [2860, 640], [3380, 620]],
  [[1620, 1080], [1720, 700], [1850, 380]],
  [[2140, 2080], [2300, 1600], [2480, 1080], [2480, 720]],
  [[640, 2080], [560, 1600], [700, 1120], [900, 760]],
];

// Mirror Lake (east), the harbour bay (south-west) and a river that threads
// from Ember Peak down to the farm. Ellipses keep the shoreline test cheap.
export const WATERS = [
  { x: 3080, y: 1580, rx: 720, ry: 860 },   // Mirror Lake
  { x: 180, y: 2640, rx: 720, ry: 430 },    // harbour bay
  { x: 3680, y: 200, rx: 540, ry: 390 },    // north-east sea
  { x: 2480, y: 720, rx: 300, ry: 210 },    // crystal quarry pool
  { x: 1500, y: 2780, rx: 1550, ry: 300 },  // southern sea, harbour to river mouth
  { x: 3050, y: 2640, rx: 660, ry: 330 },   // channel from the sea into Mirror Lake
];
export const RIVER = [[1850, 520], [1960, 820], [2050, 1120], [2200, 1420], [2290, 1760], [2380, 2120], [2500, 2540]];

// Islands rise out of the lake: walkable, with the ruins on the big one.
export const ISLANDS = [
  { x: 3060, y: 1760, rx: 300, ry: 240 },
  { x: 2820, y: 1180, rx: 150, ry: 110 },
  { x: 3300, y: 2180, rx: 170, ry: 120 },
];

const inEllipse = (x, y, e, pad = 0) => {
  const dx = (x - e.x) / (e.rx + pad), dy = (y - e.y) / (e.ry + pad);
  return dx * dx + dy * dy < 1;
};

export function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function distToPolyline(x, y, line) {
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++) {
    best = Math.min(best, distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  }
  return best;
}

export const onIsland = (x, y) => ISLANDS.some((e) => inEllipse(x, y, e));

export function isWater(x, y) {
  if (onIsland(x, y)) return false;
  if (WATERS.some((e) => inEllipse(x, y, e))) return true;
  return distToPolyline(x, y, RIVER) < 46;
}

// The harbour dock and the ruins jetty are planks over water: walkable, and
// where the sailboat ties up.
export const DOCKS = [
  { x: 520, y: 2220, w: 260, h: 54, angle: 0.35, name: 'harbour dock' },
  { x: 2920, y: 1980, w: 220, h: 48, angle: -0.5, name: 'ruins jetty' },
  { x: 3260, y: 880, w: 200, h: 46, angle: 0.9, name: 'lighthouse pier' },
];
export const onDock = (x, y) => DOCKS.some((d) => Math.hypot(x - d.x, y - d.y) < d.w * 0.4);

// Plank bridges where roads cross the river: walkable over water.
export const BRIDGES = [{ x: 2240, y: 1500, angle: 0.5 }, { x: 2385, y: 2115, angle: -0.35 }];
export const onBridge = (x, y) => BRIDGES.some((b) => Math.hypot(x - b.x, y - b.y) < 86);

// The route ribbon from where you stand: project onto the nearest road
// segment and draw only what is still ahead, never back over your shoulder.
export function trimmedRoute(player, route) {
  if (!route || route.length < 2) return route || [];
  let best = { d: 1e18, i: 0, x: route[0][0], y: route[0][1] };
  for (let i = 0; i + 1 < route.length; i++) {
    const [ax, ay] = route[i], [bx, by] = route[i + 1];
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((player.x - ax) * vx + (player.y - ay) * vy) / (vx * vx + vy * vy || 1)));
    const px = ax + vx * t, py = ay + vy * t;
    const d = Math.hypot(player.x - px, player.y - py);
    if (d < best.d) best = { d, i, x: px, y: py };
  }
  return [[player.x, player.y], [best.x, best.y], ...route.slice(best.i + 1)];
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (Math.hypot(x - 1850, y - 380) < 345) return 'ember';
  if (y < 1050 && x < 1750) return 'pinewood';
  if (Math.hypot(x - 1620, y - 1080) < 460) return 'grove';
  if (Math.hypot(x - 2140, y - 2080) < 560) return 'farm';
  if (WATERS.some((e) => inEllipse(x, y, e, 130)) || onIsland(x, y)) return 'shore';
  return 'meadow';
}

// Deterministic hash noise so every visit (and every screenshot) agrees.
export function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
