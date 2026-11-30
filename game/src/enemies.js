// Emberfall Vale — the night's threats: grey wolves that hunt in a pack
// and gloom wisps that drift in and steal warmth and hunger.
// Wolves fear campfire light; wisps do not. Both only come out at night.
import { CONFIG } from './config.js';
import { hurtPlayer } from './player.js';

export function spawnNight(state) {
  // Called once at dusk. The pack grows with every day survived.
  const wolves = Math.min(2 + state.day, 6);
  const wisps = Math.min(state.day, 4);
  for (let i = 0; i < wolves; i++) spawnEnemy(state, 'wolf');
  for (let i = 0; i < wisps; i++) spawnEnemy(state, 'wisp');
  if (wolves > 0) {
    state.addMessage(`Night falls — ${wolves} wolves prowl the vale. Light a fire!`, 'bad');
    state.audio.growl();
  }
}

function spawnEnemy(state, type) {
  const p = state.player;
  // Spawn at the world edge, away from the player, so the camera shows
  // the danger coming instead of it appearing on top of you.
  let x = 0, y = 0;
  for (let tries = 0; tries < 20; tries++) {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) { x = 60 + Math.random() * (CONFIG.worldWidth - 120); y = 60; }
    if (edge === 1) { x = 60 + Math.random() * (CONFIG.worldWidth - 120); y = CONFIG.worldHeight - 60; }
    if (edge === 2) { x = 60; y = 60 + Math.random() * (CONFIG.worldHeight - 120); }
    if (edge === 3) { x = CONFIG.worldWidth - 60; y = 60 + Math.random() * (CONFIG.worldHeight - 120); }
    if (Math.hypot(x - p.x, y - p.y) > 520) break;
  }
  const hp = type === 'wolf' ? CONFIG.wolfHp : CONFIG.wispHp;
  state.enemies.push({ type, x, y, hp, maxHp: hp, attackCd: 0, flashT: 0, phase: Math.random() * Math.PI * 2, state: 'hunt' });
}

export function updateEnemies(state, dt) {
  const p = state.player;
  const isNight = state.timeOfDay >= CONFIG.duskEnd || state.timeOfDay < CONFIG.dawnEnd * 0.5;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    if (e.attackCd > 0) e.attackCd -= dt;
    if (e.flashT > 0) e.flashT -= dt;
    e.phase += dt;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = e.type === 'wolf' ? CONFIG.wolfSpeed : CONFIG.wispSpeed;

    if (!isNight && e.type === 'wisp') {
      // Wisps burn away at dawn.
      e.hp = 0;
      state.addParticles(e.x, e.y, 6, '#b388ff');
      continue;
    }

    if (e.type === 'wolf') {
      // A wolf will not step into campfire light: it circles the edge.
      let blocked = false;
      for (const s of state.structures) {
        if (s.type === 'campfire' && Math.hypot(s.x - e.x, s.y - e.y) < CONFIG.wolfAvoidFireRadius) { blocked = true; break; }
      }
      const nearFire = state.structures.some(
        (s) => s.type === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < CONFIG.wolfAvoidFireRadius,
      );
      if (blocked || (nearFire && d < CONFIG.wolfAvoidFireRadius)) {
        // Circle the fire at its edge, growling.
        const ang = Math.atan2(e.y - p.y, e.x - p.x) + dt * 0.5;
        const r = CONFIG.wolfAvoidFireRadius + 10;
        e.x = p.x + Math.cos(ang) * r;
        e.y = p.y + Math.sin(ang) * r;
      } else {
        e.x += (dx / d) * speed * dt;
        e.y += (dy / d) * speed * dt;
      }
      if (d < 34 && e.attackCd <= 0) {
        e.attackCd = CONFIG.wolfBiteCooldownSec;
        hurtPlayer(state, CONFIG.wolfBiteDamage, 'A wolf bites you! −9 HP.');
      }
    } else {
      // Wisps drift in a wobble and drain on touch.
      const wob = Math.sin(e.phase * 2) * 30;
      e.x += (dx / d) * speed * dt + Math.cos(e.phase) * wob * dt * 0.3;
      e.y += (dy / d) * speed * dt + Math.sin(e.phase) * wob * dt * 0.3;
      if (d < 30 && e.attackCd <= 0) {
        e.attackCd = 1.4;
        hurtPlayer(state, CONFIG.wispTouchDamage, 'A wisp chills you! −6 HP, hunger drained.');
        p.hunger = Math.max(0, p.hunger - CONFIG.wispHungerDrain);
      }
    }
  }
  // Clear the dead.
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}
