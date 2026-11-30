// Emberfall Vale — the wanderer: movement, the axe, hunger and health.
// The player is a hooded traveller called Ash; every survival pressure in
// the game (hunger, wolves, the dark) lands on these numbers.
import { CONFIG } from './config.js';
import { nearestNode, nodeYield } from './world.js';

export function createPlayer(world) {
  return {
    x: CONFIG.worldWidth / 2,
    y: CONFIG.worldHeight / 2,
    hp: CONFIG.playerMaxHp,
    hunger: CONFIG.playerMaxHunger,
    face: 1, // 1 = right, -1 = left
    swingT: 0, // axe swing animation 0..1
    swingCd: 0,
    hurtT: 0, // red flash after taking a hit
    lastDamageAt: -99,
    inv: { wood: 0, stone: 0, berry: 2, ember: 0 },
    moving: false,
  };
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const input = state.input;

  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt / CONFIG.axeSwingSec);
  if (p.hurtT > 0) p.hurtT -= dt;

  // Movement, blocked by the pond and the world edge.
  const mv = input.moveVector();
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    if (mv.x !== 0) p.face = mv.x > 0 ? 1 : -1;
    const nx = p.x + mv.x * CONFIG.playerSpeed * dt;
    const ny = p.y + mv.y * CONFIG.playerSpeed * dt;
    if (!inPond(state.world.pond, nx, p.y, 26)) p.x = nx;
    if (!inPond(state.world.pond, p.x, ny, 26)) p.y = ny;
    p.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, p.x));
    p.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, p.y));
  }

  // Hunger drains; an empty belly eats health.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec * dt * (state.weather === 'rain' ? 1.15 : 1));
  if (p.hunger <= 0) {
    p.hp -= CONFIG.starveHpPerSec * dt;
    if (Math.random() < dt * 0.5) state.addMessage('You are starving — eat berries (Q).', 'bad');
  }

  // Warmth: a lit campfire nearby slowly heals.
  for (const s of state.structures) {
    if (s.type === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < CONFIG.campfireHealRadius) {
      p.hp = Math.min(CONFIG.playerMaxHp, p.hp + CONFIG.campfireHealPerSec * dt);
    }
  }

  if (p.hp <= 0) {
    state.mode = 'dead';
    state.audio.lose();
  }
}

function inPond(pond, x, y, pad) {
  const dx = (x - pond.x) / (pond.rx + pad);
  const dy = (y - pond.y) / (pond.ry + pad);
  return dx * dx + dy * dy < 1;
}

// The axe swing: hurts wolves and wisps in range, chops the nearest node.
export function swingAxe(state) {
  const p = state.player;
  if (p.swingCd > 0 || state.mode !== 'play') return;
  p.swingCd = CONFIG.axeCooldownSec;
  p.swingT = 1;
  state.audio.chop();
  const reach = CONFIG.axeRange;

  let hitSomething = false;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) < reach + 14) {
      damageEnemy(state, e, CONFIG.axeDamage);
      hitSomething = true;
    }
  }
  if (!hitSomething) {
    const node = nearestNode(state.world, p.x, p.y, CONFIG.gatherRange + 14);
    if (node) {
      node.hp -= 1;
      node.wobble = Math.PI;
      const y = nodeYield(node.type);
      if (node.hp <= 0) {
        for (const [k, v] of Object.entries(y)) {
          p.inv[k] += v;
          state.gathered += v;
        }
        const label = node.type === 'tree' ? `+${y.wood} Wood` : node.type === 'rock' ? `+${y.stone} Stone` : `+${y.ember} Ember`;
        state.addMessage(label, 'good');
        state.audio.pickup();
      }
      hitSomething = true;
    }
  }
  if (hitSomething) state.addParticles(p.x + p.face * 30, p.y - 6, 6, '#d8c9a3');
}

export function damageEnemy(state, enemy, dmg) {
  enemy.hp -= dmg;
  enemy.flashT = 0.15;
  state.addParticles(enemy.x, enemy.y, 8, enemy.type === 'wolf' ? '#c0392b' : '#b388ff');
  if (enemy.hp <= 0) {
    state.kills += 1;
    state.audio.wolfDie();
    if (enemy.type === 'wolf') {
      state.player.inv.ember += 1;
      state.addMessage('Wolf felled — +1 Ember.', 'good');
    } else {
      state.addMessage('Wisp scattered.', 'good');
    }
  } else {
    state.audio.hurt();
  }
}

// Pick berries from the nearest bush with E.
export function pickBerries(state) {
  const p = state.player;
  const bush = state.world.nodes.find(
    (n) => n.type === 'bush' && n.hp > 0 && Math.hypot(n.x - p.x, n.y - p.y) < CONFIG.gatherRange + 14,
  );
  if (!bush) return;
  bush.hp = 0;
  const y = nodeYield('bush');
  p.inv.berry += y.berry;
  state.gathered += y.berry;
  state.addMessage(`+${y.berry} Berries`, 'good');
  state.audio.pickup();
  state.addParticles(bush.x, bush.y - 10, 8, '#e0566e');
}

// Eat one berry with Q.
export function eatBerry(state) {
  const p = state.player;
  if (p.inv.berry <= 0) {
    state.addMessage('No berries — pick a bush (E).', 'bad');
    return;
  }
  if (p.hunger >= CONFIG.playerMaxHunger && p.hp >= CONFIG.playerMaxHp) {
    state.addMessage('Already full and hale.', '');
    return;
  }
  p.inv.berry -= 1;
  p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + CONFIG.berryHunger);
  p.hp = Math.min(CONFIG.playerMaxHp, p.hp + CONFIG.berryHeal);
  state.audio.eat();
  state.addMessage('Ate a berry. +30 hunger.', 'good');
}

export function hurtPlayer(state, dmg, cause) {
  const p = state.player;
  if (state.mode !== 'play') return;
  p.hp -= dmg;
  p.hurtT = 0.35;
  p.lastDamageAt = state.elapsed;
  state.audio.hurt();
  state.addParticles(p.x, p.y - 8, 10, '#e74c3c');
  if (cause) state.addMessage(cause, 'bad');
}
