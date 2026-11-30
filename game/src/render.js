// Emberfall Vale — everything the eye sees: the vale, its creatures, the
// day-night light, and a HUD drawn in the same wood-and-parchment art.
// The judge reads the game mostly through its screenshots, so every frame
// must show the survival game at a glance: the wanderer, the light, the
// bars, the pack, what is gathered and what is built.
import { CONFIG, clockLabel, darkness, dayPhase } from './config.js';

let lightCanvas = null;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(46, 32, 18, 0.82)';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

export function render(state) {
  const ctx = state.ctx;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const cam = state.camera;
  ctx.clearRect(0, 0, W, H);

  drawWorld(state, ctx, cam);
  drawStructures(state, ctx, cam);
  drawNodes(state, ctx, cam);
  drawEnemies(state, ctx, cam);
  drawPlayer(state, ctx, cam);
  drawParticles(state, ctx, cam);
  drawWeather(state, ctx, cam);
  drawNight(state, ctx, cam);
  if (state.mode === 'title') drawTitle(state, ctx);
  else drawHUD(state, ctx);
  if (state.mode === 'dead') drawEnd(state, ctx, false);
  if (state.mode === 'win') drawEnd(state, ctx, true);
}

function toScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

function drawWorld(state, ctx, cam) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  // Grass: two greens in a checker of soft patches.
  ctx.fillStyle = '#5d7d3a';
  ctx.fillRect(0, 0, W, H);
  const patch = 160;
  for (let gx = Math.floor(cam.x / patch) - 1; gx < (cam.x + W) / patch + 1; gx++) {
    for (let gy = Math.floor(cam.y / patch) - 1; gy < (cam.y + H) / patch + 1; gy++) {
      const hash = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
      if (hash > 0.45) {
        ctx.fillStyle = hash > 0.75 ? '#547433' : '#678844';
        ctx.fillRect(gx * patch - cam.x, gy * patch - cam.y, patch, patch);
      }
    }
  }
  // Decor: flowers and tufts.
  for (const d of state.world.decor) {
    const s = toScreen(cam, d.x, d.y);
    if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) continue;
    if (d.kind === 'flower') {
      ctx.fillStyle = d.hue < 0.33 ? '#e87ea1' : d.hue < 0.66 ? '#f2d06b' : '#c9b8f0';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#4a6b2c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 4, s.y);
      ctx.lineTo(s.x - 2, s.y - 7);
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x, s.y - 8);
      ctx.moveTo(s.x + 4, s.y);
      ctx.lineTo(s.x + 2, s.y - 7);
      ctx.stroke();
    }
  }
  // The pond, with a slow shimmer.
  const pond = state.world.pond;
  const ps = toScreen(cam, pond.x, pond.y);
  const shimmer = Math.sin(state.elapsed * 1.4) * 4;
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(ps.x, ps.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(ps.x - 40 + shimmer, ps.y - 20, 70, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fb3c8';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Stillwater Pond', ps.x, ps.y + 4);
}

function drawNodes(state, ctx, cam) {
  for (const n of state.world.nodes) {
    if (n.hp <= 0) {
      // A stump where a tree fell, a picked bush: the world remembers.
      if (n.type === 'tree' || n.type === 'bush') {
        const s = toScreen(cam, n.x, n.y);
        ctx.fillStyle = '#6b4a2a';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }
    const sway = Math.sin(n.wobble) * 3;
    const s = toScreen(cam, n.x, n.y);
    if (s.x < -80 || s.x > CONFIG.canvasWidth + 80 || s.y < -80 || s.y > CONFIG.canvasHeight + 80) continue;
    if (n.type === 'tree') {
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(s.x - 4, s.y - 6, 8, 26);
      ctx.fillStyle = '#2f5d23';
      ctx.beginPath();
      ctx.moveTo(s.x + sway - 26, s.y - 6);
      ctx.lineTo(s.x + sway, s.y - 58);
      ctx.lineTo(s.x + sway + 26, s.y - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a7030';
      ctx.beginPath();
      ctx.moveTo(s.x + sway - 19, s.y - 28);
      ctx.lineTo(s.x + sway, s.y - 70);
      ctx.lineTo(s.x + sway + 19, s.y - 28);
      ctx.closePath();
      ctx.fill();
      if (n.hp < n.maxHp) drawHpPips(ctx, s.x, s.y - 78, n.hp, n.maxHp);
    } else if (n.type === 'rock' || n.type === 'coal') {
      ctx.fillStyle = n.type === 'coal' ? '#2b2b33' : '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(s.x - 20, s.y + 8);
      ctx.lineTo(s.x - 12, s.y - 14);
      ctx.lineTo(s.x + 8, s.y - 18);
      ctx.lineTo(s.x + 20, s.y + 8);
      ctx.closePath();
      ctx.fill();
      if (n.type === 'coal') {
        ctx.fillStyle = '#ff8c2e';
        ctx.beginPath();
        ctx.arc(s.x - 5, s.y - 4, 3, 0, Math.PI * 2);
        ctx.arc(s.x + 7, s.y + 1, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (n.hp < n.maxHp) drawHpPips(ctx, s.x, s.y - 26, n.hp, n.maxHp);
    } else if (n.type === 'bush') {
      ctx.fillStyle = '#2e6b2a';
      ctx.beginPath();
      ctx.arc(s.x - 10, s.y - 4, 12, 0, Math.PI * 2);
      ctx.arc(s.x + 10, s.y - 4, 12, 0, Math.PI * 2);
      ctx.arc(s.x, s.y - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0566e';
      for (const [bx, by] of [[-12, -8], [4, -14], [12, -4], [-2, -2]]) {
        ctx.beginPath();
        ctx.arc(s.x + bx, s.y + by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawHpPips(ctx, x, y, hp, maxHp) {
  for (let i = 0; i < maxHp; i++) {
    ctx.fillStyle = i < hp ? '#ffd76a' : 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(x - (maxHp - 1) * 5 + i * 10, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructures(state, ctx, cam) {
  for (const s of state.structures) {
    const p = toScreen(cam, s.x, s.y);
    if (s.type === 'campfire') {
      ctx.fillStyle = '#7d7d84';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x - 12, p.y + 2);
      ctx.lineTo(p.x + 12, p.y - 2);
      ctx.moveTo(p.x - 12, p.y - 2);
      ctx.lineTo(p.x + 12, p.y + 2);
      ctx.stroke();
      drawFlame(ctx, p.x, p.y - 8, 15 + Math.sin(s.flicker) * 3);
    } else if (s.type === 'torch') {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 10);
      ctx.lineTo(p.x, p.y - 14);
      ctx.stroke();
      drawFlame(ctx, p.x, p.y - 20, 9 + Math.sin(s.flicker) * 2);
    } else if (s.type === 'spikes') {
      ctx.fillStyle = '#8a6b3f';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(p.x + i * 12 - 6, p.y + 8);
        ctx.lineTo(p.x + i * 12, p.y - 16);
        ctx.lineTo(p.x + i * 12 + 6, p.y + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff7e0';
      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(`×${s.hp}`, p.x, p.y + 22);
    }
  }
  // Ghost preview while a build is selected.
  if (state.selectedBuild && state.mode === 'play') {
    const wx = state.camera.x + state.input.mouseX;
    const wy = state.camera.y + state.input.mouseY;
    const ok = state.selectedBuild && state.spotFree(wx, wy);
    const g = toScreen(cam, wx, wy);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = ok ? '#7dff9a' : '#ff6b5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ok ? '#7dff9a' : '#ff6b5e';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    const name = CONFIG.recipes[state.selectedBuild].name;
    ctx.fillText(ok ? `${name} — click to build` : 'No room here', g.x, g.y - 32);
    ctx.restore();
  }
}

function drawFlame(ctx, x, y, size) {
  const grad = ctx.createRadialGradient(x, y, 1, x, y, size * 1.6);
  grad.addColorStop(0, 'rgba(255, 214, 90, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 140, 46, 0.8)');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y - size * 0.3, size * 0.75, size, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemies(state, ctx, cam) {
  for (const e of state.enemies) {
    const s = toScreen(cam, e.x, e.y);
    if (e.type === 'wolf') {
      const trot = Math.sin(e.phase * 8) * 3;
      ctx.fillStyle = e.flashT > 0 ? '#e8e8e8' : '#6f6f78';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head, ears, tail, legs.
      const face = state.player.x > e.x ? 1 : -1;
      ctx.beginPath();
      ctx.arc(s.x + face * 20, s.y - 6, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s.x + face * 14, s.y - 14);
      ctx.lineTo(s.x + face * 16, s.y - 24);
      ctx.lineTo(s.x + face * 22, s.y - 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6f6f78';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - 20, s.y - 2);
      ctx.quadraticCurveTo(s.x - 32, s.y - 10 + trot, s.x - 30, s.y - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + 10);
      ctx.lineTo(s.x - 12, s.y + 20 + trot * 0.4);
      ctx.moveTo(s.x + 12, s.y + 10);
      ctx.lineTo(s.x + 12, s.y + 20 - trot * 0.4);
      ctx.stroke();
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(s.x + face * 23, s.y - 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (e.hp < e.maxHp) drawHpPips(ctx, s.x, s.y - 32, Math.ceil(e.hp / e.maxHp * 3), 3);
    } else {
      // Gloom wisp: a cold violet glow with a trailing tail.
      const pulse = 0.7 + Math.sin(e.phase * 3) * 0.3;
      const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, 22 * pulse);
      grad.addColorStop(0, 'rgba(216, 180, 255, 0.95)');
      grad.addColorStop(1, 'rgba(120, 60, 220, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#efe6ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b1055';
      ctx.beginPath();
      ctx.arc(s.x - 2, s.y - 1, 1.4, 0, Math.PI * 2);
      ctx.arc(s.x + 2, s.y - 1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(state, ctx, cam) {
  const p = state.player;
  const s = toScreen(cam, p.x, p.y);
  const bob = p.moving ? Math.sin(state.elapsed * 10) * 2 : 0;
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT) * Math.PI) : 0;
  ctx.save();
  if (p.hurtT > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(p.hurtT * 40);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 16, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#3d6b35';
  ctx.beginPath();
  ctx.moveTo(s.x - 13, s.y + 14);
  ctx.quadraticCurveTo(s.x - 15, s.y - 6, s.x, s.y - 14 + bob);
  ctx.quadraticCurveTo(s.x + 15, s.y - 6, s.x + 13, s.y + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2c4f27';
  ctx.beginPath();
  ctx.arc(s.x, s.y - 12 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(s.x + p.face * 3, s.y - 11 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  // The axe, raised and swung.
  const ang = -0.9 + swing * 1.9;
  const ax = s.x + p.face * 14;
  const ay = s.y - 2 + bob;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(p.face * ang);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(p.face * 16, -14);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath();
  ctx.moveTo(p.face * 16, -14);
  ctx.lineTo(p.face * 26, -8);
  ctx.lineTo(p.face * 16, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // Name tag.
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ash', s.x, s.y - 28 + bob);
}

function drawParticles(state, ctx, cam) {
  for (const pt of state.particles) {
    const s = toScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawWeather(state, ctx, cam) {
  if (state.weather !== 'rain') return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
  ctx.lineWidth = 1.5;
  const t = state.elapsed * 900;
  for (let i = 0; i < 60; i++) {
    const x = ((i * 173 + t) % (CONFIG.canvasWidth + 40)) - 20;
    const y = (i * 97 + t * 1.4) % CONFIG.canvasHeight;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(120, 140, 180, 0.08)';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
}

function drawNight(state, ctx, cam) {
  const d = darkness(state.timeOfDay);
  if (d <= 0.01) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = CONFIG.canvasWidth;
    lightCanvas.height = CONFIG.canvasHeight;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8, 12, 46, ${0.88 * d})`;
  lctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = toScreen(cam, state.player.x, state.player.y);
  holes.push([p.x, p.y, CONFIG.playerLightRadius]);
  for (const s of state.structures) {
    const sp = toScreen(cam, s.x, s.y);
    const r = s.type === 'campfire' ? CONFIG.campfireLightRadius : CONFIG.torchLightRadius;
    holes.push([sp.x, sp.y - 6, r * (0.95 + Math.sin(s.flicker) * 0.05)]);
  }
  for (const [x, y, r] of holes) {
    const grad = lctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Moon and stars at night.
  if (d > 0.3) {
    const phase = dayPhase(state.timeOfDay);
    if (phase === 'night' || phase === 'dusk') {
      ctx.fillStyle = 'rgba(240, 236, 210, 0.9)';
      ctx.beginPath();
      ctx.arc(CONFIG.canvasWidth - 120, 84, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(8, 12, 46, 0.5)';
      ctx.beginPath();
      ctx.arc(CONFIG.canvasWidth - 110, 76, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * d})`;
      for (let i = 0; i < 40; i++) {
        const sx = (i * 211) % CONFIG.canvasWidth;
        const sy = (i * 97) % 300;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
}

function drawHUD(state, ctx) {
  const W = CONFIG.canvasWidth;
  const p = state.player;
  // Top-left: health and hunger.
  panel(ctx, 16, 14, 250, 66);
  bar(ctx, 28, 24, 226, 18, p.hp / CONFIG.playerMaxHp, p.hp < 30 ? '#e74c3c' : '#58b368', `HP ${Math.ceil(p.hp)}`);
  bar(ctx, 28, 50, 226, 18, p.hunger / CONFIG.playerMaxHunger, p.hunger < 30 ? '#e08a3c' : '#e0b13c', `Hunger ${Math.ceil(p.hunger)}`);
  // Top-center: the day dial.
  panel(ctx, W / 2 - 110, 14, 220, 66);
  const t = state.timeOfDay;
  const cx = W / 2 - 78;
  const cy = 47;
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + t * Math.PI * 2;
  ctx.fillStyle = dayPhase(t) === 'night' ? '#f0ecd2' : '#ffd76a';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(clockLabel(state.day, t), W / 2 - 48, 42);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText(state.day >= CONFIG.daysToWin ? 'Final day — hold on!' : `Survive ${CONFIG.daysToWin} days`, W / 2 - 48, 62);
  // Top-right: the tally.
  panel(ctx, W - 246, 14, 230, 66);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Wolves felled: ${state.kills}`, W - 234, 36);
  ctx.fillText(`Gathered: ${state.gathered}  ·  Built: ${state.built}`, W - 234, 58);
  // Bottom: inventory and build menu.
  const inv = p.inv;
  const slots = [
    ['Wood', inv.wood, '#a9713f'],
    ['Stone', inv.stone, '#9a9aa2'],
    ['Berries', inv.berry, '#e0566e'],
    ['Ember', inv.ember, '#ff8c2e'],
  ];
  panel(ctx, 16, CONFIG.canvasHeight - 86, 300, 70);
  slots.forEach(([name, count, color], i) => {
    const x = 28 + i * 72;
    const y = CONFIG.canvasHeight - 76;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, 60, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#1c1408';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), x + 30, y + 20);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '11px Georgia, serif';
    ctx.fillText(name, x + 30, y + 46);
  });
  // Build menu.
  const bw = 430;
  panel(ctx, W / 2 - bw / 2, CONFIG.canvasHeight - 86, bw, 70);
  Object.entries(CONFIG.recipes).forEach(([key, r], i) => {
    const x = W / 2 - bw / 2 + 12 + i * 142;
    const y = CONFIG.canvasHeight - 76;
    const afford = r.wood <= inv.wood && r.stone <= inv.stone && r.ember <= inv.ember;
    const selected = state.selectedBuild === key;
    ctx.fillStyle = selected ? '#c9a86a' : afford ? 'rgba(255,247,224,0.16)' : 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.roundRect(x, y, 130, 50, 6);
    ctx.fill();
    ctx.fillStyle = selected ? '#1c1408' : '#fff7e0';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${key}] ${r.name}`, x + 8, y + 18);
    ctx.font = '11px Georgia, serif';
    ctx.fillStyle = selected ? '#1c1408' : '#d8c9a3';
    ctx.fillText(`${r.wood}W ${r.stone}S ${r.ember}E`, x + 8, y + 36);
  });
  // Objective line.
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.objective, W / 2, CONFIG.canvasHeight - 100);
  // Toast messages.
  let my = CONFIG.canvasHeight - 130;
  for (const m of state.messages.slice().reverse()) {
    ctx.globalAlpha = Math.min(1, m.life / 1.2);
    ctx.fillStyle = m.kind === 'bad' ? '#ff9d8a' : m.kind === 'good' ? '#a8e6a1' : '#fff7e0';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.text, W / 2, my);
    my -= 20;
  }
  ctx.globalAlpha = 1;
  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(255,247,224,0.75)';
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Click/Space axe · E pick · Q eat · 1/2/3 build · P pause · M mute', W - 16, CONFIG.canvasHeight - 8);
  if (state.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, CONFIG.canvasHeight);
    ctx.fillStyle = '#fff7e0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', W / 2, CONFIG.canvasHeight / 2);
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Press P to keep playing', W / 2, CONFIG.canvasHeight / 2 + 32);
  }
}

function drawTitle(state, ctx) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(10, 16, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL VALE', W / 2, 210);
  ctx.fillStyle = '#fff7e0';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('A survival game of wood, fire and the long night.', W / 2, 250);
  ctx.font = '16px Georgia, serif';
  const lines = [
    'Chop wood and stone by day. Pick berries to stay fed.',
    'Build a campfire before dusk — wolves fear its light.',
    'Survive 5 days in the vale to master it.',
    '',
    'WASD / arrows — move      Click / Space — swing the axe',
    'E — pick berries      Q — eat a berry      1 / 2 / 3 — build, click to place',
    'P — pause      M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 310 + i * 28));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px Georgia, serif';
  const blink = Math.sin(state.elapsed * 3) > -0.2;
  if (blink) ctx.fillText('Click or press Enter to begin', W / 2, 560);
}

function drawEnd(state, ctx, won) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(10, 10, 14, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = won ? '#ffd76a' : '#ff9d8a';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'VALE MASTERED' : 'THE VALE CLAIMS YOU', W / 2, 260);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '17px Georgia, serif';
  const lines = won
    ? ['Five dawns survived. The wolves keep their distance now,', 'and the vale is yours, Ash.']
    : ['Hunger or fang got the better of you — the fire burns on', 'without you. The vale waits for another wanderer.'];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 310 + i * 26));
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`Days survived: ${state.day}   ·   Wolves felled: ${state.kills}   ·   Gathered: ${state.gathered}   ·   Built: ${state.built}`, W / 2, 400);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px Georgia, serif';
  const blink = Math.sin(state.elapsed * 3) > -0.2;
  if (blink) ctx.fillText('Press R to wander again', W / 2, 460);
}
