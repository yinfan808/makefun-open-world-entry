// The Sunken Bell quest chain, the people who hand it to you, and everything
// worth discovering off the road: sun shards, slimes, deer and signposts.
// Each quest names its destination and the road waypoints the golden route
// ribbon draws, so the map, the ribbon and the journal always agree.

export const QUESTS = [
  {
    id: 'meet-mara', title: 'The Dark Beacon',
    text: 'Talk to Mara the lamp-keeper at Lantern Harbour.',
    target: { x: 700, y: 2020 }, place: 'Lantern Harbour',
    route: [[640, 2080], [700, 2020]],
    reward: 'Mara hands you the harbour lantern.',
  },
  {
    id: 'gather-shards', title: 'Five Sun Shards',
    text: 'Gather 5 sun shards scattered through market, farm and grove.',
    target: { x: 2140, y: 2080 }, place: 'Windmill Farm',
    route: [[700, 2020], [900, 1960], [1220, 1760], [1600, 1820], [2140, 2080]],
    reward: 'The shards hum in your satchel.',
  },
  {
    id: 'ring-pinewatch', title: 'Ring the Pinewatch Bell',
    text: 'Climb Pinewatch Tower and ring the watch bell (E).',
    target: { x: 900, y: 760 }, place: 'Pinewatch Tower',
    route: [[2140, 2080], [1600, 1820], [1220, 1640], [1120, 1280], [900, 760]],
    reward: 'Deer scatter. Something in the lake answers.',
  },
  {
    id: 'sunken-clapper', title: 'The Sunken Clapper',
    text: 'Sail Mirror Lake to the Sunken Bell Ruins and take the bronze clapper.',
    target: { x: 3060, y: 1760 }, place: 'Sunken Bell Ruins',
    route: [[900, 760], [700, 1400], [640, 2080], [760, 2540], [1700, 2640], [2580, 2560], [3060, 2180], [3060, 1760]],
    reward: 'The clapper is heavy, green and still warm.',
  },
  {
    id: 'light-beacon', title: 'Light the Beacon',
    text: 'Carry the clapper to Beacon Lighthouse and fit it (E).',
    target: { x: 3380, y: 620 }, place: 'Beacon Lighthouse',
    route: [[3060, 1760], [3220, 1500], [3300, 1000], [3380, 620]],
    reward: 'The beacon turns. The whole vale can see home.',
  },
  {
    id: 'festival', title: 'Lantern Festival',
    text: 'Return to Lantern Harbour for the festival.',
    target: { x: 640, y: 2080 }, place: 'Lantern Harbour',
    route: [[3380, 620], [3220, 1200], [3060, 1950], [2920, 2420], [2000, 2640], [900, 2560], [640, 2080]],
    reward: 'Paper lanterns rise over the bay. You did that.',
  },
  {
    id: 'free-roam', title: 'Keeper of the Vale',
    text: 'Free roam: find every shard, visit every landmark, sail anywhere.',
    target: null, place: 'Lantern Vale', route: [], reward: '',
  },
];

export const NPCS = [
  { id: 'mara', name: 'Mara · lamp-keeper', x: 700, y: 2020, coat: '#c94f6d', hat: '#ffd98a',
    lines: ['The beacon went dark the night the chapel bell sank.', 'Take my lantern. Gather sun shards, ring Pinewatch, then sail the lake.', 'The bronze clapper still sleeps in the ruins. Bring it home.'] },
  { id: 'pip', name: 'Pip · cartwright', x: 1300, y: 1580, coat: '#3e7cb1', hat: '#f4e3c1',
    lines: ['My wind-cart is by the stable. Press E to ride, E again to hop off.', 'Roads are faster than grass. Grass is faster than my cart in a headwind.'] },
  { id: 'sorrel', name: 'Sorrel · miller', x: 2080, y: 2000, coat: '#7a9e43', hat: '#ffe9a3',
    lines: ['Sun shards fall in the wheat like slow hail.', 'Five of them and the old bell-stone starts to sing.'] },
  { id: 'wren', name: 'Wren · watchkeeper', x: 960, y: 820, coat: '#5b8e7d', hat: '#b7e3a8',
    lines: ['Ring the tower bell and the lake listens back.', 'Mind the slimes in the grove. Swing your staff with Space.'] },
  { id: 'otto', name: 'Otto · ferryman', x: 560, y: 2160, coat: '#4361ee', hat: '#ffffff',
    lines: ['That sailboat is yours while the beacon is dark.', 'E to board at the dock. Sail south, then east along the coast to Mirror Lake.'] },
  { id: 'lumen', name: 'Keeper Lumen', x: 3320, y: 700, coat: '#f2c14e', hat: '#fff3b0',
    lines: ['Forty years I have polished a dark lamp.', 'Fit the clapper, child, and let the vale see itself.'] },
];

// 24 sun shards: five are easy (the quest), the rest reward detours.
export const SHARD_SPOTS = [
  [1180, 1700], [1360, 1560], [1960, 2140], [2280, 1960], [1620, 1140],
  [820, 900], [1040, 640], [700, 1500], [480, 1880], [1500, 1420],
  [1820, 760], [2050, 520], [2350, 800], [2600, 470], [2820, 1180],
  [3060, 1560], [3300, 2180], [3200, 900], [2450, 1450], [2300, 2440],
  [1760, 2320], [1080, 2240], [360, 1280], [2980, 420],
];

export const SIGNPOSTS = [
  { x: 900, y: 1960, text: '← Harbour · Market →' },
  { x: 1220, y: 1500, text: '↑ Pinewatch · Farm ↓' },
  { x: 2560, y: 960, text: 'Crystal Hollow · Lighthouse →' },
  { x: 2600, y: 2280, text: 'Mirror Lake shore — boats only beyond' },
];

export function freshSlimes() {
  const dens = [[1620, 1080], [3060, 1760], [2480, 720], [900, 760]];
  const out = [];
  dens.forEach(([cx, cy], d) => {
    for (let i = 0; i < 3; i++) {
      out.push({
        x: cx + Math.cos(i * 2.1 + d) * 190, y: cy + Math.sin(i * 2.1 + d) * 150,
        homeX: cx, homeY: cy, hp: 3, phase: i * 1.7 + d, hurt: 0, alive: true,
      });
    }
  });
  return out;
}

export function freshDeer() {
  return [[1500, 980], [1760, 1180], [760, 560], [1100, 560], [2060, 900], [520, 1420]]
    .map(([x, y], i) => ({ x, y, homeX: x, homeY: y, phase: i * 2.3, dir: i, graze: 0 }));
}
