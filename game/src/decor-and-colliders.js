// Everything planted, built or scattered in the vale, placed once from a
// fixed seed: pines, oaks, houses, stalls, lamps, reeds and crystals.
// The same list feeds the renderer (depth-sorted) and collision (circles),
// so what you see is exactly what you bump into.

import { WORLD, ROADS, LANDMARKS, isWater, onIsland, biomeAt, distToPolyline, makeRng, hash2 } from './world-map-and-landmarks.js';

export const HOUSES = [
  // harbour cottages
  { x: 560, y: 1960, w: 110, h: 84, wall: '#f6e7ce', roof: '#c94f6d', label: 'Mara' },
  { x: 760, y: 1900, w: 96, h: 76, wall: '#eaf2f8', roof: '#4361ee' },
  { x: 470, y: 1820, w: 90, h: 72, wall: '#fdf3e3', roof: '#e07a5f' },
  { x: 860, y: 2060, w: 100, h: 78, wall: '#f6e7ce', roof: '#3d8b6d' },
  // market town
  { x: 1080, y: 1520, w: 120, h: 92, wall: '#f9ead2', roof: '#9b5de5', label: 'Inn' },
  { x: 1360, y: 1500, w: 104, h: 82, wall: '#eaf2f8', roof: '#c94f6d', label: 'Bakery' },
  { x: 1080, y: 1780, w: 100, h: 80, wall: '#fdf3e3', roof: '#4361ee' },
  { x: 1400, y: 1760, w: 112, h: 86, wall: '#f6e7ce', roof: '#e07a5f', label: 'Stable' },
  { x: 1240, y: 1400, w: 92, h: 74, wall: '#eef6e9', roof: '#3d8b6d' },
  // farm
  { x: 1980, y: 1960, w: 116, h: 88, wall: '#f9ead2', roof: '#b5651d', label: 'Sorrel' },
  { x: 2320, y: 2200, w: 130, h: 92, wall: '#e8b4b8', roof: '#8d3b3b', label: 'Barn' },
  // tower cottage + lighthouse cottage
  { x: 1010, y: 880, w: 88, h: 70, wall: '#eef6e9', roof: '#5b8e7d' },
  { x: 3260, y: 760, w: 92, h: 74, wall: '#ffffff', roof: '#c94f6d', label: 'Lumen' },
];

export const STALLS = [
  { x: 1150, y: 1620, stripe: '#c94f6d' }, { x: 1290, y: 1620, stripe: '#4361ee' },
  { x: 1150, y: 1720, stripe: '#f2c14e' }, { x: 1290, y: 1720, stripe: '#3d8b6d' },
];

function clearOfRoads(x, y, pad) {
  return ROADS.every((r) => distToPolyline(x, y, r) > pad);
}
function clearOfLandmarks(x, y, pad) {
  return LANDMARKS.every((l) => Math.hypot(x - l.x, y - l.y) > pad);
}

export function buildDecor() {
  const rng = makeRng(20261224);
  const items = [];
  const colliders = HOUSES.map((h) => ({ x: h.x, y: h.y, r: Math.max(h.w, h.h) * 0.52 }));
  STALLS.forEach((s) => colliders.push({ x: s.x, y: s.y, r: 44 }));
  // Landmark silhouettes are solid too: tower, lighthouse, windmill, peak,
  // fountain, mother tree, crystal cluster and the sunken bell.
  colliders.push(
    { x: 900, y: 760, r: 58 }, { x: 3380, y: 620, r: 58 }, { x: 2270, y: 2020, r: 52 },
    { x: 1850, y: 380, r: 190 }, { x: 1220, y: 1640, r: 48 }, { x: 1620, y: 1080, r: 44 },
    { x: 2480, y: 720, r: 62 }, { x: 3060, y: 1760, r: 62 },
  );

  // Trees by biome: pines in the north, oaks in meadows, blossom in the grove.
  for (let i = 0; i < 900; i++) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    const biome = biomeAt(x, y);
    if (biome === 'water' || biome === 'ember') continue;
    const density = biome === 'pinewood' ? 0.92 : biome === 'grove' ? 0.75 : biome === 'farm' ? 0.22 : 0.5;
    if (rng() > density) continue;
    if (!clearOfRoads(x, y, 78) || !clearOfLandmarks(x, y, 170)) continue;
    if (HOUSES.some((h) => Math.hypot(x - h.x, y - h.y) < 130)) continue;
    const kind = biome === 'pinewood' ? 'pine' : biome === 'grove' ? (rng() < 0.5 ? 'blossom' : 'oak') : 'oak';
    items.push({ kind, x, y, s: 0.8 + rng() * 0.7, seed: rng() * 10 });
    colliders.push({ x, y, r: 16 });
  }
  // Rocks, flowers, mushrooms, crystals, reeds.
  for (let i = 0; i < 520; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    const biome = biomeAt(x, y);
    if (biome === 'water') {
      if (rng() < 0.5) items.push({ kind: 'reed', x, y, s: 0.8 + rng() * 0.6, seed: rng() * 10 });
      continue;
    }
    if (!clearOfRoads(x, y, 46)) continue;
    const roll = rng();
    if (biome === 'ember' || roll < 0.16) items.push({ kind: 'rock', x, y, s: 0.7 + rng(), seed: rng() * 10 });
    else if (biome === 'grove' && roll < 0.55) items.push({ kind: 'mushroom', x, y, s: 0.8 + rng() * 0.8, seed: rng() * 10 });
    else if (Math.hypot(x - 2480, y - 720) < 420 && roll < 0.6) items.push({ kind: 'crystal', x, y, s: 0.8 + rng(), seed: rng() * 10 });
    else items.push({ kind: 'flowers', x, y, s: 0.8 + rng() * 0.7, seed: rng() * 10 });
  }
  // Lamp posts along every road: the vale lights its own way at dusk.
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 140; d < len; d += 300) {
        const t = d / len, side = (Math.floor(d / 300) % 2 ? 1 : -1) * 52;
        const nx = -(by - ay) / len, ny = (bx - ax) / len;
        const x = ax + (bx - ax) * t + nx * side, y = ay + (by - ay) * t + ny * side;
        if (!isWater(x, y)) items.push({ kind: 'lamp', x, y, s: 1, seed: hash2(x, y) * 10 });
      }
    }
  }
  // Wheat rows and pumpkin patches at the farm.
  for (let i = 0; i < 130; i++) {
    const x = 1820 + rng() * 760, y = 1900 + rng() * 560;
    if (isWater(x, y) || !clearOfRoads(x, y, 54) || !clearOfLandmarks(x, y, 150)) continue;
    items.push({ kind: rng() < 0.78 ? 'wheat' : 'pumpkin', x, y, s: 0.9 + rng() * 0.6, seed: rng() * 10 });
  }
  // Ruins rubble on the island, crates and barrels at the harbour.
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2, r = 60 + rng() * 210;
    const x = 3060 + Math.cos(a) * r, y = 1760 + Math.sin(a) * r * 0.8;
    if (onIsland(x, y)) items.push({ kind: rng() < 0.6 ? 'rubble' : 'flowers', x, y, s: 0.8 + rng(), seed: rng() * 10 });
  }
  for (let i = 0; i < 26; i++) {
    const x = 430 + rng() * 460, y = 1960 + rng() * 300;
    if (!isWater(x, y) && clearOfRoads(x, y, 44)) {
      items.push({ kind: rng() < 0.5 ? 'crate' : 'barrel', x, y, s: 0.9 + rng() * 0.5, seed: rng() * 10 });
    }
  }
  return { items, colliders };
}
