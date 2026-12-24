// Lantern Vale — The Sunken Bell. An open-world crossing in one canvas:
// walk the roads, ride Pip's wind-cart, sail Mirror Lake, follow the golden
// route ribbon through six quests, and relight the beacon. This file is the
// game director: input, movement and collision, quest logic, creatures,
// day cycle and weather, camera, and the depth-sorted render pass.

import { WORLD, LANDMARKS, isWater, onDock, onBridge, biomeAt, distToPolyline, ROADS } from './world-map-and-landmarks.js';
import { buildDecor } from './decor-and-colliders.js';
import { QUESTS, NPCS, SHARD_SPOTS, freshSlimes, freshDeer } from './quests-npcs-and-discovery.js';
import {
  drawGround, drawRoadsAndRoute, drawDecorItem, drawHouse, drawStall, drawLandmark,
  drawShardsAndSigns, drawPerson, drawBoat, drawCart, drawSlime, drawDeer, HOUSES, STALLS,
} from './render-world-and-landmarks.js';
import { drawMinimap, drawJournal, drawFullMap, drawTitle, drawEnding } from './hud-minimap-and-journal.js';
import { ensureAudio, sfx, updateHarp, toggleMute, isMuted } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const decor = buildDecor();
const state = {
  started: false, finished: false, mapOpen: false, t: 0,
  player: { x: 640, y: 2140, angle: -Math.PI / 2, dir: 1, walk: 0, mode: 'foot', vx: 0, vy: 0 },
  boat: { x: 500, y: 2280, angle: 0.9, speed: 0 },
  cart: { x: 1420, y: 1680, angle: 0, speed: 0, wheel: 0 },
  questIndex: 0, hearts: 5, stamina: 1, coins: 0,
  shards: SHARD_SPOTS.map(() => false), shardCount: 0,
  discovered: new Set(['harbour']), dialogue: null,
  slimes: freshSlimes(), deer: freshDeer(),
  timeOfDay: 0.36, weather: 'clear', weatherTimer: 90,
  bellSwing: 0, clapperTaken: false, beaconLit: false,
  banner: null, toast: null, waypoint: null, interactHint: '',
  swing: 0, swingCd: 0, hurtCd: 0, zoom: 1, mapRect: null, minimapRect: null,
  birds: Array.from({ length: 14 }, (_, i) => ({ x: (i * 613) % WORLD.w, y: (i * 389) % WORLD.h, phase: i * 1.3 })),
  fireflies: Array.from({ length: 40 }, (_, i) => ({ x: 1620 + Math.cos(i * 2.4) * (120 + (i % 7) * 46), y: 1080 + Math.sin(i * 2.4) * (90 + (i % 5) * 40), phase: i })),
};
Object.defineProperty(state, 'quest', { get() { return QUESTS[this.questIndex]; } });

const keys = new Set();
let mouse = { x: 0, y: 0, down: false };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
}
addEventListener('resize', resize);
resize();
const view = () => ({ w: canvas.width / state.zoom, h: canvas.height / state.zoom });

function toast(text, secs = 3.4) { state.toast = { text, until: state.t + secs }; }
function banner(title, sub, secs = 3.6) { state.banner = { title, sub, until: state.t + secs }; }

function advanceQuest() {
  const done = QUESTS[state.questIndex];
  if (done.reward) toast(`✦ ${done.reward}`, 4.6);
  sfx.quest();
  state.questIndex = Math.min(state.questIndex + 1, QUESTS.length - 1);
  if (state.quest.id === 'gather-shards' && state.shardCount >= 5) { advanceQuest(); return; }
  if (state.quest.id === 'festival') { /* sailing home */ }
  if (state.questIndex >= QUESTS.length - 1 && done.id === 'festival') {
    state.finished = true;
  }
  statusEl.textContent = `Quest: ${state.quest.title}. ${state.quest.text}`;
}

// ---- movement & collision -------------------------------------------------
function blocked(x, y, mode) {
  if (x < 50 || y < 50 || x > WORLD.w - 50 || y > WORLD.h - 50) return true;
  const water = isWater(x, y) && !onDock(x, y) && !onBridge(x, y);
  if (mode === 'boat') {
    if (!isWater(x, y) && !onDock(x, y)) return true;
    return decor.colliders.some((c) => Math.hypot(x - c.x, y - c.y) < c.r * 0.6);
  }
  if (water) return true;
  for (const c of decor.colliders) {
    if (Math.hypot(x - c.x, y - c.y) < c.r * 0.72 + 12) return true;
  }
  return false;
}

function movePlayer(dt) {
  const p = state.player;
  let ix = 0, iy = 0;
  if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
  if (keys.has('arrowright') || keys.has('d')) ix += 1;
  if (keys.has('arrowup') || keys.has('w')) iy -= 1;
  if (keys.has('arrowdown') || keys.has('s')) iy += 1;
  if (mouse.down && p.mode === 'foot' && !state.mapOpen) {
    const v = view();
    const dx = mouse.x / state.zoom - v.w / 2, dy = mouse.y / state.zoom - v.h / 2;
    if (Math.hypot(dx, dy) > 40) { ix = dx / Math.hypot(dx, dy); iy = dy / Math.hypot(dx, dy); }
  }
  const moving = ix !== 0 || iy !== 0;
  const onRoad = ROADS.some((r) => distToPolyline(p.x, p.y, r) < 30);
  let speed = 0;
  if (p.mode === 'foot') {
    const sprint = (keys.has('shift')) && state.stamina > 0.02;
    state.stamina = Math.max(0, Math.min(1, state.stamina + (sprint && moving ? -dt * 0.32 : dt * 0.22)));
    speed = (sprint ? 330 : 215) * (onRoad ? 1.18 : 1) * (biomeAt(p.x, p.y) === 'shore' ? 0.88 : 1);
    if (moving) {
      const len = Math.hypot(ix, iy);
      p.angle = Math.atan2(iy, ix);
      p.dir = ix < -0.1 ? -1 : ix > 0.1 ? 1 : p.dir;
      p.walk += dt * (sprint ? 13 : 10);
      const nx = p.x + (ix / len) * speed * dt, ny = p.y + (iy / len) * speed * dt;
      if (!blocked(nx, p.y, 'foot')) p.x = nx;
      if (!blocked(p.x, ny, 'foot')) p.y = ny;
    }
  } else {
    const vehicle = p.mode === 'boat' ? state.boat : state.cart;
    const maxSpeed = p.mode === 'boat' ? 380 : (onRoad ? 470 : 300);
    if (moving) {
      const target = Math.atan2(iy, ix);
      let turn = target - vehicle.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      vehicle.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, turn));
      vehicle.speed = Math.min(maxSpeed, vehicle.speed + dt * 260);
    } else {
      vehicle.speed = Math.max(0, vehicle.speed - dt * (p.mode === 'boat' ? 90 : 320));
    }
    const nx = vehicle.x + Math.cos(vehicle.angle) * vehicle.speed * dt;
    const ny = vehicle.y + Math.sin(vehicle.angle) * vehicle.speed * dt;
    let slid = false;
    if (!blocked(nx, vehicle.y, p.mode)) { vehicle.x = nx; slid = true; }
    if (!blocked(vehicle.x, ny, p.mode)) { vehicle.y = ny; slid = true; }
    if (!slid) vehicle.speed *= 0.4;
    if (p.mode === 'cart') vehicle.wheel += vehicle.speed * dt * 0.05;
    p.x = vehicle.x; p.y = vehicle.y; p.angle = vehicle.angle;
    p.dir = Math.cos(vehicle.angle) >= 0 ? 1 : -1;
  }
  return moving;
}

// ---- interaction ----------------------------------------------------------
function nearestInteract() {
  const p = state.player;
  if (p.mode === 'boat') {
    let shoreNear = onDock(p.x, p.y);
    for (let a = 0; a < Math.PI * 2 && !shoreNear; a += Math.PI / 8) {
      shoreNear = !isWater(p.x + Math.cos(a) * 130, p.y + Math.sin(a) * 130);
    }
    return shoreNear ? { kind: 'leave-boat', label: 'Step ashore' } : null;
  }
  if (p.mode === 'cart') return { kind: 'leave-cart', label: 'Hop off the wind-cart' };
  if (state.quest.id === 'ring-pinewatch' && Math.hypot(p.x - 900, p.y - 760) < 170) return { kind: 'bell', label: 'Ring the Pinewatch bell 🔔' };
  if (state.quest.id === 'sunken-clapper' && !state.clapperTaken && Math.hypot(p.x - 3060, p.y - 1826) < 170) return { kind: 'clapper', label: 'Take the bronze clapper' };
  if (state.quest.id === 'light-beacon' && Math.hypot(p.x - 3380, p.y - 620) < 210) return { kind: 'beacon', label: 'Fit the clapper & light the beacon ✦' };
  if (Math.hypot(p.x - state.boat.x, p.y - state.boat.y) < 175) return { kind: 'board-boat', label: 'Board the sailboat ⛵' };
  if (Math.hypot(p.x - state.cart.x, p.y - state.cart.y) < 125) return { kind: 'board-cart', label: 'Ride the wind-cart 🛒' };
  for (const npc of NPCS) {
    if (Math.hypot(p.x - npc.x, p.y - npc.y) < 92) return { kind: 'npc', npc, label: `Talk to ${npc.name.split(' ·')[0]}` };
  }
  return null;
}

function interact() {
  ensureAudio();
  if (state.dialogue) {
    const npc = state.dialogue;
    npc.line += 1;
    if (npc.line >= npc.lines.length) {
      state.dialogue = null;
      if (npc.id === 'mara') { state.hearts = 5; toast('♥ Mara tops up your lantern — and your hearts.'); }
      if (npc.id === 'mara' && state.quest.id === 'meet-mara') advanceQuest();
    }
    return;
  }
  const act = nearestInteract();
  if (!act) return;
  const p = state.player;
  if (act.kind === 'npc') { state.dialogue = { ...act.npc, line: 0 }; }
  else if (act.kind === 'board-boat') { p.mode = 'boat'; state.boat.speed = 0; p.x = state.boat.x; p.y = state.boat.y; sfx.splash(); toast('⛵ Under sail! WASD to steer — south, then east along the coast.'); }
  else if (act.kind === 'leave-boat') {
    p.mode = 'foot';
    // Step onto the nearest dry point beside the boat.
    state.boat.speed = 0;
    outer: for (let r = 60; r < 175; r += 18) {
      for (let a = 0; a < Math.PI * 2; a += 0.4) {
        const x = state.boat.x + Math.cos(a) * r, y = state.boat.y + Math.sin(a) * r;
        if (!isWater(x, y) && !blocked(x, y, 'foot')) { p.x = x; p.y = y; break outer; }
      }
    }
    sfx.splash();
  }
  else if (act.kind === 'board-cart') { p.mode = 'cart'; state.cart.speed = 0; p.x = state.cart.x; p.y = state.cart.y; toast('🛒 The sail catches the wind. Roads are fastest!'); }
  else if (act.kind === 'leave-cart') {
    p.mode = 'foot'; state.cart.speed = 0;
    outer2: for (let r = 56; r < 150; r += 16) {
      for (let a = 0; a < Math.PI * 2; a += 0.4) {
        const x = state.cart.x + Math.cos(a) * r, y = state.cart.y + Math.sin(a) * r;
        if (!blocked(x, y, 'foot')) { p.x = x; p.y = y; break outer2; }
      }
    }
  }
  else if (act.kind === 'bell') { state.bellSwing = 1; sfx.bell(); banner('🔔 Pinewatch rings', 'Across the lake, something ancient answers.'); advanceQuest(); }
  else if (act.kind === 'clapper') { state.clapperTaken = true; sfx.bell(); banner('The Bronze Clapper', 'Heavy, green and still warm from the deep.'); advanceQuest(); }
  else if (act.kind === 'beacon') {
    state.beaconLit = true; sfx.bell();
    banner('✦ The Beacon Burns', 'Forty years of dark, ended by a crossing.');
    advanceQuest();
  }
}

function swing() {
  if (state.swingCd > 0 || state.player.mode !== 'foot') return;
  state.swing = 1; state.swingCd = 0.42;
  sfx.swing();
  for (const slime of state.slimes) {
    if (!slime.alive) continue;
    const d = Math.hypot(slime.x - state.player.x, slime.y - state.player.y);
    if (d < 118) {
      slime.hp -= 1; slime.hurt = 0.35;
      const a = Math.atan2(slime.y - state.player.y, slime.x - state.player.x);
      slime.x += Math.cos(a) * 54; slime.y += Math.sin(a) * 54;
      sfx.hit();
      if (slime.hp <= 0) {
        slime.alive = false; state.coins += 3;
        toast('💚 Slime splatted! +3 coins. It will re-form by morning.');
        setTimeout(() => { slime.alive = true; slime.hp = 3; slime.x = slime.homeX; slime.y = slime.homeY; }, 45000);
      }
    }
  }
}

// ---- world simulation -----------------------------------------------------
function update(dt) {
  state.t += dt;
  if (!state.started) {
    // Title backdrop: a slow harbour pan.
    state.player.x = 640 + Math.sin(state.t * 0.07) * 260;
    state.player.y = 1980 + Math.cos(state.t * 0.05) * 120;
    return;
  }
  state.timeOfDay = (state.timeOfDay + dt / 420) % 1; // a vale day in 7 minutes
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 70 + Math.random() * 70;
    state.weather = state.weather === 'rain' ? 'clear' : (Math.random() < 0.4 ? 'rain' : 'clear');
    if (state.weather === 'rain') toast('🌧 A soft vale rain. The lanterns shine brighter.');
  }
  state.bellSwing = Math.max(0, state.bellSwing - dt * 0.14);
  state.swing = Math.max(0, state.swing - dt * 4.5);
  state.swingCd = Math.max(0, state.swingCd - dt);
  state.hurtCd = Math.max(0, state.hurtCd - dt);
  updateHarp(dt, true);

  if (!state.dialogue && !state.mapOpen) movePlayer(dt);
  const p = state.player;

  // Sun shards.
  SHARD_SPOTS.forEach(([sx, sy], i) => {
    if (!state.shards[i] && Math.hypot(p.x - sx, p.y - sy) < 56) {
      state.shards[i] = true; state.shardCount += 1;
      sfx.pickup(state.shardCount);
      toast(`◆ Sun shard ${state.shardCount}/24${state.quest.id === 'gather-shards' ? ` — quest ${Math.min(state.shardCount, 5)}/5` : ''}`);
      if (state.quest.id === 'gather-shards' && state.shardCount >= 5) advanceQuest();
    }
  });
  // Landmark discovery.
  for (const lm of LANDMARKS) {
    if (!state.discovered.has(lm.id) && Math.hypot(p.x - lm.x, p.y - lm.y) < 330) {
      state.discovered.add(lm.id);
      banner(`${lm.icon} ${lm.name}`, lm.blurb);
      sfx.discover(); state.coins += 2;
    }
  }
  // Festival homecoming.
  if (state.quest.id === 'festival' && Math.hypot(p.x - 640, p.y - 2080) < 200) {
    advanceQuest();
  }
  // Slimes hop toward you; deer flee or graze.
  for (const slime of state.slimes) {
    if (!slime.alive) continue;
    slime.hurt = Math.max(0, slime.hurt - dt);
    const d = Math.hypot(p.x - slime.x, p.y - slime.y);
    const hop = Math.max(0, Math.sin(state.t * 5 + slime.phase)) * 130;
    if (d < 340 && d > 46 && p.mode === 'foot') {
      const a = Math.atan2(p.y - slime.y, p.x - slime.x);
      slime.x += Math.cos(a) * hop * dt; slime.y += Math.sin(a) * hop * dt;
    } else if (d >= 340) {
      const a = Math.atan2(slime.homeY - slime.y, slime.homeX - slime.x);
      slime.x += Math.cos(a) * 26 * dt; slime.y += Math.sin(a) * 26 * dt;
    }
    if (d < 52 && state.hurtCd <= 0 && p.mode === 'foot' && !state.dialogue && !state.mapOpen) {
      state.hurtCd = 1.1; state.hearts -= 1; sfx.hurt();
      const a = Math.atan2(p.y - slime.y, p.x - slime.x);
      p.x += Math.cos(a) * 66; p.y += Math.sin(a) * 66;
      if (state.hearts <= 0) {
        state.hearts = 5; p.x = 640; p.y = 2140; p.mode = 'foot';
        state.dialogue = null; state.mapOpen = false;
        state.boat.x = 500; state.boat.y = 2280; state.boat.angle = 0.9; state.boat.speed = 0;
        state.cart.x = 1420; state.cart.y = 1680; state.cart.speed = 0;
        banner('Mara fishes you out', '“The vale is kind. Your boat is back at the dock.”');
      } else toast(`💔 Ouch! ${state.hearts} hearts left — Space to swing back.`);
    }
  }
  for (const deer of state.deer) {
    const d = Math.hypot(p.x - deer.x, p.y - deer.y);
    deer.moving = d < 260;
    deer.graze = d >= 260 ? 1 : 0;
    if (deer.moving) {
      const a = Math.atan2(deer.y - p.y, deer.x - p.x);
      deer.dir = a;
      deer.x += Math.cos(a) * 240 * dt; deer.y += Math.sin(a) * 240 * dt;
      if (isWater(deer.x, deer.y)) { deer.x -= Math.cos(a) * 480 * dt; deer.y -= Math.sin(a) * 480 * dt; }
    } else {
      deer.dir += Math.sin(state.t * 0.4 + deer.phase) * dt * 0.3;
      deer.x += Math.cos(deer.dir) * 14 * dt; deer.y += Math.sin(deer.dir) * 14 * dt;
      if (Math.hypot(deer.x - deer.homeX, deer.y - deer.homeY) > 320) deer.dir = Math.atan2(deer.homeY - deer.y, deer.homeX - deer.x);
    }
  }
  for (const bird of state.birds) {
    bird.x += dt * 46; bird.y += Math.sin(state.t + bird.phase) * dt * 22;
    if (bird.x > WORLD.w + 80) { bird.x = -80; bird.y = (bird.phase * 613) % WORLD.h; }
  }
  const act = state.dialogue ? null : nearestInteract();
  state.interactHint = act ? act.label : '';
  if (state.waypoint && Math.hypot(p.x - state.waypoint.x, p.y - state.waypoint.y) < 60) {
    state.waypoint = null; toast('⚑ Waypoint reached.');
  }
}

// ---- rendering ------------------------------------------------------------
function nightAmount() {
  const d = state.timeOfDay;
  // 0.30 sunrise, 0.55 noon, 0.78 sunset, deep night around 0.0.
  if (d > 0.32 && d < 0.74) return 0;
  if (d >= 0.74 && d < 0.84) return (d - 0.74) / 0.10;
  if (d > 0.22 && d <= 0.32) return (0.32 - d) / 0.10;
  return 1;
}

function render() {
  const v = view();
  const p = state.player;
  const cam = {
    x: Math.max(-160, Math.min(WORLD.w - v.w + 160, p.x - v.w / 2)),
    y: Math.max(-160, Math.min(WORLD.h - v.h + 160, p.y - v.h / 2)),
  };
  ctx.setTransform(state.zoom, 0, 0, state.zoom, 0, 0);
  ctx.fillStyle = '#1d5f7a'; ctx.fillRect(0, 0, v.w, v.h);
  drawGround(ctx, cam, v, state.t);
  drawRoadsAndRoute(ctx, cam, state, state.t);
  drawShardsAndSigns(ctx, cam, state, state.t);

  // Depth-sorted world: decor, houses, stalls, landmarks, creatures, you.
  const drawables = [];
  for (const item of decor.items) {
    if (item.x > cam.x - 160 && item.x < cam.x + v.w + 160 && item.y > cam.y - 200 && item.y < cam.y + v.h + 200) {
      drawables.push({ y: item.y, draw: () => drawDecorItem(ctx, item, cam, state.t, nightAmount()) });
    }
  }
  for (const house of HOUSES) drawables.push({ y: house.y + house.h / 2, draw: () => drawHouse(ctx, house, cam, nightAmount()) });
  for (const stall of STALLS) drawables.push({ y: stall.y + 30, draw: () => drawStall(ctx, stall, cam) });
  for (const lm of LANDMARKS) {
    const baseY = lm.id === 'peak' ? lm.y + 170 : lm.id === 'lighthouse' ? lm.y + 110 : lm.y + 66;
    drawables.push({ y: baseY, draw: () => drawLandmark(ctx, lm, cam, state, state.t) });
  }
  for (const npc of NPCS) {
    drawables.push({
      y: npc.y,
      draw: () => drawPerson(ctx, npc.x - cam.x, npc.y - cam.y, {
        coat: npc.coat, hat: npc.hat, dir: Math.sin(state.t * 0.6 + npc.x) > 0 ? 1 : -1,
        walk: 0, name: npc.name, lantern: npc.id === 'mara', t: state.t,
      }),
    });
  }
  for (const deer of state.deer) drawables.push({ y: deer.y, draw: () => drawDeer(ctx, deer, cam, state.t) });
  for (const slime of state.slimes) if (slime.alive) drawables.push({ y: slime.y, draw: () => drawSlime(ctx, slime, cam, state.t) });
  if (p.mode !== 'boat') drawables.push({ y: state.boat.y, draw: () => drawBoat(ctx, state.boat, cam, state.t, false) });
  else drawables.push({ y: state.boat.y + 30, draw: () => drawBoat(ctx, state.boat, cam, state.t, true) });
  if (p.mode !== 'cart') drawables.push({ y: state.cart.y, draw: () => drawCart(ctx, state.cart, cam, state.t, false) });
  else drawables.push({ y: state.cart.y + 30, draw: () => drawCart(ctx, state.cart, cam, state.t, true) });
  if (p.mode === 'foot') {
    drawables.push({
      y: p.y,
      draw: () => {
        drawPerson(ctx, p.x - cam.x, p.y - cam.y, {
          coat: '#e07a5f', hat: '#ffd98a', dir: p.dir, walk: p.walk, lantern: true, t: state.t,
        });
        if (state.swing > 0) {
          const a = p.angle + (1 - state.swing) * 2.2 - 1.1;
          ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - cam.x + Math.cos(a) * 30, p.y - cam.y - 44 + Math.sin(a) * 30);
          ctx.lineTo(p.x - cam.x + Math.cos(a) * 92, p.y - cam.y - 44 + Math.sin(a) * 92);
          ctx.stroke();
        }
      },
    });
  }
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.draw());

  // Birds, fireflies, rain, day-night wash.
  ctx.strokeStyle = 'rgba(30,50,60,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const bird of state.birds) {
    const bx = bird.x - cam.x, by = bird.y - cam.y;
    if (bx < -40 || by < -40 || bx > v.w + 40 || by > v.h + 40) continue;
    const flap = Math.sin(state.t * 9 + bird.phase) * 7;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
  const night = nightAmount();
  if (night > 0.15) {
    for (const f of state.fireflies) {
      const fx = f.x - cam.x + Math.sin(state.t * 1.7 + f.phase) * 26;
      const fy = f.y - cam.y + Math.cos(state.t * 1.3 + f.phase) * 18;
      if (fx < 0 || fy < 0 || fx > v.w || fy > v.h) continue;
      ctx.fillStyle = `rgba(255,240,160,${0.35 + Math.abs(Math.sin(state.t * 2 + f.phase)) * 0.6})`;
      ctx.beginPath(); ctx.arc(fx, fy, 3, 0, 7); ctx.fill();
    }
  }
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,225,245,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 173 + state.t * 320) % (v.w + 60)) - 30;
      const ry = ((i * 271 + state.t * 640) % (v.h + 60)) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22);
    }
    ctx.stroke();
  }
  if (night > 0) {
    const dusk = state.timeOfDay > 0.7 && state.timeOfDay < 0.88;
    ctx.fillStyle = dusk ? `rgba(255,120,60,${night * 0.16})` : `rgba(10,18,54,${night * 0.42})`;
    ctx.fillRect(0, 0, v.w, v.h);
    // Your lantern cuts a warm hole in the dark.
    const g = ctx.createRadialGradient(p.x - cam.x, p.y - cam.y - 30, 30, p.x - cam.x, p.y - cam.y - 30, 330);
    g.addColorStop(0, `rgba(255,200,110,${night * 0.30})`);
    g.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const hud = { w: canvas.width, h: canvas.height };
  if (!state.started) { drawTitle(ctx, state, hud, state.t); return; }
  drawJournal(ctx, state, hud, state.t);
  state.minimapRect = drawMinimap(ctx, state, hud, state.t);
  if (state.mapOpen) state.mapRect = drawFullMap(ctx, state, hud, state.t);
  if (state.finished) drawEnding(ctx, state, hud, state.t);
  // Speaker button.
  ctx.fillStyle = 'rgba(16,34,43,0.82)';
  ctx.beginPath(); ctx.roundRect(hud.w - 64, hud.h - 116, 46, 46, 14); ctx.fill();
  ctx.font = '24px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(isMuted() ? '🔇' : '🔊', hud.w - 41, hud.h - 84);
}

// ---- input ----------------------------------------------------------------
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  ensureAudio();
  if (!state.started && (k === 'enter' || k === ' ')) { startGame(); return; }
  if (state.finished && k === 'enter') { state.finished = false; return; }
  keys.add(k === ' ' ? 'space' : k);
  if (k === 'shift') keys.add('shift');
  if (k === 'e') interact();
  if (k === ' ' || k === 'j') swing();
  if (k === 'm' || k === 'tab') { e.preventDefault(); state.mapOpen = !state.mapOpen; }
  if (k === 'escape') { state.mapOpen = false; state.dialogue = null; }
  if (k === '0') toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k === ' ' ? 'space' : k);
  if (k === 'shift') keys.delete('shift');
});
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const dpr = canvas.width / innerWidth;
  mouse = { x: e.clientX * dpr, y: e.clientY * dpr, down: true };
  if (!state.started) { startGame(); return; }
  if (state.finished) { state.finished = false; return; }
  if (mouse.x > canvas.width - 64 && mouse.y > canvas.height - 116) { toggleMute(); return; }
  if (state.mapOpen && state.mapRect) {
    const r = state.mapRect;
    if (mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h) {
      state.waypoint = { x: ((mouse.x - r.x) / r.w) * WORLD.w, y: ((mouse.y - r.y) / r.h) * WORLD.h };
      toast('⚑ Waypoint set on the map.');
      state.mapOpen = false;
    }
    return;
  }
  if (state.minimapRect) {
    const r = state.minimapRect;
    if (mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h) {
      state.waypoint = { x: ((mouse.x - r.x) / r.w) * WORLD.w, y: ((mouse.y - r.y) / r.h) * WORLD.h };
      toast('⚑ Waypoint set.');
      mouse.down = false;
      return;
    }
  }
});
addEventListener('pointermove', (e) => {
  const dpr = canvas.width / innerWidth;
  mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr;
});
addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.zoom = Math.max(0.62, Math.min(1.5, state.zoom * (e.deltaY < 0 ? 1.09 : 0.92)));
}, { passive: false });

function startGame() {
  if (state.started) return;
  state.started = true;
  state.player.x = 640; state.player.y = 2140; state.player.angle = -Math.PI / 2;
  banner('⚓ Lantern Harbour', 'Mara is waiting by the lamp-posts. Press E to talk.');
  statusEl.textContent = `Quest: ${state.quest.title}. ${state.quest.text}`;
}

// ---- deterministic screenshot scenes --------------------------------------
// ?shot=harbour|map|ruins|beacon stages the four story frames the entry
// screenshots were taken from; normal play never passes a shot parameter.
function stageShot(name) {
  state.started = true;
  state.weather = 'clear';
  state.hurtCd = 9999;
  if (name === 'harbour') {
    state.questIndex = 1; state.shardCount = 2; state.shards[4] = state.shards[7] = true;
    state.coins = 6; state.timeOfDay = 0.42; state.zoom = 0.85;
    state.player.x = 1060; state.player.y = 1830; state.player.angle = -0.5; state.player.dir = 1; state.player.walk = 2.2;
    state.discovered = new Set(['harbour', 'market']);
    banner('⌂ Bramble Market', 'Stalls, bunting and the wind-cart stable.');
  } else if (name === 'map') {
    state.questIndex = 3; state.shardCount = 9; state.coins = 18; state.timeOfDay = 0.5;
    state.player.mode = 'boat'; state.boat.x = 1700; state.boat.y = 2640; state.boat.angle = 0.1;
    state.player.x = 1700; state.player.y = 2640; state.player.angle = 0.1;
    state.discovered = new Set(['harbour', 'market', 'farm', 'tower', 'grove', 'crystal']);
    state.mapOpen = true;
  } else if (name === 'ruins') {
    state.questIndex = 3; state.shardCount = 11; state.coins = 24; state.timeOfDay = 0.76;
    state.player.x = 3160; state.player.y = 1965; state.player.angle = -0.9; state.player.dir = 1; state.player.walk = 1.4;
    state.boat.x = 2900; state.boat.y = 2010; state.boat.angle = -0.5; state.zoom = 0.85;
    state.discovered = new Set(['harbour', 'market', 'farm', 'tower', 'grove', 'crystal', 'ruins']);
    banner('🔔 Sunken Bell Ruins', 'A drowned chapel on an island in Mirror Lake.');
  } else if (name === 'beacon') {
    state.questIndex = 4; state.shardCount = 14; state.coins = 31; state.timeOfDay = 0.835;
    state.clapperTaken = true; state.beaconLit = true;
    state.boat.x = 3170; state.boat.y = 960; state.boat.angle = -0.85; state.zoom = 0.7;
    state.player.x = 3310; state.player.y = 790; state.player.angle = -1.2; state.player.dir = 1; state.player.walk = 1.2;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    banner('✦ Beacon Lighthouse', 'The great beacon, lit again at dusk.');
  }
  state.banner = state.banner ? { ...state.banner, until: 1e9 } : null;
  state.toast = null;
}
if (shot) stageShot(shot);

// Exposed for local play-testing only; the game itself never reads it.
window.__lanternVale = { state, interact, swing, startGame, stageShot };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
