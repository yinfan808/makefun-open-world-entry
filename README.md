# Lantern Vale — The Sunken Bell

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yinfan808/makefun-open-world-entry/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yinfan808/makefun-open-world-entry/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world adventure in plain static files — no build step, no
network requests, everything it loads lives under `game/`.

The beacon of Lantern Vale went dark the night the chapel bell sank in
Mirror Lake. You are the new lamp-keeper: walk the roads, ride Pip's
wind-cart and sail the southern sea into the lake, crossing between nine
landmarks — Lantern Harbour, Bramble Market, Windmill Farm, Pinewatch
Tower, Moonmoth Grove, Ember Peak, Crystal Hollow, the Sunken Bell Ruins
and Beacon Lighthouse. A golden route ribbon and a live minimap (M for the
full parchment map) always show the way; six quests carry you from Mara's
lantern to the bronze clapper and the relit beacon, with 24 sun shards,
slimes, deer, a day-night cycle, rain and synthesized harp music along
the way.

An entry in the [make.fun open world game competition](https://make.fun/bounty/best-open-world-game-20261224-0000).

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # http://localhost:8080
```

- Move: WASD / arrows (or hold the mouse); Shift to sprint
- E: talk, board the sailboat or wind-cart, ring bells, take the clapper
- Space: swing your lantern staff at slimes
- M: full map (click to set a waypoint) · wheel: zoom · 0: mute

## Layout

- `game/` — the playable game (`index.html` + ES modules under `src/`:
  `world-map-and-landmarks.js` geography, `quests-npcs-and-discovery.js`
  the quest chain, `decor-and-colliders.js` planted world,
  `render-world-and-landmarks.js` all drawing,
  `hud-minimap-and-journal.js` map and journal, `audio-synth.js` WebAudio,
  `main.js` game direction)
- `screenshots/` — frames of the game running (first by name is the cover)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `shots.json` — the deterministic scenes the screenshots were taken from
