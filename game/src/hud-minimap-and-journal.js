// Everything that frames the world: the quest journal card, hearts and
// satchel, the compass, the live minimap (terrain, route, landmarks, you),
// the full parchment map, dialogue, district banners and the title screen.
// The minimap terrain is pre-rendered once from the same biome function the
// ground uses, so the map always matches the world.

import { WORLD, ROADS, RIVER, LANDMARKS, biomeAt, isWater, trimmedRoute } from './world-map-and-landmarks.js';

const MAP_TINT = {
  meadow: '#8fd45e', pinewood: '#4e9a51', grove: '#7ecb82', farm: '#c2e07a',
  shore: '#eed9a4', ember: '#a07a66', water: '#2e86ab',
};

let terrainCache = null;
export function mapTerrain() {
  if (terrainCache) return terrainCache;
  const c = document.createElement('canvas');
  c.width = 380; c.height = 280;
  const g = c.getContext('2d');
  for (let y = 0; y < 280; y += 4) {
    for (let x = 0; x < 380; x += 4) {
      g.fillStyle = MAP_TINT[biomeAt(x * 10 + 5, y * 10 + 5)];
      g.fillRect(x, y, 4, 4);
    }
  }
  g.strokeStyle = '#c9a86a'; g.lineWidth = 3; g.lineCap = 'round';
  for (const road of ROADS) {
    g.beginPath();
    road.forEach(([x, y], i) => (i ? g.lineTo(x / 10, y / 10) : g.moveTo(x / 10, y / 10)));
    g.stroke();
  }
  g.strokeStyle = '#48cae4'; g.lineWidth = 5;
  g.beginPath();
  RIVER.forEach(([x, y], i) => (i ? g.lineTo(x / 10, y / 10) : g.moveTo(x / 10, y / 10)));
  g.stroke();
  terrainCache = c;
  return c;
}

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(16,34,43,0.82)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function drawMinimap(ctx, state, view, t) {
  const w = 252, h = 186, x = view.w - w - 18, y = 18;
  panel(ctx, x - 8, y - 8, w + 16, h + 42, 18);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  ctx.drawImage(mapTerrain(), x, y, w, h);
  const sx = (wx) => x + (wx / WORLD.w) * w, sy = (wy) => y + (wy / WORLD.h) * h;
  // Golden route on the minimap too.
  const quest = state.quest;
  if (quest && quest.route.length > 1) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    trimmedRoute(state.player, quest.route).forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry))));
    ctx.stroke(); ctx.setLineDash([]);
    const [tx, ty] = quest.route[quest.route.length - 1];
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(sx(tx), sy(ty), 6 + Math.sin(t * 4) * 1.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    const found = state.discovered.has(lm.id);
    ctx.fillStyle = found ? lm.tint : 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), found ? 4.5 : 3, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(16,34,43,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (state.waypoint) {
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⚑', sx(state.waypoint.x), sy(state.waypoint.y) + 4);
  }
  // You: a white arrow with a soft pulse.
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(px, py, 11 + Math.sin(t * 3) * 2.5, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#10222b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffe9c9'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('LANTERN VALE · M = full map', x + 2, y + h + 26);
  return { x, y, w, h };
}

export function drawJournal(ctx, state, view, t) {
  const quest = state.quest;
  panel(ctx, 18, 18, 392, 148);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 15px system-ui';
  ctx.fillText(`✦ QUEST ${Math.min(state.questIndex + 1, 6)}/6 · ${quest.place.toUpperCase()}`, 38, 48);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(quest.title, 38, 80);
  ctx.fillStyle = '#d9ecf5'; ctx.font = '16px system-ui';
  wrapText(ctx, quest.text, 38, 106, 352, 21);
  if (quest.target) {
    const d = Math.round(Math.hypot(state.player.x - quest.target.x, state.player.y - quest.target.y) / 10);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 16px system-ui';
    ctx.fillText(`◆ ${d} m — follow the golden ribbon`, 38, 152);
  }
  // Hearts, stamina, satchel.
  panel(ctx, 18, 178, 392, 54);
  for (let i = 0; i < 5; i++) {
    ctx.font = '24px system-ui';
    ctx.fillStyle = i < state.hearts ? '#ff5964' : 'rgba(255,255,255,0.25)';
    ctx.fillText('♥', 36 + i * 30, 214);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.roundRect(196, 200, 92, 11, 6); ctx.fill();
  ctx.fillStyle = '#95d5b2';
  ctx.beginPath(); ctx.roundRect(196, 200, 92 * state.stamina, 11, 6); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px system-ui';
  ctx.fillText(`◆ ${state.shardCount}/24`, 290, 214);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui'; ctx.fillText(`● ${state.coins}`, 362, 214);
  // Compass with landmark ticks.
  const cw = 340, cx = view.w / 2 - cw / 2;
  panel(ctx, cx, 14, cw, 40, 20);
  ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
  const dirs = [['W', -Math.PI], ['N', -Math.PI / 2], ['E', 0], ['S', Math.PI / 2]];
  for (const [label, a] of dirs) {
    let rel = a - state.player.angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.15) {
      ctx.fillStyle = label === 'N' ? '#ffd23f' : '#ffffff';
      ctx.fillText(label, view.w / 2 + rel * 130, 40);
    }
  }
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.moveTo(view.w / 2 - 7, 16); ctx.lineTo(view.w / 2 + 7, 16); ctx.lineTo(view.w / 2, 27); ctx.closePath(); ctx.fill();
  // Clock: sun and moon on a little arc.
  const day = state.timeOfDay;
  ctx.fillStyle = '#ffe9c9'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'right';
  const hh = Math.floor(day * 24), mm = Math.floor((day * 24 - hh) * 60);
  ctx.fillText(`${day > 0.25 && day < 0.78 ? '☀' : '☾'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, view.w - 24, view.h - 58);
  // Controls strip.
  panel(ctx, 18, view.h - 52, 760, 38, 19);
  ctx.fillStyle = '#d9ecf5'; ctx.font = '15px system-ui'; ctx.textAlign = 'left';
  const mode = state.player.mode === 'boat' ? '⛵ Sailing — WASD steer · E step ashore at a dock'
    : state.player.mode === 'cart' ? '🛒 Wind-cart — WASD drive · E hop off'
    : 'WASD walk · Shift sprint · E talk / board · Space swing · M map · wheel zoom · click: waypoint';
  ctx.fillText(mode, 38, view.h - 28);
  if (state.toast && state.toast.until > t) {
    ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(state.toast.text).width + 44;
    panel(ctx, view.w / 2 - wdt / 2, view.h - 118, wdt, 44, 22);
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(state.toast.text, view.w / 2, view.h - 90);
  }
  if (state.banner && state.banner.until > t) {
    const a = Math.min(1, (state.banner.until - t) / 0.8);
    ctx.save(); ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 38px Georgia, serif';
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12;
    ctx.fillText(state.banner.title, view.w / 2, 116);
    ctx.font = 'italic 19px Georgia, serif'; ctx.fillStyle = '#ffe9c9';
    ctx.fillText(state.banner.sub, view.w / 2, 144);
    ctx.restore();
  }
  if (state.dialogue) {
    const npc = state.dialogue;
    panel(ctx, view.w / 2 - 430, view.h - 216, 860, 132);
    ctx.fillStyle = npc.coat;
    ctx.beginPath(); ctx.arc(view.w / 2 - 362, view.h - 150, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(view.w / 2 - 362, view.h - 166, 19, 0, 7); ctx.fill();
    ctx.fillStyle = npc.hat;
    ctx.beginPath(); ctx.ellipse(view.w / 2 - 362, view.h - 182, 27, 8, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.roundRect(view.w / 2 - 378, view.h - 206, 32, 25, [10, 10, 0, 0]); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 19px system-ui';
    ctx.fillText(npc.name, view.w / 2 - 306, view.h - 178);
    ctx.fillStyle = '#ffffff'; ctx.font = '19px Georgia, serif';
    wrapText(ctx, npc.lines[npc.line], view.w / 2 - 306, view.h - 146, 680, 26);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(npc.line + 1 < npc.lines.length ? 'E ▸' : 'E ✕', view.w / 2 + 404, view.h - 100);
  }
  if (state.interactHint && !state.dialogue) {
    ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(state.interactHint).width + 70;
    panel(ctx, view.w / 2 - wdt / 2, view.h - 168, wdt, 46, 23);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.roundRect(view.w / 2 - wdt / 2 + 12, view.h - 160, 30, 30, 8); ctx.fill();
    ctx.fillStyle = '#10222b'; ctx.fillText('E', view.w / 2 - wdt / 2 + 27, view.h - 138);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.fillText(state.interactHint, view.w / 2 - wdt / 2 + 54, view.h - 138);
  }
}

export function drawFullMap(ctx, state, view, t) {
  ctx.fillStyle = 'rgba(10,24,32,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(view.w - 120, (view.h - 200) * (WORLD.w / WORLD.h));
  const h = w * (WORLD.h / WORLD.w);
  const x = (view.w - w) / 2, y = (view.h - h) / 2 + 18;
  // Parchment frame.
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath(); ctx.roundRect(x - 26, y - 58, w + 52, h + 92, 22); ctx.fill();
  ctx.strokeStyle = '#b07d4f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x - 26, y - 58, w + 52, h + 92, 22); ctx.stroke();
  ctx.fillStyle = '#5d3a1e'; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Map of Lantern Vale', view.w / 2, y - 18);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  ctx.drawImage(mapTerrain(), x, y, w, h);
  const sx = (wx) => x + (wx / WORLD.w) * w, sy = (wy) => y + (wy / WORLD.h) * h;
  const quest = state.quest;
  if (quest && quest.route.length > 1) {
    ctx.strokeStyle = 'rgba(138,90,0,0.55)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    trimmedRoute(state.player, quest.route).forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.setLineDash([14, 11]);
    ctx.lineDashOffset = -t * 36;
    ctx.beginPath();
    trimmedRoute(state.player, quest.route).forEach(([rx, ry], i) => (i ? ctx.lineTo(sx(rx), sy(ry)) : ctx.moveTo(sx(rx), sy(ry)))); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  for (const lm of LANDMARKS) {
    const found = state.discovered.has(lm.id);
    const lx = sx(lm.x), ly = sy(lm.y);
    ctx.fillStyle = found ? '#10222b' : 'rgba(16,34,43,0.45)';
    ctx.beginPath(); ctx.arc(lx, ly, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = lm.tint; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = '15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.fillText(found ? lm.icon : '?', lx, ly + 5);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = '#3a2a16';
    ctx.shadowColor = 'rgba(243,229,195,0.9)'; ctx.shadowBlur = 5;
    ctx.fillText(found ? lm.name : 'Undiscovered', lx, ly + 34);
    ctx.shadowBlur = 0;
  }
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.fillStyle = 'rgba(255,89,100,0.35)';
  ctx.beginPath(); ctx.arc(px, py, 18 + Math.sin(t * 3) * 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff5964'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 10, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5d3a1e'; ctx.font = 'bold 17px system-ui';
  const modeText = state.player.mode === 'boat' ? '⛵ You are sailing Mirror Lake'
    : state.player.mode === 'cart' ? '🛒 You are riding the wind-cart' : '🧭 You are on foot';
  ctx.fillText(`${modeText}   ·   ◆ ${state.shardCount}/24 shards   ·   ✦ ${state.discovered.size}/9 landmarks   ·   M / Esc close · click sets a waypoint`, view.w / 2, y + h + 28);
  return { x, y, w, h };
}

export function drawTitle(ctx, state, view, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(10,30,48,0.25)');
  grad.addColorStop(0.55, 'rgba(10,30,48,0.05)');
  grad.addColorStop(1, 'rgba(10,30,48,0.72)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  // Rising paper lanterns.
  for (let i = 0; i < 16; i++) {
    const lx = ((i * 173 + t * 22) % (view.w + 120)) - 60;
    const ly = view.h - ((t * 26 + i * 97) % (view.h * 0.85));
    ctx.fillStyle = ['rgba(255,210,63,0.9)', 'rgba(255,143,171,0.9)', 'rgba(144,224,239,0.9)'][i % 3];
    ctx.beginPath(); ctx.ellipse(lx, ly, 10, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 4, 7, 0, 0, 7); ctx.fill();
  }
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 24px system-ui';
  ctx.fillText('✦  A N   O P E N   W O R L D   A D V E N T U R E  ✦', view.w / 2, view.h * 0.30);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 96px Georgia, serif';
  ctx.fillText('Lantern Vale', view.w / 2, view.h * 0.30 + 104);
  ctx.font = 'italic 34px Georgia, serif'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText('— The Sunken Bell —', view.w / 2, view.h * 0.30 + 158);
  ctx.shadowBlur = 0;
  ctx.font = '20px system-ui'; ctx.fillStyle = '#eaf6fb';
  ctx.fillText('Walk, ride the wind-cart and sail Mirror Lake between nine landmarks.', view.w / 2, view.h * 0.30 + 208);
  ctx.fillText('Follow the golden ribbon, gather sun shards, and relight the beacon.', view.w / 2, view.h * 0.30 + 238);
  const pulse = 1 + Math.sin(t * 3.2) * 0.03;
  ctx.save(); ctx.translate(view.w / 2, view.h * 0.78); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.roundRect(-190, -34, 380, 68, 34); ctx.fill();
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-190, -34, 380, 68, 34); ctx.stroke();
  ctx.fillStyle = '#3a2a00'; ctx.font = 'bold 27px system-ui';
  ctx.fillText('▶  Begin the crossing', 0, 10);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '16px system-ui';
  ctx.fillText('WASD / arrows move · E talk & board · Space swing · M map · Enter or click to start', view.w / 2, view.h * 0.78 + 74);
}

export function drawEnding(ctx, state, view, t) {
  ctx.fillStyle = 'rgba(10,24,48,0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  for (let i = 0; i < 42; i++) {
    const lx = ((i * 211 + Math.sin(i * 7) * 60 + view.w) % view.w);
    const ly = view.h - ((t * 34 + i * 83) % (view.h + 80)) + 40;
    ctx.fillStyle = ['#ffd23f', '#ff8fab', '#90e0ef', '#95d5b2'][i % 4];
    ctx.beginPath(); ctx.ellipse(lx, ly, 11, 15, Math.sin(t + i) * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,248,220,0.95)';
    ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 8, 0, 0, 7); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 22px system-ui';
  ctx.fillText('✦  T H E   B E A C O N   B U R N S   A G A I N  ✦', view.w / 2, view.h * 0.34);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('Lantern Festival', view.w / 2, view.h * 0.34 + 84);
  ctx.font = '22px system-ui'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText(`◆ ${state.shardCount}/24 sun shards · ✦ ${state.discovered.size}/9 landmarks · ● ${state.coins} coins`, view.w / 2, view.h * 0.34 + 132);
  ctx.fillText('The vale is yours to roam. Press Enter to keep exploring.', view.w / 2, view.h * 0.34 + 168);
  ctx.shadowBlur = 0;
}

export { isWater };
