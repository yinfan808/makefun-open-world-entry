// Drawing Lantern Vale: tiled biomes, animated water, dirt roads, the golden
// route ribbon, depth-sorted buildings and trees, and every landmark given a
// silhouette you can recognise from across the map. All procedural canvas —
// no image files, no network.

import { WORLD, ROADS, RIVER, LANDMARKS, DOCKS, BRIDGES, biomeAt, isWater, hash2, trimmedRoute } from './world-map-and-landmarks.js';
import { HOUSES, STALLS } from './decor-and-colliders.js';
import { SHARD_SPOTS, SIGNPOSTS } from './quests-npcs-and-discovery.js';

const TILE = 64;
const BIOME_FILL = {
  meadow: ['#7ec850', '#79c24d', '#83cd55'],
  pinewood: ['#4e9a51', '#468f4a', '#57a75b'],
  grove: ['#6fbf73', '#65b26a', '#7ecb82'],
  farm: ['#a8d45e', '#9ccc52', '#b4dc6c'],
  shore: ['#eed9a4', '#ecd59e', '#f0dcab'],
  ember: ['#8a6a5c', '#7d6053', '#97786a'],
  water: ['#2e86ab', '#2c82a8', '#308aaf'],
};

export function drawGround(ctx, cam, view, t) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(WORLD.w / TILE, Math.ceil((cam.x + view.w) / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(WORLD.h / TILE, Math.ceil((cam.y + view.h) / TILE));
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      const cx = tx * TILE + 32, cy = ty * TILE + 32;
      const biome = biomeAt(cx, cy);
      const shades = BIOME_FILL[biome];
      ctx.fillStyle = shades[Math.floor(hash2(tx, ty) * 3)];
      ctx.fillRect(tx * TILE - cam.x, ty * TILE - cam.y, TILE + 1, TILE + 1);
      if (biome === 'water') {
        // Sun glitter: short drifting dashes, denser where the hash sparkles.
        if (hash2(tx * 3, ty * 7) > 0.45) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          const ox = (hash2(tx, ty * 9) * 40 + t * 14) % 52;
          ctx.beginPath();
          ctx.moveTo(tx * TILE - cam.x + ox, ty * TILE - cam.y + 14 + hash2(ty, tx) * 36);
          ctx.lineTo(tx * TILE - cam.x + ox + 16, ty * TILE - cam.y + 14 + hash2(ty, tx) * 36);
          ctx.stroke();
        }
      } else if (hash2(tx * 5, ty * 11) > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.ellipse(cx - cam.x, cy - cam.y, 20, 8, hash2(tx, ty) * 3, 0, 7);
        ctx.fill();
      }
    }
  }
  // Beyond the vale: deep sea on every side.
  ctx.fillStyle = '#1d5f7a';
  if (cam.x < 0) ctx.fillRect(0, 0, -cam.x, view.h);
  if (cam.y < 0) ctx.fillRect(0, 0, view.w, -cam.y);
  if (cam.x + view.w > WORLD.w) ctx.fillRect(WORLD.w - cam.x, 0, view.w, view.h);
  if (cam.y + view.h > WORLD.h) ctx.fillRect(0, WORLD.h - cam.y, view.w, view.h);
}

function strokePath(ctx, cam, line, width, style, dash) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawRoadsAndRoute(ctx, cam, state, t) {
  for (const road of ROADS) {
    strokePath(ctx, cam, road, 46, 'rgba(146,110,66,0.55)');
    strokePath(ctx, cam, road, 36, '#c9a86a');
    strokePath(ctx, cam, road, 36, 'rgba(255,240,200,0.25)', [4, 26]);
  }
  strokePath(ctx, cam, RIVER, 66, 'rgba(46,134,171,0.85)');
  strokePath(ctx, cam, RIVER, 46, 'rgba(80,170,205,0.8)');
  // Bridges where the farm road crosses the river.
  for (const bridge of BRIDGES) { const [bx, by, a] = [bridge.x, bridge.y, bridge.angle];
    ctx.save(); ctx.translate(bx - cam.x, by - cam.y); ctx.rotate(a);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(-70, -30, 140, 60);
    ctx.fillStyle = '#a06a3c';
    for (let i = -6; i <= 6; i++) ctx.fillRect(i * 11 - 4, -30, 8, 60);
    ctx.restore();
  }
  for (const dock of DOCKS) {
    ctx.save(); ctx.translate(dock.x - cam.x, dock.y - cam.y); ctx.rotate(dock.angle);
    ctx.fillStyle = '#7c4f2a'; ctx.fillRect(-dock.w / 2, -dock.h / 2, dock.w, dock.h);
    ctx.fillStyle = '#96633a';
    for (let x = -dock.w / 2 + 6; x < dock.w / 2; x += 18) ctx.fillRect(x, -dock.h / 2 + 3, 12, dock.h - 6);
    ctx.fillStyle = '#5d3a1e';
    for (const px of [-dock.w / 2 + 14, dock.w / 2 - 14]) { ctx.beginPath(); ctx.arc(px, -dock.h / 2 + 8, 6, 0, 7); ctx.arc(px, dock.h / 2 - 8, 6, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  // The golden route ribbon: animated dashes from you to the objective.
  const quest = state.quest;
  if (quest && quest.route.length > 1 && state.started) {
    const fromPlayer = trimmedRoute(state.player, quest.route);
    strokePath(ctx, cam, fromPlayer, 10, 'rgba(90,50,0,0.35)');
    ctx.lineDashOffset = -t * 60;
    strokePath(ctx, cam, fromPlayer, 6, '#ffd23f', [16, 14]);
    ctx.lineDashOffset = 0;
    const [tx, ty] = quest.route[quest.route.length - 1];
    drawObjectiveBeacon(ctx, tx - cam.x, ty - cam.y, t);
  }
  if (state.waypoint) {
    const { x, y } = state.waypoint;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x - cam.x, y - cam.y, 16 + Math.sin(t * 4) * 4, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⚑', x - cam.x, y - cam.y - 22);
  }
}

export function drawObjectiveBeacon(ctx, x, y, t) {
  const bob = Math.sin(t * 3) * 8;
  const grad = ctx.createLinearGradient(x, y - 190, x, y);
  grad.addColorStop(0, 'rgba(255,210,63,0)');
  grad.addColorStop(1, 'rgba(255,210,63,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 13, y - 190, 26, 190);
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 78 + bob); ctx.lineTo(x + 17, y - 52 + bob); ctx.lineTo(x, y - 26 + bob); ctx.lineTo(x - 17, y - 52 + bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath(); ctx.arc(x, y - 52 + bob, 5, 0, 7); ctx.fill();
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,40,20,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}

export function drawDecorItem(ctx, item, cam, t, night) {
  const x = item.x - cam.x, y = item.y - cam.y, s = item.s;
  if (x < -140 || y < -180 || x > ctx.canvas.width + 140 || y > ctx.canvas.height + 140) return;
  const sway = Math.sin(t * 1.4 + item.seed) * 2;
  switch (item.kind) {
    case 'pine': {
      shadow(ctx, x + 10, y + 4, 30 * s, 10 * s);
      ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 4 * s, y - 22 * s, 8 * s, 24 * s);
      for (let i = 0; i < 3; i++) {
        const w = (46 - i * 11) * s, top = y - (96 - i * 26) * s;
        ctx.fillStyle = ['#2d6a4f', '#35805c', '#40916c'][i];
        ctx.beginPath();
        ctx.moveTo(x + sway * (i + 1) * 0.4, top);
        ctx.lineTo(x + w / 2, top + 44 * s); ctx.lineTo(x - w / 2, top + 44 * s);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'oak': case 'blossom': {
      shadow(ctx, x + 12, y + 5, 34 * s, 11 * s);
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y - 34 * s); ctx.stroke();
      const blobs = [[0, -58, 34], [-26, -42, 24], [26, -44, 25], [0, -80, 24]];
      for (const [bx, by, r] of blobs) {
        ctx.fillStyle = item.kind === 'blossom' ? (r > 30 ? '#f2a7c3' : '#f7c3d8') : (r > 30 ? '#40916c' : '#52b788');
        ctx.beginPath(); ctx.arc(x + bx * s + sway, y + by * s, r * s, 0, 7); ctx.fill();
      }
      ctx.fillStyle = item.kind === 'blossom' ? '#fff0f6' : '#74c69d';
      ctx.beginPath(); ctx.arc(x - 10 * s + sway, y - 70 * s, 13 * s, 0, 7); ctx.fill();
      break;
    }
    case 'rock': case 'rubble': {
      shadow(ctx, x + 6, y + 3, 22 * s, 8 * s);
      ctx.fillStyle = item.kind === 'rock' ? '#9aa5a1' : '#cfc7b8';
      ctx.beginPath();
      ctx.moveTo(x - 22 * s, y); ctx.lineTo(x - 10 * s, y - 24 * s); ctx.lineTo(x + 12 * s, y - 30 * s);
      ctx.lineTo(x + 24 * s, y - 8 * s); ctx.lineTo(x + 18 * s, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 24 * s); ctx.lineTo(x + 12 * s, y - 30 * s); ctx.lineTo(x + 6 * s, y - 12 * s); ctx.closePath(); ctx.fill();
      break;
    }
    case 'flowers': {
      const cols = ['#ff8fab', '#ffd23f', '#ffffff', '#c77dff'];
      for (let i = 0; i < 7; i++) {
        const fx = x + (hash2(item.seed, i) - 0.5) * 52 * s, fy = y + (hash2(i, item.seed) - 0.5) * 26 * s;
        ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.arc(fx, fy, 3.4 * s, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(fx, fy, 1.4 * s, 0, 7); ctx.fill();
      }
      break;
    }
    case 'mushroom': {
      for (let i = 0; i < 3; i++) {
        const mx = x + (i - 1) * 16 * s, mh = (14 + hash2(item.seed, i) * 12) * s;
        ctx.fillStyle = '#f1fa8c'; ctx.fillRect(mx - 3 * s, y - mh, 6 * s, mh);
        ctx.fillStyle = i ? '#9d4edd' : '#e63946';
        ctx.beginPath(); ctx.arc(mx, y - mh, 11 * s, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx - 4 * s, y - mh - 4 * s, 2 * s, 0, 7); ctx.fill();
      }
      break;
    }
    case 'crystal': {
      ctx.fillStyle = 'rgba(120,220,255,0.35)';
      ctx.beginPath(); ctx.arc(x, y - 18 * s, 30 * s, 0, 7); ctx.fill();
      for (const [ox, h, c] of [[-14, 34, '#48cae4'], [0, 52, '#90e0ef'], [14, 28, '#00b4d8']]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(x + (ox - 8) * s, y); ctx.lineTo(x + ox * s, y - h * s); ctx.lineTo(x + (ox + 8) * s, y);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'reed': {
      ctx.strokeStyle = '#40916c'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 7 * s, y + 6);
        ctx.quadraticCurveTo(x + i * 7 * s + sway, y - 22 * s, x + i * 9 * s + sway * 2, y - 38 * s); ctx.stroke();
      }
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 3, y - 44 * s, 6, 14 * s);
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#3a3a4a'; ctx.fillRect(x - 2, y - 52, 4, 52);
      ctx.fillRect(x - 8, y - 66, 16, 4);
      const glow = 0.35 + night * 0.65;
      const g = ctx.createRadialGradient(x, y - 56, 2, x, y - 56, 52);
      g.addColorStop(0, `rgba(255,214,120,${0.75 * glow})`);
      g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 56, 52, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - 6, y - 63, 12, 14);
      ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 2; ctx.strokeRect(x - 6, y - 63, 12, 14);
      break;
    }
    case 'wheat': {
      ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2.4;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(x + i * 6 * s, y);
        ctx.quadraticCurveTo(x + i * 6 * s + sway, y - 20 * s, x + i * 8 * s + sway * 2, y - 34 * s); ctx.stroke();
        ctx.fillStyle = '#f4d35e'; ctx.beginPath(); ctx.ellipse(x + i * 8 * s + sway * 2, y - 36 * s, 3, 7 * s, 0.3, 0, 7); ctx.fill();
      }
      break;
    }
    case 'pumpkin': {
      shadow(ctx, x + 4, y + 3, 18 * s, 7 * s);
      ctx.fillStyle = '#ee7b21'; ctx.beginPath(); ctx.ellipse(x, y - 10 * s, 17 * s, 13 * s, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c75b12'; ctx.lineWidth = 2;
      for (const ox of [-9, 0, 9]) { ctx.beginPath(); ctx.ellipse(x + ox * s, y - 10 * s, 6 * s, 12 * s, 0, 0, 7); ctx.stroke(); }
      ctx.fillStyle = '#40916c'; ctx.fillRect(x - 2, y - 28 * s, 5, 8 * s);
      break;
    }
    case 'crate': {
      shadow(ctx, x + 5, y + 3, 20 * s, 7 * s);
      ctx.fillStyle = '#b07d4f'; ctx.fillRect(x - 16 * s, y - 30 * s, 32 * s, 30 * s);
      ctx.strokeStyle = '#7c4f2a'; ctx.lineWidth = 3; ctx.strokeRect(x - 16 * s, y - 30 * s, 32 * s, 30 * s);
      ctx.beginPath(); ctx.moveTo(x - 16 * s, y - 30 * s); ctx.lineTo(x + 16 * s, y); ctx.moveTo(x + 16 * s, y - 30 * s); ctx.lineTo(x - 16 * s, y); ctx.stroke();
      break;
    }
    case 'barrel': {
      shadow(ctx, x + 5, y + 3, 16 * s, 6 * s);
      ctx.fillStyle = '#96633a'; ctx.beginPath(); ctx.ellipse(x, y - 15 * s, 15 * s, 17 * s, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 3;
      for (const oy of [-26, -15, -4]) { ctx.beginPath(); ctx.ellipse(x, y + oy * s, 15 * s, 5 * s, 0, 0, Math.PI); ctx.stroke(); }
      break;
    }
  }
}

export function drawHouse(ctx, house, cam, night) {
  const x = house.x - cam.x, y = house.y - cam.y, { w, h } = house;
  if (x < -220 || y < -260 || x > ctx.canvas.width + 220 || y > ctx.canvas.height + 220) return;
  shadow(ctx, x + 16, y + h / 2, w * 0.62, 18);
  ctx.fillStyle = house.wall;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(x + w / 2 - 14, y - h / 2, 14, h);
  // Roof: a fat gable lifted above the walls, ridge along the top.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 6);
  ctx.lineTo(x - w / 4, y - h / 2 - 52);
  ctx.lineTo(x + w / 4, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x - w / 4, y - h / 2 - 52); ctx.lineTo(x + w / 4, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 14, y - h / 2 + 6); ctx.lineTo(x + w / 4, y - h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x + w / 4, y - h / 2 - 70, 14, 26); // chimney
  // Door and glowing windows.
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.roundRect(x - 13, y + h / 2 - 46, 26, 46, [12, 12, 0, 0]); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 7, y + h / 2 - 22, 3, 0, 7); ctx.fill();
  for (const ox of [-w / 3, w / 3]) {
    ctx.fillStyle = night > 0.25 ? '#ffe9a3' : '#bde0fe';
    ctx.fillRect(x + ox - 11, y - 6, 22, 24);
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; ctx.strokeRect(x + ox - 11, y - 6, 22, 24);
    ctx.beginPath(); ctx.moveTo(x + ox, y - 6); ctx.lineTo(x + ox, y + 18); ctx.stroke();
  }
  if (house.label) {
    ctx.fillStyle = 'rgba(58,38,20,0.88)';
    ctx.beginPath(); ctx.roundRect(x - 34, y + h / 2 + 6, 68, 20, 6); ctx.fill();
    ctx.fillStyle = '#ffe9c9'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(house.label, x, y + h / 2 + 20);
  }
}

export function drawStall(ctx, stall, cam) {
  const x = stall.x - cam.x, y = stall.y - cam.y;
  shadow(ctx, x + 8, y + 26, 52, 12);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 46, y - 6, 92, 34);
  const goods = ['#ff8fab', '#ffd23f', '#95d5b2', '#ff9770', '#c77dff'];
  goods.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - 34 + i * 17, y + 4, 8, 0, 7); ctx.fill(); });
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : stall.stripe;
    ctx.beginPath();
    ctx.moveTo(x - 54 + i * 18, y - 14); ctx.lineTo(x - 46 + i * 18, y - 52);
    ctx.lineTo(x - 28 + i * 18, y - 52); ctx.lineTo(x - 36 + i * 18, y - 14);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 48, y + 28); ctx.lineTo(x - 48, y - 16); ctx.moveTo(x + 48, y + 28); ctx.lineTo(x + 48, y - 16); ctx.stroke();
}

// Landmark silhouettes: windmill, watch tower, ruins, lighthouse, peak.
export function drawLandmark(ctx, lm, cam, state, t) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (x < -420 || y < -520 || x > ctx.canvas.width + 420 || y > ctx.canvas.height + 420) return;
  if (lm.id === 'peak') {
    shadow(ctx, x + 40, y + 150, 300, 44);
    ctx.fillStyle = '#7d6053';
    ctx.beginPath(); ctx.moveTo(x - 330, y + 170); ctx.lineTo(x, y - 300); ctx.lineTo(x + 330, y + 170); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#97786a';
    ctx.beginPath(); ctx.moveTo(x, y - 300); ctx.lineTo(x + 330, y + 170); ctx.lineTo(x + 60, y + 170); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff5ee';
    ctx.beginPath(); ctx.moveTo(x - 62, y - 212); ctx.lineTo(x, y - 300); ctx.lineTo(x + 62, y - 212);
    ctx.lineTo(x + 30, y - 190); ctx.lineTo(x, y - 216); ctx.lineTo(x - 32, y - 188); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7b54';
    ctx.beginPath(); ctx.ellipse(x, y - 292, 26, 9, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const puff = (t * 0.12 + i * 0.25) % 1;
      ctx.fillStyle = `rgba(240,240,240,${0.5 - puff * 0.4})`;
      ctx.beginPath(); ctx.arc(x + puff * 90, y - 310 - puff * 110, 16 + puff * 34, 0, 7); ctx.fill();
    }
  } else if (lm.id === 'farm') {
    // Windmill behind the farm label point.
    const mx = x + 130, my = y - 60;
    shadow(ctx, mx + 20, my + 90, 70, 16);
    ctx.fillStyle = '#f6e7ce';
    ctx.beginPath(); ctx.moveTo(mx - 42, my + 90); ctx.lineTo(mx - 24, my - 90); ctx.lineTo(mx + 24, my - 90); ctx.lineTo(mx + 42, my + 90); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5651d';
    ctx.beginPath(); ctx.moveTo(mx - 34, my - 88); ctx.lineTo(mx, my - 138); ctx.lineTo(mx + 34, my - 88); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(mx, my - 92); ctx.rotate(t * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fdf3e3'; ctx.fillRect(-7, -118, 26, 104);
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3; ctx.strokeRect(-7, -118, 26, 104);
    }
    ctx.restore();
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.arc(mx, my - 92, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.roundRect(mx - 13, my + 44, 26, 46, [12, 12, 0, 0]); ctx.fill();
  } else if (lm.id === 'tower') {
    shadow(ctx, x + 18, y + 86, 76, 16);
    ctx.fillStyle = '#a8a29e'; ctx.fillRect(x - 38, y - 120, 76, 206);
    ctx.fillStyle = '#8f8a85'; ctx.fillRect(x + 18, y - 120, 20, 206);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 2;
    for (let ry = -90; ry < 80; ry += 30) { ctx.beginPath(); ctx.moveTo(x - 38, y + ry); ctx.lineTo(x + 38, y + ry); ctx.stroke(); }
    ctx.fillStyle = '#5b8e7d';
    ctx.beginPath(); ctx.moveTo(x - 58, y - 118); ctx.lineTo(x, y - 196); ctx.lineTo(x + 58, y - 118); ctx.closePath(); ctx.fill();
    // The watch bell in its arch.
    ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.roundRect(x - 24, y - 118, 48, 58, [22, 22, 0, 0]); ctx.fill();
    const swing = state.bellSwing > 0 ? Math.sin(t * 7) * 0.5 * state.bellSwing : Math.sin(t * 1.2) * 0.05;
    ctx.save(); ctx.translate(x, y - 112); ctx.rotate(swing);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-20, 26, -24, 40); ctx.lineTo(24, 40); ctx.quadraticCurveTo(20, 26, 6, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98f1b'; ctx.fillRect(-24, 38, 48, 7);
    ctx.restore();
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.roundRect(x - 14, y + 40, 28, 46, [13, 13, 0, 0]); ctx.fill();
    ctx.fillStyle = '#c94f6d';
    ctx.beginPath(); ctx.moveTo(x, y - 196); ctx.lineTo(x + 44, y - 182 + Math.sin(t * 5) * 4); ctx.lineTo(x, y - 168); ctx.closePath(); ctx.fill();
  } else if (lm.id === 'ruins') {
    // Drowned chapel: broken arches, tilted columns, the great bell.
    shadow(ctx, x + 14, y + 84, 190, 26);
    ctx.fillStyle = '#d8cfc0'; ctx.beginPath(); ctx.ellipse(x, y + 66, 205, 52, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9bda6'; ctx.beginPath(); ctx.ellipse(x, y + 58, 180, 42, 0, 0, 7); ctx.fill();
    for (const [ox, hgt, tilt] of [[-150, 150, -0.06], [-88, 196, 0.03], [88, 172, -0.04], [150, 118, 0.08]]) {
      ctx.save(); ctx.translate(x + ox, y + 58); ctx.rotate(tilt);
      ctx.fillStyle = '#e8e0d0'; ctx.fillRect(-17, -hgt, 34, hgt);
      ctx.fillStyle = '#cfc3ab'; ctx.fillRect(6, -hgt, 11, hgt);
      ctx.fillStyle = '#b8a888'; ctx.fillRect(-23, -hgt - 12, 46, 14); ctx.fillRect(-23, -14, 46, 14);
      ctx.restore();
    }
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.arc(x, y - 60, 118, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = '#40916c'; ctx.lineWidth = 7;
    for (const ox of [-140, -60, 70, 140]) {
      ctx.beginPath(); ctx.moveTo(x + ox, y - 120 + Math.abs(ox) * 0.3);
      ctx.quadraticCurveTo(x + ox + 14, y - 60, x + ox - 6, y - 6); ctx.stroke();
    }
    // The sunken bell itself, half-buried, clapper gone until you take it.
    ctx.save(); ctx.translate(x, y + 34); ctx.rotate(0.16);
    ctx.fillStyle = '#8a9a5b';
    ctx.beginPath(); ctx.moveTo(-14, -92); ctx.quadraticCurveTo(-64, -30, -78, 26); ctx.lineTo(78, 26);
    ctx.quadraticCurveTo(64, -30, 14, -92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8ba7a';
    ctx.beginPath(); ctx.moveTo(-14, -92); ctx.quadraticCurveTo(-40, -36, -48, 26); ctx.lineTo(-78, 26);
    ctx.quadraticCurveTo(-64, -30, -14, -92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d7d45'; ctx.fillRect(-80, 22, 160, 14);
    ctx.restore();
    if (!state.clapperTaken) {
      const pulse = 0.6 + Math.sin(t * 4) * 0.4;
      ctx.fillStyle = `rgba(255,210,63,${pulse})`;
      ctx.beginPath(); ctx.arc(x, y + 66, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(x, y + 66, 6, 0, 7); ctx.fill();
    }
  } else if (lm.id === 'lighthouse') {
    shadow(ctx, x + 26, y + 110, 86, 18);
    for (let i = 0; i < 5; i++) {
      const wdt = 84 - i * 9, top = y + 104 - (i + 1) * 62;
      ctx.fillStyle = i % 2 ? '#e63946' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - wdt / 2 - 4, top + 62); ctx.lineTo(x - wdt / 2, top);
      ctx.lineTo(x + wdt / 2, top); ctx.lineTo(x + wdt / 2 + 4, top + 62);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3a3a4a'; ctx.fillRect(x - 34, y - 238, 68, 14);
    ctx.fillStyle = state.beaconLit ? '#fff3b0' : '#8d99ae';
    ctx.fillRect(x - 24, y - 282, 48, 44);
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 4; ctx.strokeRect(x - 24, y - 282, 48, 44);
    ctx.beginPath(); ctx.moveTo(x, y - 282); ctx.lineTo(x, y - 238); ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(x - 38, y - 282); ctx.lineTo(x, y - 332); ctx.lineTo(x + 38, y - 282); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.roundRect(x - 14, y + 58, 28, 46, [13, 13, 0, 0]); ctx.fill();
    if (state.beaconLit) {
      const a = t * 0.7;
      for (const dir of [a, a + Math.PI]) {
        const grad = ctx.createLinearGradient(x, y - 260, x + Math.cos(dir) * 620, y - 260 + Math.sin(dir) * 180);
        grad.addColorStop(0, 'rgba(255,243,176,0.55)');
        grad.addColorStop(1, 'rgba(255,243,176,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(x, y - 260);
        ctx.lineTo(x + Math.cos(dir - 0.14) * 620, y - 260 + Math.sin(dir - 0.14) * 620);
        ctx.lineTo(x + Math.cos(dir + 0.14) * 620, y - 260 + Math.sin(dir + 0.14) * 620);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (lm.id === 'crystal') {
    for (const [ox, h, c] of [[-70, 120, '#48cae4'], [-24, 180, '#90e0ef'], [30, 140, '#00b4d8'], [76, 92, '#caf0f8']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x + ox - 26, y + 60); ctx.lineTo(x + ox, y + 60 - h); ctx.lineTo(x + ox + 26, y + 60);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.moveTo(x + ox, y + 60 - h); ctx.lineTo(x + ox + 26, y + 60); ctx.lineTo(x + ox + 4, y + 60); ctx.closePath(); ctx.fill();
    }
  } else if (lm.id === 'grove') {
    // The mother blossom tree.
    shadow(ctx, x + 26, y + 66, 110, 22);
    ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 30; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y + 62); ctx.quadraticCurveTo(x - 12, y - 30, x + 6, y - 96); ctx.stroke();
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(x, y - 40); ctx.quadraticCurveTo(x - 80, y - 90, x - 118, y - 130); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4, y - 60); ctx.quadraticCurveTo(x + 84, y - 104, x + 122, y - 142); ctx.stroke();
    for (const [bx, by, r, c] of [[0, -170, 96, '#f2a7c3'], [-112, -138, 62, '#f7c3d8'], [118, -150, 66, '#f2a7c3'], [0, -226, 58, '#f9d3e3']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + bx, y + by, r, 0, 7); ctx.fill();
    }
    // Hanging lanterns in the branches.
    for (let i = 0; i < 9; i++) {
      const lx = x + Math.cos(i * 2.4) * 105, ly = y - 130 + Math.sin(i * 3.1) * 52 + Math.sin(t * 2 + i) * 4;
      ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, ly - 26); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = ['#ffd23f', '#ff8fab', '#90e0ef'][i % 3];
      ctx.beginPath(); ctx.ellipse(lx, ly + 10, 9, 12, 0, 0, 7); ctx.fill();
    }
  } else if (lm.id === 'market') {
    // Bunting across the square and the fountain.
    for (const [ax, ay, bx, by] of [[-190, -130, 190, -130], [-190, -30, 190, -30]]) {
      ctx.strokeStyle = 'rgba(80,60,40,0.7)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x + ax, y + ay);
      ctx.quadraticCurveTo(x, y + ay + 56, x + bx, y + by); ctx.stroke();
      const cols = ['#c94f6d', '#ffd23f', '#4361ee', '#3d8b6d', '#ff9770'];
      for (let i = 1; i < 12; i++) {
        const tt = i / 12;
        const px = x + ax + (bx - ax) * tt, py = y + ay + Math.sin(tt * Math.PI) * 42;
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath(); ctx.moveTo(px - 11, py); ctx.lineTo(px + 11, py); ctx.lineTo(px, py + 24); ctx.closePath(); ctx.fill();
      }
    }
    shadow(ctx, x + 8, y + 34, 62, 14);
    ctx.fillStyle = '#b8c4ce'; ctx.beginPath(); ctx.ellipse(x, y + 18, 62, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#48cae4'; ctx.beginPath(); ctx.ellipse(x, y + 13, 52, 18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8d99ae'; ctx.fillRect(x - 7, y - 34, 14, 48);
    ctx.strokeStyle = 'rgba(180,235,255,0.9)'; ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(x, y - 38);
      ctx.quadraticCurveTo(x + dir * 30, y - 62 - Math.sin(t * 6) * 4, x + dir * 44, y + 10); ctx.stroke();
    }
  } else if (lm.id === 'harbour') {
    // Moored fishing boats bobbing by the dock.
    for (const [ox, oy, hull] of [[-190, 150, '#c94f6d'], [-90, 196, '#4361ee'], [190, 168, '#3d8b6d']]) {
      const bob = Math.sin(t * 1.8 + ox) * 4;
      ctx.save(); ctx.translate(x + ox, y + oy + bob); ctx.rotate(Math.sin(t + ox) * 0.03);
      ctx.fillStyle = hull;
      ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(34, 26); ctx.lineTo(-34, 26); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f6e7ce'; ctx.fillRect(-40, -8, 80, 9);
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -72); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(3, -70); ctx.lineTo(3, -14); ctx.lineTo(38, -14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // Name plate for every landmark: the world labels itself.
  ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  const label = `${lm.icon} ${lm.name}`;
  const wdt = ctx.measureText(label).width + 26;
  const ly = y + (lm.id === 'peak' ? 196 : lm.id === 'lighthouse' ? 132 : 104);
  ctx.fillStyle = 'rgba(16,34,43,0.78)';
  ctx.beginPath(); ctx.roundRect(x - wdt / 2, ly - 17, wdt, 30, 15); ctx.fill();
  ctx.strokeStyle = lm.tint; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - wdt / 2, ly - 17, wdt, 30, 15); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillText(label, x, ly + 4);
}

export function drawShardsAndSigns(ctx, cam, state, t) {
  SHARD_SPOTS.forEach(([sx, sy], i) => {
    if (state.shards[i]) return;
    const x = sx - cam.x, y = sy - cam.y + Math.sin(t * 2.6 + i) * 6;
    if (x < -60 || y < -80 || x > ctx.canvas.width + 60 || y > ctx.canvas.height + 80) return;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 42);
    g.addColorStop(0, 'rgba(255,210,63,0.65)'); g.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 42, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#b07d10'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 20); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 20); ctx.lineTo(x - 11, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(x, y - 4, 4, 0, 7); ctx.fill();
  });
  for (const sign of SIGNPOSTS) {
    const x = sign.x - cam.x, y = sign.y - cam.y;
    if (x < -160 || y < -80 || x > ctx.canvas.width + 160 || y > ctx.canvas.height + 80) continue;
    ctx.fillStyle = '#6b4423'; ctx.fillRect(x - 4, y - 46, 8, 52);
    ctx.font = 'bold 14px system-ui';
    const wdt = ctx.measureText(sign.text).width + 22;
    ctx.fillStyle = '#a06a3c';
    ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - 78, wdt, 30, 7); ctx.fill();
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - 78, wdt, 30, 7); ctx.stroke();
    ctx.fillStyle = '#fff6e0'; ctx.textAlign = 'center'; ctx.fillText(sign.text, x, y - 58);
  }
}

export function drawPerson(ctx, x, y, opts) {
  const { coat, hat, dir = 1, walk = 0, name, lantern = false, t = 0, scale = 1 } = opts;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * scale, scale);
  shadow(ctx, 4, 4, 20, 7);
  const step = Math.sin(walk) * 9;
  ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(step, -2); ctx.moveTo(0, -26); ctx.lineTo(-step, -2); ctx.stroke();
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath(); ctx.ellipse(step + 3, -2, 7, 4, 0, 0, 7); ctx.ellipse(-step + 3, -2, 7, 4, 0, 0, 7); ctx.fill();
  // Coat with a swinging hem.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-14, -58); ctx.quadraticCurveTo(0, -66, 14, -58);
  ctx.lineTo(17 + Math.sin(walk) * 3, -22); ctx.quadraticCurveTo(0, -15, -17 - Math.sin(walk) * 3, -22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-14, -40, 28, 5);
  // Arms; the front one carries the lantern or the staff.
  ctx.strokeStyle = coat; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(-11, -54); ctx.lineTo(-19, -32 + step * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -54); ctx.lineTo(21, -36 - step * 0.4); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(-19, -31 + step * 0.6, 5, 0, 7); ctx.arc(21, -35 - step * 0.4, 5, 0, 7); ctx.fill();
  if (lantern) {
    const lx = 27, ly = -24 + Math.sin(t * 3) * 2;
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66);
    g.addColorStop(0, 'rgba(255,214,120,0.8)'); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 66, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.fillRect(lx - 7, ly - 9, 14, 17);
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 2.4; ctx.strokeRect(lx - 7, ly - 9, 14, 17);
  }
  // Head, hair, hat.
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(0, -72, 14, 0, 7); ctx.fill();
  ctx.fillStyle = '#5d3a1e'; ctx.beginPath(); ctx.arc(-3, -76, 13, Math.PI * 0.9, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(0, -84, 21, 6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-12, -102, 24, 19, [8, 8, 0, 0]); ctx.fill();
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.arc(6, -72, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b5654d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(5, -65, 4, 0.2, 2.4); ctx.stroke();
  ctx.restore();
  if (name) {
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(name).width + 18;
    ctx.fillStyle = 'rgba(16,34,43,0.75)';
    ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - 138 * scale, wdt, 24, 12); ctx.fill();
    ctx.fillStyle = '#ffe9c9'; ctx.fillText(name, x, y - 138 * scale + 16);
  }
}

export function drawBoat(ctx, boat, cam, t, aboard) {
  const x = boat.x - cam.x, y = boat.y - cam.y + Math.sin(t * 2 + boat.x * 0.01) * 3;
  ctx.save(); ctx.translate(x, y); ctx.rotate(boat.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(-30, 0, 66, 22, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#8a4b2a';
  ctx.beginPath();
  ctx.moveTo(-64, -20); ctx.quadraticCurveTo(30, -30, 78, 0); ctx.quadraticCurveTo(30, 30, -64, 20);
  ctx.quadraticCurveTo(-76, 0, -64, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c98a54';
  ctx.beginPath();
  ctx.moveTo(-56, -14); ctx.quadraticCurveTo(26, -22, 64, 0); ctx.quadraticCurveTo(26, 22, -56, 14);
  ctx.quadraticCurveTo(-64, 0, -56, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a06a3c';
  for (const ox of [-36, -8, 22]) ctx.fillRect(ox, -15, 12, 30);
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, -96); ctx.stroke();
  const billow = Math.sin(t * 2.4) * 7;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(10, -94); ctx.quadraticCurveTo(58 + billow, -58, 12, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.moveTo(10, -94); ctx.quadraticCurveTo(34 + billow * 0.6, -60, 12, -38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f6d';
  ctx.beginPath(); ctx.moveTo(6, -96); ctx.lineTo(42, -88 + Math.sin(t * 6) * 3); ctx.lineTo(6, -78); ctx.closePath(); ctx.fill();
  // Stern lantern.
  const g = ctx.createRadialGradient(-60, -14, 2, -60, -14, 48);
  g.addColorStop(0, 'rgba(255,214,120,0.85)'); g.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-60, -14, 48, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(-66, -22, 12, 15);
  ctx.restore();
  if (aboard) drawPerson(ctx, x - 6, y + 6, { coat: '#e07a5f', hat: '#ffd98a', dir: Math.cos(boat.angle) >= 0 ? 1 : -1, walk: 0, lantern: false, t, scale: 0.92 });
}

export function drawCart(ctx, cart, cam, t, aboard) {
  const x = cart.x - cam.x, y = cart.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(cart.angle);
  shadow(ctx, 6, 16, 58, 15);
  for (const wy of [-30, 30]) {
    ctx.save(); ctx.translate(-8, wy); ctx.rotate(cart.wheel);
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = '#a06a3c'; ctx.beginPath(); ctx.roundRect(-46, -30, 96, 60, 10); ctx.fill();
  ctx.fillStyle = '#c98a54'; ctx.beginPath(); ctx.roundRect(-46, -30, 96, 18, 9); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(-28, 8, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#ee7b21'; ctx.beginPath(); ctx.arc(-6, 12, 11, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(18, -92); ctx.stroke();
  const billow = Math.sin(t * 3) * 6;
  ctx.fillStyle = '#90e0ef';
  ctx.beginPath(); ctx.moveTo(22, -90); ctx.quadraticCurveTo(66 + billow, -56, 22, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(22, -90); ctx.quadraticCurveTo(44 + billow * 0.6, -58, 22, -40); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (aboard) drawPerson(ctx, x + 16, y + 2, { coat: '#e07a5f', hat: '#ffd98a', dir: Math.cos(cart.angle) >= 0 ? 1 : -1, walk: 0, t, scale: 0.92 });
}

export function drawSlime(ctx, slime, cam, t) {
  const x = slime.x - cam.x, y = slime.y - cam.y;
  const squash = 1 + Math.sin(t * 6 + slime.phase) * 0.14;
  shadow(ctx, x, y + 4, 24, 8);
  ctx.fillStyle = slime.hurt > 0 ? '#ff8fab' : '#7bc950';
  ctx.beginPath(); ctx.ellipse(x, y - 16 * squash, 26 / squash, 24 * squash, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 26 / squash, y - 16 * squash, 52 / squash, 16 * squash);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x - 9, y - 30 * squash, 8, 5, -0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.beginPath(); ctx.arc(x - 8, y - 18 * squash, 3.4, 0, 7); ctx.arc(x + 8, y - 18 * squash, 3.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1d3557'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y - 9 * squash, 6, 0.15, Math.PI - 0.15); ctx.stroke();
  // A leaf sprout, because even slimes garden.
  ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 40 * squash); ctx.quadraticCurveTo(x + 3, y - 50 * squash, x + 9, y - 54 * squash); ctx.stroke();
  ctx.fillStyle = '#40916c'; ctx.beginPath(); ctx.ellipse(x + 13, y - 55 * squash, 8, 4.5, 0.6, 0, 7); ctx.fill();
  if (slime.hp < 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x - 20, y - 62, 40, 7);
    ctx.fillStyle = '#ff5964'; ctx.fillRect(x - 19, y - 61, 38 * (slime.hp / 3), 5);
  }
}

export function drawDeer(ctx, deer, cam, t) {
  const x = deer.x - cam.x, y = deer.y - cam.y;
  const dir = Math.cos(deer.dir) >= 0 ? 1 : -1;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  shadow(ctx, 4, 4, 30, 8);
  const graze = deer.graze > 0 ? Math.sin(t * 1.6 + deer.phase) * 0.35 + 0.45 : 0;
  ctx.strokeStyle = '#9a6a45'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-18, 0], [-11, 2], [15, 1], [22, 3]]) {
    const step = deer.moving ? Math.sin(t * 9 + ph * 1.7) * 8 : 0;
    ctx.beginPath(); ctx.moveTo(lx, -30); ctx.lineTo(lx + step, -2); ctx.stroke();
  }
  ctx.fillStyle = '#b07d4f';
  ctx.beginPath(); ctx.ellipse(0, -42, 34, 19, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6e7ce';
  for (const [ox, oy] of [[-14, -48], [2, -40], [14, -50], [-4, -54]]) {
    ctx.beginPath(); ctx.arc(ox, oy, 3.6, 0, 7); ctx.fill();
  }
  ctx.save(); ctx.translate(28, -52); ctx.rotate(graze);
  ctx.strokeStyle = '#b07d4f'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(12, -18); ctx.stroke();
  ctx.fillStyle = '#c98a54'; ctx.beginPath(); ctx.ellipse(18, -22, 14, 9, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#5d3a1e'; ctx.beginPath(); ctx.arc(30, -19, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#22303a'; ctx.beginPath(); ctx.arc(20, -25, 2.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(10, -30); ctx.quadraticCurveTo(4, -48, -4, -56);
  ctx.moveTo(4, -44); ctx.lineTo(-8, -50); ctx.moveTo(8, -38); ctx.lineTo(2, -54); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#f6e7ce'; ctx.beginPath(); ctx.ellipse(-34, -48, 7, 10, 0.5, 0, 7); ctx.fill();
  ctx.restore();
}

export { HOUSES, STALLS, LANDMARKS, isWater };
